import type { FastifyInstance } from "fastify";
import { listCategoriesSchema, createCategorySchema, updateCategorySchema } from "../../schemas/category.schema";
import { idParamSchema } from "../../schemas/common";
import {
  listCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
} from "../../services/category.service";

export async function categoryRoutes(fastify: FastifyInstance) {
  fastify.get("/categories", async (req) => {
    const q = listCategoriesSchema.parse(req.query);
    return listCategories(q.lang, q.parentId ?? undefined);
  });

  fastify.get<{ Params: { id: string }; Querystring: { lang?: string } }>(
    "/categories/:id",
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      const lang = (req.query as any).lang ?? "en";
      const item = await getCategory(id, lang);
      if (!item) return reply.status(404).send({ message: "Not found" });
      return item;
    }
  );

  fastify.post(
    "/categories",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const body = createCategorySchema.parse(req.body);
      return reply.status(201).send(await createCategory(body));
    }
  );

  fastify.patch<{ Params: { id: string } }>(
    "/categories/:id",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      const body = updateCategorySchema.parse(req.body);
      return updateCategory(id, body);
    }
  );

  fastify.delete<{ Params: { id: string } }>(
    "/categories/:id",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      await deleteCategory(id);
      return reply.status(204).send();
    }
  );
}
