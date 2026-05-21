import { z } from "zod";
import { languageCodeSchema, contentStatusSchema, paginationSchema } from "./common";

export const uploadKnowledgeFileSchema = z.object({
  name:        z.string().min(2).max(200),
  description: z.string().optional().default(""),
  categoryId:  z.coerce.number().int().positive().optional(),
  language:    languageCodeSchema,
  status:      contentStatusSchema.default("published"),
  // url / fileType / fileSize injected after S3 upload
});

export const listKnowledgeFilesSchema = paginationSchema.extend({
  category: z.coerce.number().int().positive().optional(),
});

export type UploadKnowledgeFileInput = z.infer<typeof uploadKnowledgeFileSchema>;
