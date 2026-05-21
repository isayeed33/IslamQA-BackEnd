import { prisma } from "../lib/prisma";
import { paginatedResponse } from "../schemas/common";

type SearchType = "answers" | "articles" | "books" | "all";

export async function search(opts: {
  q: string;
  type: SearchType;
  lang: string;
  page: number;
  limit: number;
}) {
  const { q, type, lang, page, limit } = opts;
  const skip = (page - 1) * limit;

  const contentTypes: string[] = [];
  if (type === "answers" || type === "all") contentTypes.push("question_answer");
  if (type === "articles" || type === "all") contentTypes.push("article");
  if (type === "books"    || type === "all") contentTypes.push("book");

  const where = {
    type:   { in: contentTypes as any },
    status: "published" as const,
    translations: {
      some: {
        languageCode: lang,
        OR: [
          { title:   { contains: q, mode: "insensitive" as const } },
          { excerpt: { contains: q, mode: "insensitive" as const } },
          { body:    { contains: q, mode: "insensitive" as const } },
        ],
      },
    },
  };

  const [items, total] = await prisma.$transaction([
    prisma.content.findMany({
      where,
      skip,
      take: limit,
      orderBy: { views: "desc" },
      include: {
        translations: { where: { languageCode: lang } },
      },
    }),
    prisma.content.count({ where }),
  ]);

  const formatted = items.map((c) => {
    const t = c.translations[0];
    return {
      id:      c.id,
      type:    c.type,
      slug:    c.slug,
      title:   t?.title   ?? "",
      excerpt: t?.excerpt ?? "",
      views:   c.views,
    };
  });

  return paginatedResponse(formatted, total, page, limit);
}
