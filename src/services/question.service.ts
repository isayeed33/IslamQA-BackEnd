import { prisma } from "../lib/prisma";
import { makeSlug } from "../lib/slugify";
import type { CreateQuestionInput, UpdateQuestionInput, ListQuestionsQuery } from "../schemas/question.schema";
import { paginatedResponse } from "../schemas/common";

// ── List ──────────────────────────────────────────────────────────────────────

export async function listQuestions(q: ListQuestionsQuery) {
  const { page, limit, lang, status, category, isNew, isEssential, search, order } = q;
  const skip = (page - 1) * limit;

  const where: Record<string, unknown> = {
    type: "question_answer",
    ...(status && status !== "all" ? { status } : status === "all" ? {} : { status: "published" }),
    translations: {
      some: {
        languageCode: lang,
        ...(isNew      !== undefined ? { isNew }      : {}),
        ...(isEssential !== undefined ? { isEssential } : {}),
        ...(search ? { title: { contains: search, mode: "insensitive" } } : {}),
      },
    },
    ...(category ? { categories: { some: { categoryId: category } } } : {}),
  };

  const [items, total] = await prisma.$transaction([
    prisma.content.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: order },
      include: {
        translations: { where: { languageCode: lang } },
        categories: { include: { category: { include: { translations: { where: { languageCode: lang } } } } } },
      },
    }),
    prisma.content.count({ where }),
  ]);

  return paginatedResponse(items.map((c) => formatQuestion(c, lang)), total, page, limit);
}

// ── Get one ───────────────────────────────────────────────────────────────────

export async function getQuestion(id: number, lang: string) {
  const content = await prisma.content.findFirst({
    where: { id, type: "question_answer" },
    include: {
      translations: { where: { languageCode: lang } },
      categories: { include: { category: { include: { translations: { where: { languageCode: lang } } } } } },
    },
  });

  if (!content) return null;

  // Increment view counter (fire and forget)
  prisma.content.update({ where: { id }, data: { views: { increment: 1 } } }).catch(() => {});

  return formatQuestion(content, lang);
}

// ── Create ────────────────────────────────────────────────────────────────────

export async function createQuestion(input: CreateQuestionInput, userId: number) {
  const slug = makeSlug(input.title);

  const content = await prisma.content.create({
    data: {
      type:   "question_answer",
      slug:   await uniqueSlug(slug),
      status: input.status,
      translations: {
        create: {
          languageCode: input.language,
          title:        input.title,
          questionText: input.questionText,
          body:         input.answerText,
          summaryText:  input.summaryText ?? "",
          excerpt:      input.excerpt ?? "",
          scholarName:  input.scholarName ?? "",
          isNew:        input.isNew,
          isEssential:  input.isEssential,
          isTranscript: input.isTranscript ?? false,
          videoUrl:        input.videoUrl ?? "",
          metaTitle:       input.metaTitle ?? "",
          metaDescription: input.metaDescription ?? "",
          metaKeywords:    input.metaKeywords ?? "",
          robots:          input.robots ?? "index,follow",
        },
      },
      categories: {
        create: { categoryId: input.categoryId },
      },
    },
    include: {
      translations: { where: { languageCode: input.language } },
      categories: { include: { category: { include: { translations: { where: { languageCode: input.language } } } } } },
    },
  });

  await logActivity(userId, "question", "created", content.id, input.title);
  return formatQuestion(content, input.language);
}

// ── Update ────────────────────────────────────────────────────────────────────

