import { z } from "zod";
import { languageCodeSchema, contentStatusSchema, paginationSchema } from "./common";

const articleSectionSchema = z.object({
  heading:    z.string(),
  paragraphs: z.array(z.string()),
});

export const createArticleSchema = z.object({
  title:    z.string().min(5).max(300),
  excerpt:  z.string().min(10),
  author:   z.string().optional().default(""),
  toc:      z.array(z.string()).optional().default([]),
  sections: z.array(articleSectionSchema).optional().default([]),
  language: languageCodeSchema,
  status:          contentStatusSchema.default("draft"),
  metaTitle:       z.string().max(60).optional().default(""),
  metaDescription: z.string().max(160).optional().default(""),
  metaKeywords:    z.string().optional().default(""),
  robots:          z.enum(["index,follow", "noindex,follow", "index,nofollow", "noindex,nofollow"]).optional().default("index,follow"),
  // image handled separately as multipart upload
});

export const updateArticleSchema = createArticleSchema.partial();

export const listArticlesSchema = paginationSchema;

export type CreateArticleInput = z.infer<typeof createArticleSchema>;
export type UpdateArticleInput = z.infer<typeof updateArticleSchema>;
