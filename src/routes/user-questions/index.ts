import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { idParamSchema } from "../../schemas/common";

const createUserQuestionSchema = z.object({
  name:      z.string().max(200).optional().default(""),
  email:     z.string().email().max(300).optional().or(z.literal("")).default(""),
  questions: z.array(z.string().min(1).max(2000)).min(1).max(20),
});

const updateUserQuestionSchema = z.object({
  status: z.enum(["pending", "reviewed", "answered"]).optional(),
  notes:  z.string().max(5000).optional(),
});

function fmt(item: any) {
  return {
    id:        item.id,
    name:      item.name,
    email:     item.email,
    questions: item.questions as string[],
    status:    item.status,
    notes:     item.notes,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export async function userQuestionRoutes(fastify: FastifyInstance) {

  // POST /api/user-questions — public
  fastify.post("/user-questions", async (req, reply) => {
    const body = createUserQuestionSchema.parse(req.body);
    const item = await prisma.userQuestion.create({
      data: {
        name:      body.name,
        email:     body.email,
        questions: body.questions,
      },
    });
    return reply.status(201).send(fmt(item));
  });

  // GET /api/user-questions?status=pending — admin only
  fastify.get<{ Querystring: { status?: string; page?: string; limit?: string } }>(
    "/user-questions",
    { preHandler: [fastify.authenticate] },
    async (req) => {
      const { status, page = "1", limit = "50" } = req.query;
      const skip = (Number(page) - 1) * Number(limit);

      const where = status && status !== "all" ? { status: status as any } : {};

      const [items, total] = await prisma.$transaction([
        prisma.userQuestion.findMany({
          where,
          skip,
          take:    Number(limit),
          orderBy: { createdAt: "desc" },
        }),
        prisma.userQuestion.count({ where }),
      ]);

      return {
        items:      items.map(fmt),
        total,
        page:       Number(page),
        limit:      Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      };
    },
  );

  // PATCH /api/user-questions/:id — admin only
  fastify.patch<{ Params: { id: string } }>(
    "/user-questions/:id",
    { preHandler: [fastify.authenticate] },
    async (req) => {
      const { id } = idParamSchema.parse(req.params);
      const body   = updateUserQuestionSchema.parse(req.body);
      const item   = await prisma.userQuestion.update({
        where: { id },
        data:  {
          ...(body.status !== undefined ? { status: body.status } : {}),
          ...(body.notes  !== undefined ? { notes:  body.notes  } : {}),
        },
      });
      return fmt(item);
    },
  );

  // DELETE /api/user-questions/:id — admin only
  fastify.delete<{ Params: { id: string } }>(
    "/user-questions/:id",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      await prisma.userQuestion.delete({ where: { id } });
      return reply.status(204).send();
    },
  );
}
