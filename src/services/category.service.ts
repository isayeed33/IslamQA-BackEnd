import { prisma } from "../lib/prisma";
import { makeSlug } from "../lib/slugify";
import type { CreateCategoryInput, UpdateCategoryInput } from "../schemas/category.schema";

// In-process category tree cache (invalidated on write)
let _categoryTreeCache: Map<string, unknown> | null = null;
let _cacheTs = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

function invalidateCache() {
  _categoryTreeCache = null;
}

// ── List (hierarchical tree) ──────────────────────────────────────────────────

export async function listCategories(lang: string, parentId?: number | null) {
  const cacheKey = `${lang}:${parentId ?? "root"}`;

  if (_categoryTreeCache?.has(cacheKey) && Date.now() - _cacheTs < CACHE_TTL) {
    return _categoryTreeCache.get(cacheKey);
  }

  const where: Record<string, unknown> = {
    status: "published",
    parentId: parentId !== undefined ? parentId : null,
  };

  const categories = await prisma.category.findMany({
    where,
    orderBy: { sortOrder: "asc" },
    include: {
      translations: { where: { languageCode: lang } },
      children: {
        where: { status: "published" },
        orderBy: { sortOrder: "asc" },
        include: {
          translations: { where: { languageCode: lang } },
          _count: { select: { contentLinks: true } },
        },
      },
      _count: { select: { contentLinks: true, children: true } },
    },
  });

  const result = categories.map(formatCategory);

  if (!_categoryTreeCache) _categoryTreeCache = new Map();
  _categoryTreeCache.set(cacheKey, result);
  _cacheTs = Date.now();

  return result;
}

// ── Get one ───────────────────────────────────────────────────────────────────

export async function getCategory(id: number, lang: string) {
  const cat = await prisma.category.findUnique({
    where: { id },
    include: {
      translations: { where: { languageCode: lang } },
      children: {
        orderBy: { sortOrder: "asc" },
        include: {
          translations: { where: { languageCode: lang } },
          _count: { select: { contentLinks: true } },
        },
      },
      _count: { select: { contentLinks: true, children: true } },
    },
  });
  return cat ? formatCategory(cat) : null;
}

// ── Create ────────────────────────────────────────────────────────────────────

export async function createCategory(input: CreateCategoryInput) {
  const slug = await uniqueSlug(makeSlug(input.name));
  const cat = await prisma.category.create({
    data: {
      slug,
      icon:      input.icon ?? "",
      parentId:  input.parentId,
      sortOrder: input.sortOrder,
      status:    input.status,
      translations: {
        create: {
          languageCode:    input.language,
          name:            input.name,
          description:     input.description ?? "",
          metaTitle:       input.metaTitle ?? "",
          metaDescription: input.metaDescription ?? "",
          metaKeywords:    input.metaKeywords ?? "",
          robots:          input.robots ?? "index,follow",
        },
      },
    },
    include: { translations: true, _count: { select: { contentLinks: true, children: true } } },
  });
  invalidateCache();
  return formatCategory(cat);
}

// ── Update ────────────────────────────────────────────────────────────────────

export async function updateCategory(id: number, input: UpdateCategoryInput) {
  const lang = input.language ?? "en";
  const cat = await prisma.category.update({
    where: { id },
    data: {
      ...(input.icon      !== undefined ? { icon: input.icon }           : {}),
      ...(input.parentId  !== undefined ? { parentId: input.parentId }   : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      ...(input.status    !== undefined ? { status: input.status }       : {}),
      ...(input.name ? {
        translations: {
          upsert: {
            where: { categoryId_languageCode: { categoryId: id, languageCode: lang } },
            create: {
              languageCode:    lang,
              name:            input.name,
              description:     input.description ?? "",
              metaTitle:       input.metaTitle ?? "",
              metaDescription: input.metaDescription ?? "",
              metaKeywords:    input.metaKeywords ?? "",
              robots:          input.robots ?? "index,follow",
            },
            update: {
              name: input.name,
              ...(input.description    !== undefined ? { description:     input.description }    : {}),
              ...(input.metaTitle      !== undefined ? { metaTitle:       input.metaTitle }      : {}),
              ...(input.metaDescription !== undefined ? { metaDescription: input.metaDescription } : {}),
              ...(input.metaKeywords   !== undefined ? { metaKeywords:    input.metaKeywords }   : {}),
              ...(input.robots         !== undefined ? { robots:          input.robots }         : {}),
            },
          },
        },
      } : {}),
    },
    include: { translations: true, _count: { select: { contentLinks: true, children: true } } },
  });
  invalidateCache();
  return formatCategory(cat);
}

// ── Delete ────────────────────────────────────────────────────────────────────

export async function deleteCategory(id: number) {
  await prisma.category.delete({ where: { id } });
  invalidateCache();
}

// ── Formatter ─────────────────────────────────────────────────────────────────

function formatCategory(cat: any) {
  const t = cat.translations?.[0];
  return {
    id:               cat.id,
    name:             t?.name             ?? "",
    description:      t?.description      ?? "",
    metaTitle:        t?.metaTitle        ?? "",
    metaDescription:  t?.metaDescription  ?? "",
    metaKeywords:     t?.metaKeywords     ?? "",
    robots:           t?.robots           ?? "index,follow",
    icon:             cat.icon,
    slug:             cat.slug,
    sortOrder:        cat.sortOrder,
    status:           cat.status,
    answerCount:      cat._count?.contentLinks   ?? 0,
    subcategoryCount: cat._count?.children       ?? 0,
    subcategories:    (cat.children ?? []).map((c: any) => {
      const ct = c.translations?.[0];
      return {
        id:          c.id,
        name:        ct?.name ?? "",
        answerCount: c._count?.contentLinks ?? 0,
        slug:        c.slug,
        parentId:    cat.id,
      };
    }),
  };
}

async function uniqueSlug(base: string): Promise<string> {
  const existing = await prisma.category.count({ where: { slug: { startsWith: base } } });
  return existing === 0 ? base : `${base}-${existing + 1}`;
}
