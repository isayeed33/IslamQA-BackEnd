import { z } from "zod";

export const LANGUAGE_CODES = [
  "en", "id", "tr", "fr", "ur", "bn",
  "ru", "es", "fa", "hi", "de", "pt", "zh",
] as const;

export const languageCodeSchema = z.enum(LANGUAGE_CODES);
export type LanguageCode = z.infer<typeof languageCodeSchema>;

export const contentStatusSchema = z.enum(["draft", "published", "archived"]);
export type ContentStatus = z.infer<typeof contentStatusSchema>;

// ── Pagination ────────────────────────────────────────────────────────────────

export const paginationSchema = z.object({
  page:   z.coerce.number().int().min(1).default(1),
  limit:  z.coerce.number().int().min(1).max(100).default(10),
  lang:   languageCodeSchema.default("en"),
  sort:   z.string().optional(),
  order:  z.enum(["asc", "desc"]).default("desc"),
  search: z.string().optional(),
  status: z.enum(["draft", "published", "archived", "all"]).optional(),
});
export type PaginationQuery = z.infer<typeof paginationSchema>;

// ── Standard paginated response ───────────────────────────────────────────────

export function paginatedResponse<T>(items: T[], total: number, page: number, limit: number) {
  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

// ── ID param ──────────────────────────────────────────────────────────────────

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});
