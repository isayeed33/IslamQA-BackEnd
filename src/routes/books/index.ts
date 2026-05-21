import type { FastifyInstance } from "fastify";
import { prisma } from "../../lib/prisma";
import { uploadImage, uploadFile } from "../../lib/s3";
import { makeSlug } from "../../lib/slugify";
import { createBookSchema, updateBookSchema, listBooksSchema } from "../../schemas/book.schema";
import { idParamSchema, paginatedResponse } from "../../schemas/common";

export async function bookRoutes(fastify: FastifyInstance) {
  fastify.get("/books", async (req) => {
    const q = listBooksSchema.parse(req.query);
    const { page, limit, lang, status, search, order } = q;
    const skip = (page - 1) * limit;

    const where = {
      type:   "book" as const,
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
        where, skip, take: limit,
        orderBy: { createdAt: order },
        include: {
          translations: { where: { languageCode: lang } },
          book: true,
        },
      }),
      prisma.content.count({ where }),
    ]);

    return paginatedResponse(items.map((c) => formatBook(c, lang)), total, page, limit);
  });

  fastify.get<{ Params: { id: string }; Querystring: { lang?: string } }>(
    "/books/:id",
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      const lang = (req.query as any).lang ?? "en";
      const item = await prisma.content.findFirst({
        where: { id, type: "book" },
        include: { translations: { where: { languageCode: lang } }, book: true },
      });
      if (!item) return reply.status(404).send({ message: "Not found" });
      prisma.content.update({ where: { id }, data: { views: { increment: 1 } } }).catch(() => {});
      return formatBook(item, lang);
    }
  );

  // POST /api/books  (multipart: metadata + pdfUrl string + optional cover image)
  fastify.post(
    "/books",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const fields: Record<string, string> = {};
      let coverUrl = "";

      for await (const part of req.parts()) {
        if (part.type === "file") {
          if (part.fieldname === "cover") {
            const buf = await part.toBuffer();
            coverUrl = await uploadImage(buf, part.filename ?? "cover.jpg");
          } else {
            // consume and ignore unexpected file fields
            await part.toBuffer();
          }
        } else if (part.type === "field") {
          fields[part.fieldname] = part.value as string;
        }
      }

      const body = createBookSchema.parse(fields);
      const pdfUrl = body.pdfUrl ?? "";
      const fileSize = "";
      const slug = makeSlug(body.title);
      const slugCount = await prisma.content.count({ where: { slug: { startsWith: slug } } });
      const finalSlug = slugCount === 0 ? slug : `${slug}-${slugCount + 1}`;

      const item = await prisma.content.create({
        data: {
          type:   "book",
          slug:   finalSlug,
          status: body.status,
          translations: {
            create: {
              languageCode:    body.language,
              title:           body.title,
              body:            body.description,
              excerpt:         body.excerpt ?? "",
              author:          body.author ?? "",
              metaTitle:       body.metaTitle ?? "",
              metaDescription: body.metaDescription ?? "",
              metaKeywords:    body.metaKeywords ?? "",
              robots:          body.robots ?? "index,follow",
            },
          },
          book: {
            create: { pdfUrl, coverUrl, fileSize, downloads: 0 },
          },
        },
        include: {
          translations: { where: { languageCode: body.language } },
          book: true,
        },
      });

      return reply.status(201).send(formatBook(item, body.language));
    }
  );

  fastify.patch<{ Params: { id: string } }>(
    "/books/:id",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      const body = updateBookSchema.parse(req.body);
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
                title:           body.title ?? "",
                body:            body.description ?? "",
                excerpt:         body.excerpt ?? "",
                author:          body.author ?? "",
                metaTitle:       body.metaTitle ?? "",
                metaDescription: body.metaDescription ?? "",
                metaKeywords:    body.metaKeywords ?? "",
                robots:          body.robots ?? "index,follow",
              },
              update: {
                ...(body.title           ? { title:           body.title }           : {}),
                ...(body.description     ? { body:            body.description }     : {}),
                ...(body.excerpt         ? { excerpt:         body.excerpt }         : {}),
                ...(body.author          ? { author:          body.author }          : {}),
                ...(body.metaTitle       !== undefined ? { metaTitle:       body.metaTitle }       : {}),
                ...(body.metaDescription !== undefined ? { metaDescription: body.metaDescription } : {}),
                ...(body.metaKeywords    !== undefined ? { metaKeywords:    body.metaKeywords }    : {}),
                ...(body.robots          !== undefined ? { robots:          body.robots }          : {}),
              },
            },
          },
          ...(body.pdfUrl !== undefined ? {
            book: { update: { pdfUrl: body.pdfUrl } },
          } : {}),
        },
        include: { translations: { where: { languageCode: lang } }, book: true },
      });
      return formatBook(item, lang);
    }
  );

  fastify.delete<{ Params: { id: string } }>(
    "/books/:id",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      await prisma.content.delete({ where: { id, type: "book" } });
      return reply.status(204).send();
    }
  );
}

function formatBook(content: any, lang: string) {
  const t   = content.translations?.[0];
  const bk  = content.book;
  return {
    id:          content.id,
    title:       t?.title   ?? "",
    description: t?.body    ?? "",
    excerpt:     t?.excerpt ?? "",
    author:      t?.author  ?? "",
    image:       bk?.coverUrl  ?? "",
    pdfUrl:      bk?.pdfUrl    ?? "",
    fileSize:    bk?.fileSize  ?? "",
    downloads:       bk?.downloads ?? 0,
    date:            content.createdAt?.toISOString().slice(0, 10) ?? "",
    slug:            content.slug,
    status:          content.status,
    language:        lang,
    metaTitle:       t?.metaTitle       ?? "",
    metaDescription: t?.metaDescription ?? "",
    metaKeywords:    t?.metaKeywords    ?? "",
    robots:          t?.robots          ?? "index,follow",
    createdAt:       content.createdAt,
    updatedAt:       content.updatedAt,
  };
}
