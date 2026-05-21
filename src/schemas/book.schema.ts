import { z } from "zod";
import { languageCodeSchema, contentStatusSchema, paginationSchema } from "./common";

export const createBookSchema = z.object({
  title:       z.string().min(2).max(300),
  description: z.string().min(10),
  excerpt:     z.string().optional().default(""),
  author:      z.string().optional().default(""),
  language:    languageCodeSchema,
  status:          contentStatusSchema.default("draft"),
  metaTitle:       z.string().max(60).optional().default(""),
  metaDescription: z.string().max(160).optional().default(""),
  metaKeywords:    z.string().optional().default(""),
  robots:          z.enum(["index,follow", "noindex,follow", "index,nofollow", "noindex,nofollow"]).optional().default("index,follow"),
  pdfUrl:      z.string().url().optional().default(""),
});

export const updateBookSchema = createBookSchema.partial();

export const listBooksSchema = paginationSchema;

export type CreateBookInput = z.infer<typeof createBookSchema>;
export type UpdateBookInput = z.infer<typeof updateBookSchema>;
