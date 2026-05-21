import type { FastifyInstance } from "fastify";
import {
  createQuestionSchema,
  updateQuestionSchema,
  listQuestionsSchema,
} from "../../schemas/question.schema";
import { idParamSchema } from "../../schemas/common";
import {
  listQuestions,
  getQuestion,
  createQuestion,
  updateQuestion,
  deleteQuestion,
} from "../../services/question.service";

export async function questionRoutes(fastify: FastifyInstance) {
  // GET /api/questions
  fastify.get("/questions", async (req, reply) => {
    const q = listQuestionsSchema.parse(req.query);
    return listQuestions(q);
  });

  // GET /api/questions/:id
  fastify.get<{ Params: { id: string }; Querystring: { lang?: string } }>(
    "/questions/:id",
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      const lang = (req.query as any).lang ?? "en";
      const item = await getQuestion(id, lang);
      if (!item) return reply.status(404).send({ message: "Not found" });
      return item;
    }
  );

  // POST /api/questions  (editor+)
  fastify.post(
    "/questions",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const body = createQuestionSchema.parse(req.body);
      const item = await createQuestion(body, req.userId);
      return reply.status(201).send(item);
    }
  );

  // PATCH /api/questions/:id  (editor+)
  fastify.patch<{ Params: { id: string } }>(
    "/questions/:id",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      const body = updateQuestionSchema.parse(req.body);
      const item = await updateQuestion(id, body, req.userId);
      return item;
    }
  );

  // DELETE /api/questions/:id  (admin only)
  fastify.delete<{ Params: { id: string } }>(
    "/questions/:id",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      await deleteQuestion(id);
      return reply.status(204).send();
    }
  );
}
