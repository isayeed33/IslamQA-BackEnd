import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { languageCodeSchema } from "../../schemas/common";
import { search } from "../../services/search.service";

const searchQuerySchema = z.object({
  q:     z.string().min(1).max(200),
  type:  z.enum(["answers", "articles", "books", "all"]).default("all"),
  lang:  languageCodeSchema.default("en"),
  page:  z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export async function searchRoutes(fastify: FastifyInstance) {
  fastify.get("/search", async (req) => {
    const q = searchQuerySchema.parse(req.query);
    return search(q);
  });
}
