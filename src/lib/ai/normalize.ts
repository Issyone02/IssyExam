// Maps the loose JSON that different LLMs actually return onto IssyExam's
// strict schema shape, so one model's naming quirks never waste a generation.

type Raw = Record<string, unknown>;

function pick(obj: Raw, keys: string[]): unknown {
  for (const key of keys) {
    const value = obj[key];
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
}

function asText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asTextList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const list = value.map((v) => asText(v)).filter((v): v is string => Boolean(v));
  return list.length > 0 ? list : undefined;
}

function normalizeType(value: unknown): string | null {
  const t = asText(value)?.toLowerCase();
  if (!t) return null;
  if (t.includes("mcq") || t.includes("multiple")) return "mcq";
  if (t.includes("true") || t === "tf") return "true_false";
  if (t.includes("gap") || t.includes("blank")) return "fill_gap";
  if (t.includes("theory") || t.includes("essay") || t.includes("long")) return "theory";
  if (t.includes("short")) return "short_answer";
  return null;
}

export function normalizeQuestion(input: unknown): unknown {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  const r = input as Raw;

  const type = normalizeType(pick(r, ["type", "question_type", "questionType"]));
  const statement = asText(pick(r, ["statement", "question", "prompt", "text", "sentence", "item"]));
  const difficulty = asText(pick(r, ["difficulty", "level"])) ?? undefined;
  const explanation = asText(pick(r, ["explanation", "rationale", "reasoning"])) ?? undefined;

  const sourceRaw = pick(r, ["source", "source_ref", "sourceRef", "reference", "sourceReference"]);
  const source: Raw = {};
  if (sourceRaw && typeof sourceRaw === "object" && !Array.isArray(sourceRaw)) {
    const s = sourceRaw as Raw;
    const chunkId = asText(pick(s, ["chunkId", "chunk_id", "chunk", "sectionId", "section_id", "id"]));
    const pageLabel = asText(pick(s, ["pageLabel", "page_label", "page", "label", "source_page", "sourcePage"]));
    if (chunkId) source.chunkId = chunkId;
    if (pageLabel) source.pageLabel = pageLabel;
  } else {
    const label = asText(sourceRaw);
    if (label) source.pageLabel = label;
  }

  const base: Raw = { type, difficulty, explanation, source };

  if (type === "mcq") {
    const options = asTextList(pick(r, ["options", "choices", "answers"]));
    let correctIndex: number | undefined;
    const ci = pick(r, ["correctIndex", "correct_index", "answerIndex", "answer_index", "correctOption"]);
    if (typeof ci === "number") correctIndex = ci;
    else {
      const ca = pick(r, ["correctAnswer", "correct_answer", "answer", "correct"]);
      if (typeof ca === "number") correctIndex = ca;
      else if (options) {
        const target = asText(ca)?.toLowerCase();
        const idx = options.findIndex((o) => o.toLowerCase() === target);
        if (idx >= 0) correctIndex = idx;
      }
    }
    return { ...base, statement, options, correctIndex };
  }

  if (type === "true_false") {
    const a = pick(r, ["answer", "correctAnswer", "correct_answer", "correct", "value"]);
    let answer: boolean | undefined;
    if (typeof a === "boolean") answer = a;
    else {
      const t = asText(a)?.toLowerCase();
      if (t) answer = t === "true" || t === "t";
    }
    return { ...base, statement, answer };
  }

  if (type === "fill_gap") {
    const fallback = asText(pick(r, ["correctAnswer", "correct_answer", "answer"]));
    const accepted =
      asTextList(pick(r, ["acceptedAnswers", "accepted_answers", "answers", "accepted"])) ??
      (fallback ? [fallback] : undefined);
    return { ...base, sentence: statement, acceptedAnswers: accepted };
  }

  if (type === "short_answer") {
    return {
      ...base,
      statement,
      modelAnswer: asText(pick(r, ["modelAnswer", "model_answer", "expectedAnswer", "expected_answer", "answer"])),
      keyPoints: asTextList(pick(r, ["keyPoints", "key_points", "points", "keywords"])),
    };
  }

  if (type === "theory") {
    const marksRaw = pick(r, ["marks", "maxMarks", "max_marks", "totalMarks"]);
    const rubricRaw = pick(r, ["rubric", "markingRubric", "marking_rubric", "markScheme", "mark_scheme"]);
    let rubric: Raw | undefined;
    if (rubricRaw && typeof rubricRaw === "object" && !Array.isArray(rubricRaw)) {
      const rr = rubricRaw as Raw;
      const epRaw = pick(rr, ["essentialPoints", "essential_points", "essential", "points", "criteria"]);
      const essentialPoints = Array.isArray(epRaw)
        ? epRaw
            .map((p) => {
              if (typeof p === "string") return { point: p, marks: 1 };
              const pr = p as Raw;
              const marks = pick(pr, ["marks", "mark", "weight"]);
              return {
                point: asText(pick(pr, ["point", "text", "statement", "description"])) ?? "",
                marks: typeof marks === "number" ? marks : 1,
              };
            })
            .filter((p) => p.point)
        : undefined;
      rubric = {
        essentialPoints,
        supportingPoints: asTextList(pick(rr, ["supportingPoints", "supporting_points", "supporting"])) ?? [],
        commonMisconceptions:
          asTextList(pick(rr, ["commonMisconceptions", "common_misconceptions", "misconceptions"])) ?? [],
      };
    }
    return {
      ...base,
      statement,
      marks: typeof marksRaw === "number" ? marksRaw : undefined,
      modelAnswer: asText(pick(r, ["modelAnswer", "model_answer", "expectedAnswer", "expected_answer", "answer"])),
      rubric,
    };
  }

  return { ...base, statement };
}