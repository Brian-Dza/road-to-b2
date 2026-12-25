import { z } from "zod";
import { AudioTrackSpecSchema, ItepSkillSchema, StudyStatusSchema } from "./curriculum.schema.ts";

export const VocabCefrLevelSchema = z.enum(["A1", "A2", "B1", "B2", "C1", "C2"]);
export type VocabCefrLevel = z.infer<typeof VocabCefrLevelSchema>;

export const PartOfSpeechSchema = z.enum([
  "noun",
  "verb",
  "adjective",
  "adverb",
  "connector",
  "collocation",
]);
export type PartOfSpeech = z.infer<typeof PartOfSpeechSchema>;

const LinkedDayNumberSchema = z.number().int().min(1).max(15);

const SafeVocabRecordKeySchema = z
  .string()
  .min(1)
  .max(128)
  .refine(
    (key) => key !== "__proto__" && key !== "constructor" && key !== "prototype",
    "Invalid reserved object key",
  );

export const CuratedVocabularyItemSchema = z.strictObject({
  id: z
    .string()
    .regex(
      /^vocab-[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Curated vocabulary ID must start with "vocab-" followed by lowercase kebab-case',
    ),
  source: z.literal("curated"),
  term: z.string().trim().min(2).max(120),
  ipa: z.string().trim().min(3).max(120),
  partOfSpeech: PartOfSpeechSchema,
  cefrLevel: VocabCefrLevelSchema,
  meaningEs: z.string().trim().min(10).max(600),
  exampleEn: z.string().trim().min(15).max(600),
  exampleTranslationEs: z.string().trim().min(10).max(600),
  b1SynonymOrTrap: z.string().trim().min(10).max(400),
  collocations: z.array(z.string().trim().min(3).max(120)).min(2).max(4),
  linkedDayNumbers: z.array(LinkedDayNumberSchema).min(1).max(15),
  primarySkill: ItepSkillSchema,
  audio: AudioTrackSpecSchema,
});
export type CuratedVocabularyItem = z.infer<typeof CuratedVocabularyItemSchema>;

export const CustomVocabularyItemSchema = z.strictObject({
  id: z
    .string()
    .trim()
    .min(4)
    .max(80)
    .regex(/^[a-zA-Z0-9_-]+$/, "Custom vocabulary ID must be alphanumeric, underscore, or hyphen"),
  source: z.literal("custom"),
  createdAtIso: z.string().min(1).max(64),
  updatedAtIso: z.string().min(1).max(64),
  term: z.string().trim().min(1).max(120),
  ipa: z.string().trim().max(120).optional(),
  partOfSpeech: PartOfSpeechSchema,
  cefrLevel: VocabCefrLevelSchema,
  meaningEs: z.string().trim().min(2).max(600),
  exampleEn: z.string().trim().min(5).max(600),
  exampleTranslationEs: z.string().trim().max(600).optional(),
  b1SynonymOrTrap: z.string().trim().max(400).optional(),
  collocations: z.array(z.string().trim().min(2).max(120)).max(10),
  linkedDayNumbers: z.array(LinkedDayNumberSchema).max(15),
});
export type CustomVocabularyItem = z.infer<typeof CustomVocabularyItemSchema>;

export const VocabularyItemSchema = z.discriminatedUnion("source", [
  CuratedVocabularyItemSchema,
  CustomVocabularyItemSchema,
]);
export type VocabularyItem = z.infer<typeof VocabularyItemSchema>;

export const SrsRatingSchema = z.enum(["again", "hard", "good", "easy"]);
export type SrsRating = z.infer<typeof SrsRatingSchema>;

export const VocabularySrsRecordSchema = z.strictObject({
  itemId: z.string().min(1).max(128),
  status: StudyStatusSchema,
  repetitions: z.number().int().nonnegative().max(10_000),
  intervalDays: z.number().nonnegative().max(36_500),
  easeFactor: z.number().min(1.3).max(4),
  dueAtIso: z.string().min(1).max(64),
  lastReviewedAtIso: z.string().min(1).max(64),
  reviewCount: z.number().int().positive().max(100_000),
  lapseCount: z.number().int().nonnegative().max(100_000),
});
export type VocabularySrsRecord = z.infer<typeof VocabularySrsRecordSchema>;

export const GeminiVocabularySuggestionSchema = z.strictObject({
  ipa: z.string().trim().min(2).max(120),
  partOfSpeech: PartOfSpeechSchema,
  cefrLevel: VocabCefrLevelSchema,
  meaningEs: z.string().trim().min(5).max(600),
  exampleEn: z.string().trim().min(10).max(600),
  exampleTranslationEs: z.string().trim().min(5).max(600),
  b1SynonymOrTrap: z.string().trim().min(5).max(400),
  collocations: z.array(z.string().trim().min(2).max(120)).min(1).max(5),
});
export type GeminiVocabularySuggestion = z.infer<typeof GeminiVocabularySuggestionSchema>;

export const UserVocabularyStateSchema = z.strictObject({
  customItems: z.array(CustomVocabularyItemSchema).max(1_000),
  srsRecords: z
    .record(SafeVocabRecordKeySchema, VocabularySrsRecordSchema)
    .refine((records) => Object.keys(records).length <= 2_000, "Too many vocabulary SRS records"),
});
