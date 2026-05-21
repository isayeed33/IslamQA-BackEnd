import { prisma } from "../lib/prisma";

type FaqInput = {
  question?: string;
  answer?: string;
  question_ru?: string;
  answer_ru?: string;
  sortOrder?: number;
  status?: "draft" | "published" | "archived";
};

export async function listFaqs(lang = "en", status?: string) {
  const where: any = {};
  if (status && status !== "all") where.status = status;

  const items = await prisma.faq.findMany({
    where,
    orderBy: { sortOrder: "asc" },
    include: { translations: { where: { languageCode: lang } } },
  });

  return items.map((f) => formatFaq(f, lang));
}

export async function getFaq(id: number, lang = "en") {
  const faq = await prisma.faq.findUnique({
    where: { id },
    include: { translations: true },
  });
  if (!faq) return null;

  const enT = faq.translations.find((t) => t.languageCode === "en");
  const ruT = faq.translations.find((t) => t.languageCode === "ru");

  return {
    id: faq.id,
    sortOrder: faq.sortOrder,
    status: faq.status,
    question:    enT?.question ?? "",
    answer:      enT?.answer   ?? "",
    question_ru: ruT?.question ?? "",
    answer_ru:   ruT?.answer   ?? "",
  };
}

export async function createFaq(input: Required<FaqInput>) {
  const faq = await prisma.faq.create({
    data: {
      sortOrder: input.sortOrder ?? 0,
      status:    input.status ?? "published",
      translations: {
        create: [
          { languageCode: "en", question: input.question ?? "", answer: input.answer ?? "" },
          { languageCode: "ru", question: input.question_ru ?? "", answer: input.answer_ru ?? "" },
        ],
      },
    },
    include: { translations: true },
  });

  return {
    id: faq.id,
    sortOrder: faq.sortOrder,
    status: faq.status,
    question:    input.question ?? "",
    answer:      input.answer ?? "",
    question_ru: input.question_ru ?? "",
    answer_ru:   input.answer_ru ?? "",
  };
}

export async function updateFaq(id: number, input: FaqInput) {
  const updates: any[] = [];

  if (input.question !== undefined || input.answer !== undefined) {
    updates.push(
      prisma.faqTranslation.upsert({
        where: { faqId_languageCode: { faqId: id, languageCode: "en" } },
        create: { faqId: id, languageCode: "en", question: input.question ?? "", answer: input.answer ?? "" },
        update: {
          ...(input.question !== undefined ? { question: input.question } : {}),
          ...(input.answer   !== undefined ? { answer:   input.answer   } : {}),
        },
      }),
    );
  }

  if (input.question_ru !== undefined || input.answer_ru !== undefined) {
    updates.push(
      prisma.faqTranslation.upsert({
        where: { faqId_languageCode: { faqId: id, languageCode: "ru" } },
        create: { faqId: id, languageCode: "ru", question: input.question_ru ?? "", answer: input.answer_ru ?? "" },
        update: {
          ...(input.question_ru !== undefined ? { question: input.question_ru } : {}),
          ...(input.answer_ru   !== undefined ? { answer:   input.answer_ru   } : {}),
        },
      }),
    );
  }

  const faqUpdate = prisma.faq.update({
    where: { id },
    data: {
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      ...(input.status    !== undefined ? { status: input.status as any } : {}),
    },
  });

  await prisma.$transaction([faqUpdate, ...updates]);

  return getFaq(id, "en");
}

export async function deleteFaq(id: number) {
  await prisma.faq.delete({ where: { id } });
}

function formatFaq(faq: any, lang: string) {
  const t = faq.translations?.[0];
  return {
    id:        faq.id,
    sortOrder: faq.sortOrder,
    status:    faq.status,
    question:  t?.question ?? "",
    answer:    t?.answer   ?? "",
  };
}
