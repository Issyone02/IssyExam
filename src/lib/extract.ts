import { extractText, getDocumentProxy } from "unpdf";
import * as mammoth from "mammoth";
import JSZip from "jszip";
import type { FileType } from "@/lib/files";

export type ExtractedSection = {
  kind: "page" | "slide" | "section";
  position: number;
  page_number: number | null;
  heading: string | null;
  content: string;
  word_count: number;
};

export type Extraction = { sections: ExtractedSection[]; unitCount: number };

// Errors whose message is safe to show to the student.
export class ExtractionError extends Error {}

const MAX_UNITS = 1500;
const MAX_CHARS = 3_000_000;

function cleanText(s: string) {
  return s
    .replace(/\u0000/g, "")
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function countWords(s: string) {
  return s.trim().match(/\S+/g)?.length ?? 0;
}

function decodeEntities(s: string) {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function htmlText(s: string) {
  return cleanText(decodeEntities(s.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")));
}

function firstLine(text: string) {
  const line = text.split("\n").find((l) => l.trim().length > 0)?.trim() ?? "";
  return line && line.length <= 100 ? line : null;
}

function startsWith(bytes: Uint8Array, signature: number[]) {
  return signature.every((b, i) => bytes[i] === b);
}

// ---------- PDF: one section per page ----------
async function extractPdf(bytes: Uint8Array): Promise<Extraction> {
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>>;
  try {
    pdf = await getDocumentProxy(bytes);
  } catch (err) {
    const message = err instanceof Error ? `${err.name} ${err.message}` : "";
    if (/password/i.test(message)) {
      throw new ExtractionError("This PDF is password protected. Remove the password and upload it again.");
    }
    throw new ExtractionError("This PDF is damaged or cannot be read.");
  }
  if (pdf.numPages > MAX_UNITS) {
    throw new ExtractionError(`This PDF has more than ${MAX_UNITS} pages. Split it into smaller files.`);
  }

  const { text } = await extractText(pdf, { mergePages: false });
  const pages = Array.isArray(text) ? text : [text];

  const sections: ExtractedSection[] = [];
  pages.forEach((raw, i) => {
    const content = cleanText(raw);
    if (!content) return;
    sections.push({
      kind: "page",
      position: i + 1,
      page_number: i + 1,
      heading: firstLine(content),
      content,
      word_count: countWords(content),
    });
  });
  return { sections, unitCount: pdf.numPages };
}

// ---------- Word: one section per heading ----------
function splitLong(heading: string | null, lines: string[]) {
  const parts: string[] = [];
  let buffer: string[] = [];
  let length = 0;
  for (const line of lines) {
    if (length + line.length > 4000 && buffer.length > 0) {
      parts.push(buffer.join("\n"));
      buffer = [];
      length = 0;
    }
    buffer.push(line);
    length += line.length + 1;
  }
  if (buffer.length > 0) parts.push(buffer.join("\n"));

  return parts.map((content, i) => ({
    heading: parts.length === 1 ? heading : `${heading ?? "Part"} (${i + 1})`,
    content,
  }));
}

async function extractDocx(buffer: ArrayBuffer): Promise<Extraction> {
  let html: string;
  try {
    html = (await mammoth.convertToHtml({ buffer: Buffer.from(buffer) })).value;
  } catch {
    throw new ExtractionError("This Word file is damaged or cannot be read.");
  }

  type Group = { heading: string | null; lines: string[] };
  const groups: Group[] = [{ heading: null, lines: [] }];
  const blockPattern = /<(h[1-6]|p|li|table)\b[^>]*>([\s\S]*?)<\/\1>/gi;

  for (const match of html.matchAll(blockPattern)) {
    const tag = match[1].toLowerCase();
    const inner = match[2];
    const current = groups[groups.length - 1];

    if (tag.startsWith("h")) {
      const heading = htmlText(inner);
      if (heading) groups.push({ heading, lines: [] });
    } else if (tag === "table") {
      const rows = inner
        .split(/<\/tr>/i)
        .map((row) => row.split(/<\/t[dh]>/i).map(htmlText).filter(Boolean).join(" | "))
        .filter(Boolean);
      current.lines.push(...rows);
    } else {
      const text = htmlText(inner);
      if (text) current.lines.push(tag === "li" ? `- ${text}` : text);
    }
  }

  const sections: ExtractedSection[] = [];
  for (const group of groups) {
    if (group.lines.length === 0) continue;
    for (const part of splitLong(group.heading, group.lines)) {
      const content = cleanText(part.content);
      if (!content) continue;
      sections.push({
        kind: "section",
        position: sections.length + 1,
        page_number: null,
        heading: part.heading,
        content,
        word_count: countWords(content),
      });
    }
  }
  return { sections, unitCount: sections.length };
}

// ---------- PowerPoint: one section per slide ----------
async function extractPptx(buffer: ArrayBuffer): Promise<Extraction> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new ExtractionError("This PowerPoint file is damaged or cannot be read.");
  }

  const slideNumber = (name: string) => Number(/slide(\d+)\.xml$/.exec(name)?.[1] ?? 0);
  const slideNames = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => slideNumber(a) - slideNumber(b));

  if (slideNames.length === 0) throw new ExtractionError("No slides were found in this file.");
  if (slideNames.length > MAX_UNITS) {
    throw new ExtractionError(`This file has more than ${MAX_UNITS} slides. Split it into smaller files.`);
  }

  const sections: ExtractedSection[] = [];
  for (const name of slideNames) {
    const xml = await zip.files[name].async("string");
    if (xml.length > 5_000_000) continue;

    const paragraphs = xml
      .split("</a:p>")
      .map((chunk) =>
        Array.from(chunk.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g))
          .map((m) => decodeEntities(m[1]))
          .join("")
          .trim()
      )
      .filter(Boolean);
    if (paragraphs.length === 0) continue;

    const number = slideNumber(name);
    const content = cleanText(paragraphs.join("\n"));
    sections.push({
      kind: "slide",
      position: number,
      page_number: number,
      heading: paragraphs[0].slice(0, 100),
      content,
      word_count: countWords(content),
    });
  }
  return { sections, unitCount: slideNames.length };
}

// ---------- Entry point ----------
export async function extractDocument(fileType: FileType, buffer: ArrayBuffer): Promise<Extraction> {
  const bytes = new Uint8Array(buffer);
  let result: Extraction;

  if (fileType === "pdf") {
    if (!startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) {
      throw new ExtractionError("This file is not a valid PDF.");
    }
    result = await extractPdf(bytes);
  } else {
    if (!startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) {
      throw new ExtractionError(
        "This file is damaged or password protected. Remove any password and upload it again."
      );
    }
    result = fileType === "docx" ? await extractDocx(buffer) : await extractPptx(buffer);
  }

  if (result.sections.length === 0) {
    throw new ExtractionError(
      fileType === "pdf"
        ? "No readable text was found. This looks like a scanned or image-only PDF, which is not supported yet."
        : "No readable text was found in this file."
    );
  }
  const totalChars = result.sections.reduce((n, s) => n + s.content.length, 0);
  if (totalChars > MAX_CHARS) {
    throw new ExtractionError("This file is too large to process. Split it into smaller files.");
  }
  return result;
}