export async function updateQuestion(id: number, input: UpdateQuestionInput, userId: number) {
  const lang = input.language ?? "en";

  const content = await prisma.content.update({
    where: { id },
    data: {
      ...(input.status ? { status: input.status } : {}),
      translations: {
        upsert: {
          where: { contentId_languageCode: { contentId: id, languageCode: lang } },
          create: {
            languageCode:    lang,
            title:           input.title ?? "",
            questionText:    input.questionText ?? "",
            body:            input.answerText ?? "",
            summaryText:     input.summaryText ?? "",
            excerpt:         input.excerpt ?? "",
            scholarName:     input.scholarName ?? "",
            isNew:           input.isNew ?? false,
            isEssential:     input.isEssential ?? false,
            isTranscript:    input.isTranscript ?? false,
            videoUrl:        input.videoUrl ?? "",
            metaTitle:       input.metaTitle ?? "",
            metaDescription: input.metaDescription ?? "",
            metaKeywords:    input.metaKeywords ?? "",
            robots:          input.robots ?? "index,follow",
          },
          update: {
            ...(input.title           ? { title: input.title }               : {}),
            ...(input.questionText    ? { questionText: input.questionText } : {}),
            ...(input.answerText      ? { body: input.answerText }           : {}),
            ...(input.summaryText     ? { summaryText: input.summaryText }   : {}),
            ...(input.excerpt         ? { excerpt: input.excerpt }           : {}),
            ...(input.scholarName     ? { scholarName: input.scholarName }   : {}),
            ...(input.isNew           !== undefined ? { isNew: input.isNew }           : {}),
            ...(input.isEssential     !== undefined ? { isEssential: input.isEssential } : {}),
            ...(input.isTranscript    !== undefined ? { isTranscript: input.isTranscript } : {}),
            ...(input.videoUrl        !== undefined ? { videoUrl: input.videoUrl }     : {}),
            ...(input.metaTitle       !== undefined ? { metaTitle: input.metaTitle }   : {}),
            ...(input.metaDescription !== undefined ? { metaDescription: input.metaDescription } : {}),
            ...(input.metaKeywords    !== undefined ? { metaKeywords: input.metaKeywords } : {}),
            ...(input.robots          !== undefined ? { robots: input.robots }         : {}),
          },
        },
      },
    },
    include: {
      translations: { where: { languageCode: lang } },
      categories: { include: { category: { include: { translations: { where: { languageCode: lang } } } } } },
    },
  });

  await logActivity(userId, "question", "updated", id, input.title ?? "Question");
  return formatQuestion(content, lang);
}

// ── Delete ────────────────────────────────────────────────────────────────────

export async function deleteQuestion(id: number) {
  await prisma.content.delete({ where: { id, type: "question_answer" } });
}

// ── Formatter ─────────────────────────────────────────────────────────────────

function formatQuestion(content: any, lang: string) {
  const t = content.translations?.[0];
  const cat = content.categories?.[0]?.category;
  const catName = cat?.translations?.[0]?.name ?? "";

  return {
    id:                content.id,
    title:             t?.title             ?? "",
    excerpt:           t?.excerpt           ?? "",
    questionText:      t?.questionText      ?? "",
    answerText:        t?.body              ?? "",
    summaryText:       t?.summaryText       ?? "",
    scholarName:       t?.scholarName       ?? "",
    date:              content.createdAt?.toISOString().slice(0, 10) ?? "",
    views:             content.views,
    category:          catName,
    categoryId:        cat?.id              ?? 0,
    slug:              content.slug,
    categoryBreadcrumb:[catName].filter(Boolean),
    status:            content.status,
    language:          lang,
    isNew:             t?.isNew             ?? false,
    isEssential:       t?.isEssential       ?? false,
    isTranscript:      t?.isTranscript      ?? false,
    videoUrl:          t?.videoUrl          ?? "",
    metaTitle:         t?.metaTitle         ?? "",
    metaDescription:   t?.metaDescription   ?? "",
    metaKeywords:      t?.metaKeywords      ?? "",
    robots:            t?.robots            ?? "index,follow",
    createdAt:         content.createdAt,
    updatedAt:         content.updatedAt,
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

async function uniqueSlug(base: string): Promise<string> {
  const existing = await prisma.content.count({ where: { slug: { startsWith: base } } });
  return existing === 0 ? base : `${base}-${existing + 1}`;
}

async function logActivity(userId: number, type: any, action: any, resourceId: number, title: string) {
  await prisma.activityLog.create({
    data: { userId, activityType: type, action, resourceId, title },
  }).catch(() => {});
}
