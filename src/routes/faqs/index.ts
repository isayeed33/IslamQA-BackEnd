import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { idParamSchema } from "../../schemas/common";
import {
  listFaqs, getFaq, createFaq, updateFaq, deleteFaq,
} from "../../services/faq.service";

const faqBodySchema = z.object({
  question:     z.string().min(1).max(500),
  answer:       z.string().min(1),
  question_ar:  z.string().optional().default(""),
  answer_ar:    z.string().optional().default(""),
  question_ru:  z.string().optional().default(""),
  answer_ru:    z.string().optional().default(""),
  sortOrder:    z.number().int().min(0).default(0),
  status:       z.enum(["draft", "published", "archived"]).default("published"),
});

export async function faqRoutes(fastify: FastifyInstance) {
  // GET /api/faqs?lang=en&status=published
  fastify.get<{ Querystring: { lang?: string; status?: string } }>(
    "/faqs",
    async (req) => {
      const { lang = "en", status } = req.query;
      return listFaqs(lang, status);
    },
  );

  // GET /api/faqs/:id
  fastify.get<{ Params: { id: string }; Querystring: { lang?: string } }>(
    "/faqs/:id",
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      const lang = (req.query as any).lang ?? "en";
      const item = await getFaq(id, lang);
      if (!item) return reply.status(404).send({ message: "Not found" });
      return item;
    },
  );

  // POST /api/faqs
  fastify.post(
    "/faqs",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const body = faqBodySchema.parse(req.body);
      const item = await createFaq(body);
      return reply.status(201).send(item);
    },
  );

  // PATCH /api/faqs/:id
  fastify.patch<{ Params: { id: string } }>(
    "/faqs/:id",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      const body = faqBodySchema.partial().parse(req.body);
      const item = await updateFaq(id, body);
      return item;
    },
  );

  // DELETE /api/faqs/:id
  fastify.delete<{ Params: { id: string } }>(
    "/faqs/:id",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      await deleteFaq(id);
      return reply.status(204).send();
    },
  );
}
