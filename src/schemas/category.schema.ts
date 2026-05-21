import { z } from "zod";
import { languageCodeSchema, contentStatusSchema } from "./common";

export const createCategorySchema = z.object({
  name:        z.string().min(2).max(200),
  description: z.string().optional().default(""),
  icon:        z.string().optional().default(""),
  parentId:    z.number().int().positive().optional(),
  sortOrder:   z.number().int().min(0).default(0),
  language:        languageCodeSchema,
  status:          contentStatusSchema.default("published"),
  metaTitle:       z.string().max(60).optional().default(""),
  metaDescription: z.string().max(160).optional().default(""),
  metaKeywords:    z.string().optional().default(""),
  robots:          z.enum(["index,follow", "noindex,follow", "index,nofollow", "noindex,nofollow"]).optional().default("index,follow"),
});

export const updateCategorySchema = createCategorySchema.partial();

export const listCategoriesSchema = z.object({
  lang:     languageCodeSchema.default("en"),
  parentId: z.coerce.number().int().positive().optional().nullable(),
  status:   contentStatusSchema.optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
