import { z } from "zod";
import { languageCodeSchema, contentStatusSchema } from "./common";

export const createEssentialCategorySchema = z.object({
  name:        z.string().min(2).max(200),
  description: z.string().optional().default(""),
  sortOrder:   z.number().int().min(0).default(0),
  language:    languageCodeSchema,
  status:      contentStatusSchema.default("published"),
});

export const createEssentialAnswerSchema = z.object({
  essentialCategoryId: z.number().int().positive(),
  categoryId:          z.number().int().positive().optional(),
  title:               z.string().min(5).max(300),
  questionText:        z.string().min(20),
  summaryText:         z.string().optional().default(""),
  level:               z.literal(1).or(z.literal(2)),
  sortOrder:           z.number().int().min(0).default(0),
  language:            languageCodeSchema,
  status:              contentStatusSchema.default("published"),
});

export const listEssentialAnswersSchema = z.object({
  categoryId: z.coerce.number().int().positive().optional(),
  level:      z.coerce.number().int().min(1).max(2).optional(),
  lang:       languageCodeSchema.default("en"),
});

export type CreateEssentialCategoryInput = z.infer<typeof createEssentialCategorySchema>;
export type CreateEssentialAnswerInput   = z.infer<typeof createEssentialAnswerSchema>;
