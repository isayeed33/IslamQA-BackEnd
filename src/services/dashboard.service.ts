import { prisma } from "../lib/prisma";

export async function getDashboardStats() {
  const [
    totalQuestions,
    totalArticles,
    totalBooks,
    totalKnowledgeFiles,
    totalCategories,
    totalViews,
    newThisMonth,
    essentialAnswers,
  ] = await prisma.$transaction([
    prisma.content.count({ where: { type: "question_answer", status: "published" } }),
    prisma.content.count({ where: { type: "article", status: "published" } }),
    prisma.content.count({ where: { type: "book", status: "published" } }),
    prisma.knowledgeFile.count({ where: { status: "published" } }),
    prisma.category.count({ where: { status: "published" } }),
    prisma.content.aggregate({ _sum: { views: true } }),
    prisma.content.count({
      where: {
        type: "question_answer",
        createdAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
      },
    }),
    prisma.content.count({ where: { type: "question_answer", translations: { some: { isEssential: true } } } }),
  ]);

  return {
    totalQuestions,
    totalAnswers:       totalQuestions, // Q&A are unified
    newAnswersThisMonth: newThisMonth,
    essentialAnswers,
    totalArticles,
    totalBooks,
    totalKnowledgeFiles,
    totalCategories,
    totalViews: totalViews._sum.views ?? 0,
    recentActivity: await getRecentActivity(),
  };
}

export async function getRecentActivity(limit = 10) {
  const logs = await prisma.activityLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    include: { user: { select: { fullname: true } } },
  });

  return logs.map((l) => ({
    id:        l.id,
    type:      l.activityType,
    title:     l.title,
    action:    l.action,
    timestamp: l.createdAt,
    user:      l.user.fullname,
  }));
}
