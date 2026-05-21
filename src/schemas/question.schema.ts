import { z } from "zod";
import { languageCodeSchema, contentStatusSchema, paginationSchema } from "./common";

export const createQuestionSchema = z.object({
  title:        z.string().min(1).max(300),
  questionText: z.string().min(1),
  answerText:   z.string().min(1),
  summaryText:  z.string().optional().default(""),
  excerpt:      z.string().optional().default(""),
  scholarName:  z.string().optional().default(""),
  categoryId:   z.number().int().positive(),
  language:     languageCodeSchema,
  status:       contentStatusSchema.default("draft"),
  isNew:        z.boolean().default(false),
  isEssential:  z.boolean().default(false),
  isTranscript: z.boolean().default(false),
  videoUrl:        z.string().url().optional().or(z.literal("")).default(""),
  metaTitle:       z.string().max(60).optional().default(""),
  metaDescription: z.string().max(160).optional().default(""),
  metaKeywords:    z.string().optional().default(""),
  robots:          z.enum(["index,follow", "noindex,follow", "index,nofollow", "noindex,nofollow"]).optional().default("index,follow"),
});

export const updateQuestionSchema = createQuestionSchema.partial();

export const listQuestionsSchema = paginationSchema.extend({
  category:    z.coerce.number().int().positive().optional(),
  isNew:       z.coerce.boolean().optional(),
  isEssential: z.coerce.boolean().optional(),
});

export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;
export type UpdateQuestionInput = z.infer<typeof updateQuestionSchema>;
export type ListQuestionsQuery  = z.infer<typeof listQuestionsSchema>;
