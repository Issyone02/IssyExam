import { z } from "zod";

export const difficulty = z.enum(["easy", "medium", "hard"]);

export const sourceRef = z.object({
  chunkId: z.string().min(1),
  pageLabel: z.string().min(1),
});

const shared = {
  difficulty,
  source: sourceRef,
  explanation: z.string().min(1),
};

export const mcqQuestion = z.object({
  type: z.literal("mcq"),
  statement: z.string().min(1),
  options: z.array(z.string().min(1)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  ...shared,
});

export const trueFalseQuestion = z.object({
  type: z.literal("true_false"),
  statement: z.string().min(1),
  answer: z.boolean(),
  ...shared,
});

export const fillGapQuestion = z.object({
  type: z.literal("fill_gap"),
  sentence: z.string().min(1), // must contain ___ where the answer goes
  acceptedAnswers: z.array(z.string().min(1)).min(1),
  ...shared,
});

export const shortAnswerQuestion = z.object({
  type: z.literal("short_answer"),
  statement: z.string().min(1),
  modelAnswer: z.string().min(1),
  keyPoints: z.array(z.string().min(1)).min(1),
  ...shared,
});

export const theoryQuestion = z.object({
  type: z.literal("theory"),
  statement: z.string().min(1),
  marks: z.number().int().min(2).max(20),
  modelAnswer: z.string().min(1),
  rubric: z.object({
    essentialPoints: z
      .array(z.object({ point: z.string().min(1), marks: z.number().int().min(1) }))
      .min(1),
    supportingPoints: z.array(z.string().min(1)),
    commonMisconceptions: z.array(z.string().min(1)),
  }),
  ...shared,
});

export const generatedQuestion = z.discriminatedUnion("type", [
  mcqQuestion,
  trueFalseQuestion,
  fillGapQuestion,
  shortAnswerQuestion,
  theoryQuestion,
]);

export const questionBatch = z.object({
  questions: z.array(generatedQuestion),
  insufficientContent: z.boolean().optional(),
});

export type GeneratedQuestion = z.infer<typeof generatedQuestion>;
export type QuestionBatch = z.infer<typeof questionBatch>;