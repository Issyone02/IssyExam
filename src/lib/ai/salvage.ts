// src/lib/ai/salvage.ts — NEW FILE
// Recovers every complete question object from an AI reply, even when the
// reply was cut off mid-JSON by an output-token limit. A truncated tail is
// discarded; every finished object before it is kept.

export function extractQuestionObjects(text: string): unknown[] {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "");

  try {
    const parsed = JSON.parse(cleaned) as unknown;
    const arr = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === "object" && Array.isArray((parsed as { questions?: unknown }).questions)
        ? (parsed as { questions: unknown[] }).questions
        : [];
    if (arr.length > 0) return arr;
  } catch {
    // fall through to brace-scanning salvage
  }

  const keyIdx = cleaned.indexOf('"questions"');
  const start = keyIdx >= 0 ? cleaned.indexOf("[", keyIdx) : cleaned.indexOf("[");
  if (start < 0) return [];

  const out: unknown[] = [];
  let depth = 0;
  let inStr = false;
  let esc = false;
  let objStart = -1;

  for (let i = start + 1; i < cleaned.length; i++) {
    const c = cleaned[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') {
      inStr = true;
      continue;
    }
    if (c === "{") {
      if (depth === 0) objStart = i;
      depth++;
    } else if (c === "}") {
      depth--;
      if (depth === 0 && objStart >= 0) {
        try {
          out.push(JSON.parse(cleaned.slice(objStart, i + 1)));
        } catch {
          // malformed object; skip it
        }
        objStart = -1;
      }
    } else if (c === "]" && depth === 0) {
      break;
    }
  }
  return out;
}