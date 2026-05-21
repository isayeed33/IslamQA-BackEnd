import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { idParamSchema } from "../../schemas/common";
import {
  listCorrections,
  createCorrection,
  updateCorrectionStatus,
  deleteCorrection,
} from "../../services/correction.service";

const createCorrectionSchema = z.object({
  contentType: z.enum(["question", "article", "book", "knowledge_file"]),
  contentId:   z.number().int().positive(),
  name:        z.string().max(200).optional().default(""),
  email:       z.string().max(300).optional().default(""),
  description: z.string().min(1).max(2000),
  suggestion:  z.string().min(1).max(2000),
});

const updateStatusSchema = z.object({
  status: z.enum(["pending", "reviewed", "resolved"]),
});

export async function correctionRoutes(fastify: FastifyInstance) {
  // GET /api/corrections?status=pending — admin only
  fastify.get<{ Querystring: { status?: string } }>(
    "/corrections",
    { preHandler: [fastify.authenticate] },
    async (req) => {
      const { status } = req.query;
      return listCorrections(status);
    },
  );

  // POST /api/corrections — public (no auth required)
  fastify.post(
    "/corrections",
    async (req, reply) => {
      const body = createCorrectionSchema.parse(req.body);
      const item = await createCorrection(body);
      return reply.status(201).send(item);
    },
  );

  // PATCH /api/corrections/:id — admin only
  fastify.patch<{ Params: { id: string } }>(
    "/corrections/:id",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      const { status } = updateStatusSchema.parse(req.body);
      const item = await updateCorrectionStatus(id, status);
      return item;
    },
  );

  // DELETE /api/corrections/:id — admin only
  fastify.delete<{ Params: { id: string } }>(
    "/corrections/:id",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      await deleteCorrection(id);
      return reply.status(204).send();
    },
  );
}
