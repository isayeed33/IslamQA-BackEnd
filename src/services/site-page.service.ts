import { prisma } from "../lib/prisma";

const PAGE_SLUGS = ["about", "terms", "privacy"] as const;

export type SitePageSlug = typeof PAGE_SLUGS[number];

type SitePageInput = {
  title?: string;
  content?: string;
};

/** Ensure all pages exist in DB (called on first access if needed) */
async function ensurePage(slug: string) {
  return prisma.sitePage.upsert({
    where: { slug },
    create: { slug },
    update: {},
  });
}

export async function listSitePages() {
  await Promise.all(PAGE_SLUGS.map(ensurePage));

  const pages = await prisma.sitePage.findMany({
    where: { slug: { in: [...PAGE_SLUGS] } },
    include: { translations: true },
    orderBy: { id: "asc" },
  });

  return pages.map(formatPage);
}

export async function getSitePage(slug: string) {
  await ensurePage(slug);

  const page = await prisma.sitePage.findUnique({
    where: { slug },
    include: { translations: true },
  });
  if (!page) return null;
  return formatPage(page);
}

export async function updateSitePage(slug: string, input: SitePageInput) {
  await ensurePage(slug);

  const page = await prisma.sitePage.findUnique({ where: { slug } });
  if (!page) return null;

  const updates: any[] = [];

  if (input.title !== undefined || input.content !== undefined) {
    updates.push(
      prisma.sitePageTranslation.upsert({
        where: { pageId_languageCode: { pageId: page.id, languageCode: "en" } },
        create: { pageId: page.id, languageCode: "en", title: input.title ?? "", content: input.content ?? "" },
        update: {
          ...(input.title   !== undefined ? { title:   input.title   } : {}),
          ...(input.content !== undefined ? { content: input.content } : {}),
        },
      }),
    );
  }

  await prisma.$transaction([
    prisma.sitePage.update({ where: { slug }, data: {} }),
    ...updates,
  ]);

  return getSitePage(slug);
}

function formatPage(page: any) {
  const en = page.translations?.find((t: any) => t.languageCode === "en");
  return {
    id:        page.id,
    slug:      page.slug,
    updatedAt: page.updatedAt,
    title:     en?.title   ?? "",
    content:   en?.content ?? "",
  };
}
