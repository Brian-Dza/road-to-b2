import { z } from "zod";
import {
  CefrLevelSchema,
  ChoiceIdSchema,
  FoundationModuleIdSchema,
  MockExamIdSchema,
  StudyStatusSchema,
} from "./curriculum.schema.ts";
import { UserVocabularyStateSchema } from "./vocabulary.schema.ts";

const SafeProgressRecordKeySchema = z
  .string()
  .min(1)
  .max(128)
  .refine(
    (key) => key !== "__proto__" && key !== "constructor" && key !== "prototype",
    "Invalid reserved object key",
  );

const DayProgressKeySchema = z
  .string()
  .regex(/^(?:[1-9]|1[0-5])$/, "Invalid day key (expected 1-15)");

const SectionProgressKeySchema = z
  .string()
  .regex(
    /^(?:[1-9]|1[0-5]):(?:grammar|listening|reading|writing|speaking)$/,
    "Invalid section key (expected <day>:<skill>)",
  );

const FoundationProgressKeySchema = SafeProgressRecordKeySchema.refine(
  (key) => FoundationModuleIdSchema.safeParse(key).success,
  "Invalid foundation module key",
);

export const GeminiGrammarCorrectionSchema = z.strictObject({
  original: z.string().trim().min(1).max(600),
  corrected: z.string().trim().min(1).max(600),
  explanationEs: z.string().trim().min(1).max(800),
});
export type GeminiGrammarCorrection = z.infer<typeof GeminiGrammarCorrectionSchema>;

export const GeminiEvaluationSchema = z.strictObject({
  estimatedItepScore: z.number().min(0).max(6),
  cefrEstimate: z.string().trim().min(1).max(80),
  strengthsEs: z.array(z.string().trim().min(1).max(400)).max(10),
  grammarCorrections: z.array(GeminiGrammarCorrectionSchema).max(30),
  vocabularyUpgradesB2: z.array(z.string().trim().min(1).max(400)).max(10),
  overallFeedbackEs: z.string().trim().min(1).max(2_000),
});
export type GeminiEvaluation = z.infer<typeof GeminiEvaluationSchema>;

const DiagnosticAttemptSchema = z.strictObject({
  completedAtIso: z.string().min(1).max(64),
  answers: z
    .record(SafeProgressRecordKeySchema, ChoiceIdSchema)
    .refine((obj) => Object.keys(obj).length <= 60, "Too many diagnostic answers"),
  scorePercent: z.number().min(0).max(100),
  levelBreakdown: z.strictObject({
    A1: z.strictObject({
      correct: z.number().int().nonnegative().max(100),
      total: z.number().int().positive().max(100),
    }),
    A2: z.strictObject({
      correct: z.number().int().nonnegative().max(100),
      total: z.number().int().positive().max(100),
    }),
    B1: z.strictObject({
      correct: z.number().int().nonnegative().max(100),
      total: z.number().int().positive().max(100),
    }),
  }),
  recommendedModuleIds: z.array(FoundationModuleIdSchema).max(6),
});
export type DiagnosticAttempt = z.infer<typeof DiagnosticAttemptSchema>;

const WritingDraftSchema = z.strictObject({
  taskId: z.string().min(1).max(64),
  text: z.string().max(15_000),
  wordCount: z.number().int().nonnegative().max(5_000),
  elapsedSeconds: z.number().int().nonnegative().max(86_400),
  updatedAtIso: z.string().min(1).max(64),
  lastEvaluation: GeminiEvaluationSchema.optional(),
});
export type WritingDraft = z.infer<typeof WritingDraftSchema>;

const SpeakingSelfScoreSchema = z.strictObject({
  taskId: z.string().min(1).max(64),
  checkedCriteriaIndexes: z.array(z.number().int().nonnegative().max(20)).max(20),
  notes: z.string().max(4_000).default(""),
  completedAtIso: z.string().min(1).max(64),
});
export type SpeakingSelfScore = z.infer<typeof SpeakingSelfScoreSchema>;

const MockAttemptSchema = z.strictObject({
  mockExamId: MockExamIdSchema,
  completedAtIso: z.string().min(1).max(64),
  estimatedItepScore: z.number().min(0).max(6),
  estimatedCefr: CefrLevelSchema,
  sectionScores: z.strictObject({
    grammar: z.number().min(0).max(6),
    listening: z.number().min(0).max(6),
    reading: z.number().min(0).max(6),
    writing: z.number().min(0).max(6),
    speaking: z.number().min(0).max(6),
  }),
  totalElapsedSeconds: z.number().int().nonnegative().max(86_400),
});
export type MockAttempt = z.infer<typeof MockAttemptSchema>;

const UserSettingsSchema = z.strictObject({
  geminiApiKey: z.string().max(256).optional(),
});

export const UserProgressSchema = z.strictObject({
  schemaVersion: z.literal(1),
  dayStatuses: z
    .record(DayProgressKeySchema, StudyStatusSchema)
    .refine((obj) => Object.keys(obj).length <= 15, "Too many dayStatuses entries"),
  sectionStatuses: z
    .record(SectionProgressKeySchema, StudyStatusSchema)
    .refine((obj) => Object.keys(obj).length <= 75, "Too many sectionStatuses entries"),
  diagnosticAttempt: DiagnosticAttemptSchema.nullable(),
  foundationStatuses: z
    .record(FoundationProgressKeySchema, StudyStatusSchema)
    .refine((obj) => Object.keys(obj).length <= 6, "Too many foundationStatuses entries"),
  playedAudioIds: z.array(z.string().min(1).max(80)).max(300),
  writingDrafts: z
    .record(SafeProgressRecordKeySchema, WritingDraftSchema)
    .refine((obj) => Object.keys(obj).length <= 60, "Too many writingDrafts entries"),
  speakingSelfScores: z
    .record(SafeProgressRecordKeySchema, SpeakingSelfScoreSchema)
    .refine((obj) => Object.keys(obj).length <= 60, "Too many speakingSelfScores entries"),
  mockAttempts: z.array(MockAttemptSchema).max(100),
  vocabulary: UserVocabularyStateSchema.default({
    customItems: [],
    srsRecords: {},
  }),
  settings: UserSettingsSchema,
});
export type UserProgress = z.infer<typeof UserProgressSchema>;

export function createInitialUserProgress(): UserProgress {
  return {
    schemaVersion: 1,
    dayStatuses: {},
    sectionStatuses: {},
    diagnosticAttempt: null,
    foundationStatuses: {},
    playedAudioIds: [],
    writingDrafts: {},
    speakingSelfScores: {},
    mockAttempts: [],
    vocabulary: {
      customItems: [],
      srsRecords: {},
    },
    settings: {},
  };
}
