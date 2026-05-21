import type { FastifyInstance } from "fastify";
import { prisma } from "../../lib/prisma";
import { uploadFile } from "../../lib/s3";
import { uploadKnowledgeFileSchema, listKnowledgeFilesSchema } from "../../schemas/knowledge-file.schema";
import { idParamSchema, paginatedResponse } from "../../schemas/common";

export async function knowledgeFileRoutes(fastify: FastifyInstance) {
  fastify.get("/knowledge-files", async (req) => {
    const q = listKnowledgeFilesSchema.parse(req.query);
    const { page, limit, lang, category, status } = q;
    const skip = (page - 1) * limit;

    const where = {
      languageCode: lang,
      ...(status   ? { status }               : { status: "published" as const }),
      ...(category ? { categoryId: category } : {}),
    };

    const [items, total] = await prisma.$transaction([
      prisma.knowledgeFile.findMany({
        where, skip, take: limit,
        orderBy: { uploadedAt: "desc" },
        include: { category: { include: { translations: { where: { languageCode: lang } } } } },
      }),
      prisma.knowledgeFile.count({ where }),
    ]);

    return paginatedResponse(
      items.map((f) => ({
        id:           f.id,
        name:         f.name,
        description:  f.description,
        fileType:     f.fileType,
        fileSize:     f.fileSize,
        url:          f.url,
        categoryId:   f.categoryId,
        categoryName: f.category?.translations[0]?.name ?? "",
        downloads:    f.downloads,
        status:       f.status,
        language:     f.languageCode,
        uploadedAt:   f.uploadedAt,
        updatedAt:    f.updatedAt,
      })),
      total,
      page,
      limit
    );
  });

  fastify.post(
    "/knowledge-files/upload",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const fields: Record<string, string> = {};
      let fileUrl  = "";
      let fileSize = "";
      let fileType = "";

      for await (const part of req.parts()) {
        if (part.type === "file") {
          const buf = await part.toBuffer();
          fileType = part.mimetype;
          fileSize = `${(buf.byteLength / 1024).toFixed(0)} KB`;
          fileUrl  = await uploadFile(buf, part.filename ?? "file", part.mimetype, "files");
        } else if (part.type === "field") {
          fields[part.fieldname] = part.value as string;
        }
      }

      if (!fileUrl) return reply.status(400).send({ message: "No file uploaded" });

      const body = uploadKnowledgeFileSchema.parse(fields);

      const kf = await prisma.knowledgeFile.create({
        data: {
          name:         body.name,
          description:  body.description ?? "",
          fileType,
          fileSize,
          url:          fileUrl,
          categoryId:   body.categoryId,
          languageCode: body.language,
          status:       body.status,
        },
      });

      return reply.status(201).send(kf);
    }
  );

  fastify.delete<{ Params: { id: string } }>(
    "/knowledge-files/:id",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const { id } = idParamSchema.parse(req.params);
      await prisma.knowledgeFile.delete({ where: { id } });
      return reply.status(204).send();
    }
  );
}
