import type { FastifyInstance } from "fastify";
import { prisma } from "../../lib/prisma";
import { makeSlug } from "../../lib/slugify";
import {
  createEssentialCategorySchema,
  createEssentialAnswerSchema,
  listEssentialAnswersSchema,
} from "../../schemas/essential.schema";
import { idParamSchema } from "../../schemas/common";

export async function essentialRoutes(fastify: FastifyInstance) {
  // ── Essential Categories ───────────────────────────────────────────────────

  fastify.get("/essential-categories", async (req) => {
    const lang = ((req.query as any).lang) ?? "en";

    const cats = await prisma.essentialCategory.findMany({
      where: { status: "published" },
      orderBy: { sortOrder: "asc" },
      include: {
        translations: { where: { languageCode: lang } },
        _count: { select: { answers: true } },
      },
    });

    return cats.map((c) => {
      const t = c.translations[0];
      return {
        id:            c.id,
        name:          t?.name        ?? "",
        description:   t?.description ?? "",
        image:         c.image,
        slug:          c.slug,
        questionCount: c._count.answers,
        status:        c.status,
      };
    });
  });

  fastify.get<{ Params: { id: string }; Querystring: { lang?: string } }>(
    "/essential-categories/:id",
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      const lang = (req.query as any).lang ?? "en";

      const cat = await prisma.essentialCategory.findUnique({
        where: { id },
        include: {
          translations: { where: { languageCode: lang } },
          answers: {
            where: { status: "published" },
            orderBy: [{ level: "asc" }, { sortOrder: "asc" }],
            include: {
              content: {
                include: { translations: { where: { languageCode: lang } } },
              },
            },
          },
        },
      });

      if (!cat) return reply.status(404).send({ message: "Not found" });

      const t = cat.translations[0];
      const levels = [1, 2].map((lvl) => ({
        id:        lvl,
        level:     lvl,
        questions: cat.answers
          .filter((a) => a.level === lvl)
          .map((a) => {
            const ct = a.content.translations[0];
            return {
              id:           a.content.id,
              title:        ct?.title        ?? "",
              slug:         a.content.slug,
              questionText: ct?.questionText ?? "",
              summaryText:  ct?.summaryText  ?? "",
            };
          }),
      }));

      return {
        id:          cat.id,
        name:        t?.name        ?? "",
        description: t?.description ?? "",
        image:       cat.image,
        slug:        cat.slug,
        levels,
      };
    }
  );

  fastify.post(
    "/essential-categories",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const body = createEssentialCategorySchema.parse(req.body);
      const slug = makeSlug(body.name);

      const cat = await prisma.essentialCategory.create({
        data: {
          slug,
          sortOrder: body.sortOrder,
          status:    body.status,
          translations: {
            create: { languageCode: body.language, name: body.name, description: body.description ?? "" },
          },
        },
      });

      return reply.status(201).send(cat);
    }
  );

  // ── Essential Answers ──────────────────────────────────────────────────────

  fastify.get("/essential-answers", async (req) => {
    const q = listEssentialAnswersSchema.parse(req.query);

    const answers = await prisma.essentialAnswer.findMany({
      where: {
        ...(q.categoryId ? { essentialCategoryId: q.categoryId } : {}),
        ...(q.level      ? { level: q.level }                    : {}),
        status: "published",
      },
      orderBy: { sortOrder: "asc" },
      include: {
        content: {
          include: { translations: { where: { languageCode: q.lang } } },
        },
        essentialCategory: {
          include: { translations: { where: { languageCode: q.lang } } },
        },
      },
    });

    return answers.map((a) => {
      const ct = a.content.translations[0];
      return {
        id:           a.content.id,
        essentialId:  a.id,
        title:        ct?.title        ?? "",
        slug:         a.content.slug,
        questionText: ct?.questionText ?? "",
        summaryText:  ct?.summaryText  ?? "",
        categoryId:   a.essentialCategoryId,
        level:        a.level,
        status:       a.status,
        language:     q.lang,
      };
    });
  });

  fastify.get<{ Params: { id: string }; Querystring: { lang?: string } }>(
    "/essential-answers/:id",
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      const lang = (req.query as any).lang ?? "en";

      const answer = await prisma.essentialAnswer.findFirst({
        where: { contentId: id },
        include: {
          content: { include: { translations: { where: { languageCode: lang } } } },
        },
      });

      if (!answer) return reply.status(404).send({ message: "Not found" });

      const ct = answer.content.translations[0];
      return {
        id:           answer.content.id,
        title:        ct?.title        ?? "",
        slug:         answer.content.slug,
        questionText: ct?.questionText ?? "",
        summaryText:  ct?.summaryText  ?? "",
        categoryId:   answer.essentialCategoryId,
        level:        answer.level,
        status:       answer.status,
        language:     lang,
      };
    }
  );

  fastify.post(
    "/essential-answers",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const body = createEssentialAnswerSchema.parse(req.body);
      const slug = makeSlug(body.title);

      const content = await prisma.content.create({
        data: {
          type:   "essential_answer",
          slug,
          status: body.status,
          translations: {
            create: {
              languageCode: body.language,
              title:        body.title,
              questionText: body.questionText,
              summaryText:  body.summaryText ?? "",
              isEssential:  true,
            },
          },
          essential: {
            create: {
              essentialCategoryId: body.essentialCategoryId,
              categoryId:          body.categoryId,
              level:               body.level,
              sortOrder:           body.sortOrder,
              status:              body.status,
            },
          },
        },
      });

      return reply.status(201).send({ id: content.id, slug: content.slug });
    }
  );

  fastify.delete<{ Params: { id: string } }>(
    "/essential-answers/:id",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      await prisma.content.delete({ where: { id } });
      return reply.status(204).send();
    }
  );
}
