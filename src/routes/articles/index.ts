import type { FastifyInstance } from "fastify";
import { prisma } from "../../lib/prisma";
import { uploadImage } from "../../lib/s3";
import { makeSlug } from "../../lib/slugify";
import { createArticleSchema, updateArticleSchema, listArticlesSchema } from "../../schemas/article.schema";
import { idParamSchema, paginatedResponse } from "../../schemas/common";

export async function articleRoutes(fastify: FastifyInstance) {
  // GET /api/articles
  fastify.get("/articles", async (req) => {
    const q = listArticlesSchema.parse(req.query);
    const { page, limit, lang, status, search, order } = q;
    const skip = (page - 1) * limit;

    const where = {
      type:   "article" as const,
      ...(status && status !== "all" ? { status } : status === "all" ? {} : { status: "published" as const }),
      translations: {
        some: {
          languageCode: lang,
          ...(search ? { title: { contains: search, mode: "insensitive" as const } } : {}),
        },
      },
    };

    const [items, total] = await prisma.$transaction([
      prisma.content.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: order },
        include: { translations: { where: { languageCode: lang } } },
      }),
      prisma.content.count({ where }),
    ]);

    return paginatedResponse(items.map((c) => formatArticle(c, lang)), total, page, limit);
  });

  // GET /api/articles/:id
  fastify.get<{ Params: { id: string }; Querystring: { lang?: string } }>(
    "/articles/:id",
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      const lang = (req.query as any).lang ?? "en";
      const item = await prisma.content.findFirst({
        where: { id, type: "article" },
        include: { translations: { where: { languageCode: lang } } },
      });
      if (!item) return reply.status(404).send({ message: "Not found" });
      prisma.content.update({ where: { id }, data: { views: { increment: 1 } } }).catch(() => {});
      return formatArticle(item, lang);
    }
  );

  // POST /api/articles  (multipart: fields + optional image file)
  fastify.post(
    "/articles",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const parts = req.parts();
      const fields: Record<string, string> = {};
      let imageUrl = "";

      for await (const part of parts) {
        if (part.type === "file" && part.fieldname === "image") {
          const buf = await part.toBuffer();
          imageUrl = await uploadImage(buf, part.filename ?? "article.jpg");
        } else if (part.type === "field") {
          fields[part.fieldname] = part.value as string;
        }
      }

      const body = createArticleSchema.parse({
        ...fields,
        toc:      fields.toc      ? JSON.parse(fields.toc)      : [],
        sections: fields.sections ? JSON.parse(fields.sections) : [],
      });

      const slug = makeSlug(body.title);
      const slugCount = await prisma.content.count({ where: { slug: { startsWith: slug } } });
      const finalSlug = slugCount === 0 ? slug : `${slug}-${slugCount + 1}`;

      const item = await prisma.content.create({
        data: {
          type:   "article",
          slug:   finalSlug,
          status: body.status,
          translations: {
            create: {
              languageCode:    body.language,
              title:           body.title,
              excerpt:         body.excerpt,
              author:          body.author ?? "",
              toc:             body.toc,
              sections:        body.sections,
              body:            imageUrl, // re-used for cover image URL
              metaTitle:       body.metaTitle ?? "",
              metaDescription: body.metaDescription ?? "",
              metaKeywords:    body.metaKeywords ?? "",
              robots:          body.robots ?? "index,follow",
            },
          },
        },
        include: { translations: { where: { languageCode: body.language } } },
      });

      return reply.status(201).send(formatArticle(item, body.language, imageUrl));
    }
  );

  // PATCH /api/articles/:id
  fastify.patch<{ Params: { id: string } }>(
    "/articles/:id",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);

      let imageUrl: string | undefined;
      let fields: Record<string, string> = {};

      if (req.headers["content-type"]?.includes("multipart")) {
        for await (const part of req.parts()) {
          if (part.type === "file" && part.fieldname === "image") {
            const buf = await part.toBuffer();
            imageUrl = await uploadImage(buf, part.filename ?? "article.jpg");
          } else if (part.type === "field") {
            fields[part.fieldname] = part.value as string;
          }
        }
      } else {
        fields = req.body as Record<string, string>;
      }

      const body = updateArticleSchema.parse({
        ...fields,
        toc:      fields.toc      ? JSON.parse(fields.toc)      : undefined,
        sections: fields.sections ? JSON.parse(fields.sections) : undefined,
      });
      const lang = body.language ?? "en";

      const item = await prisma.content.update({
        where: { id },
        data: {
          ...(body.status ? { status: body.status } : {}),
          translations: {
            upsert: {
              where: { contentId_languageCode: { contentId: id, languageCode: lang } },
              create: {
                languageCode:    lang,
                title:           body.title   ?? "",
                excerpt:         body.excerpt ?? "",
                author:          body.author  ?? "",
                toc:             body.toc     ?? [],
                sections:        body.sections ?? [],
                body:            imageUrl ?? "",
                metaTitle:       body.metaTitle ?? "",
                metaDescription: body.metaDescription ?? "",
                metaKeywords:    body.metaKeywords ?? "",
                robots:          body.robots ?? "index,follow",
              },
              update: {
                ...(body.title           ? { title:           body.title }           : {}),
                ...(body.excerpt         ? { excerpt:         body.excerpt }         : {}),
                ...(body.author          ? { author:          body.author }          : {}),
                ...(body.toc             ? { toc:             body.toc }             : {}),
                ...(body.sections        ? { sections:        body.sections }        : {}),
                ...(imageUrl             ? { body:            imageUrl }             : {}),
                ...(body.metaTitle       !== undefined ? { metaTitle:       body.metaTitle }       : {}),
                ...(body.metaDescription !== undefined ? { metaDescription: body.metaDescription } : {}),
                ...(body.metaKeywords    !== undefined ? { metaKeywords:    body.metaKeywords }    : {}),
                ...(body.robots          !== undefined ? { robots:          body.robots }          : {}),
              },
            },
          },
        },
        include: { translations: { where: { languageCode: lang } } },
      });

      return formatArticle(item, lang);
    }
  );

  // DELETE /api/articles/:id  (admin only)
  fastify.delete<{ Params: { id: string } }>(
    "/articles/:id",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      await prisma.content.delete({ where: { id, type: "article" } });
      return reply.status(204).send();
    }
  );
}

function formatArticle(content: any, lang: string, imageUrlOverride?: string) {
  const t = content.translations?.[0];
  return {
    id:        content.id,
    title:     t?.title     ?? "",
    excerpt:   t?.excerpt   ?? "",
    image:     imageUrlOverride ?? t?.body ?? "",
    date:      content.createdAt?.toISOString().slice(0, 10) ?? "",
    slug:      content.slug,
    views:     content.views,
    toc:       t?.toc      ?? [],
    sections:  t?.sections ?? [],
    author:          t?.author          ?? "",
    status:          content.status,
    language:        lang,
    metaTitle:       t?.metaTitle       ?? "",
    metaDescription: t?.metaDescription ?? "",
    metaKeywords:    t?.metaKeywords    ?? "",
    robots:          t?.robots          ?? "index,follow",
    createdAt: content.createdAt,
    updatedAt: content.updatedAt,
  };
}
