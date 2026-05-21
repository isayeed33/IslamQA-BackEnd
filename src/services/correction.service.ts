import { prisma } from "../lib/prisma";

type CorrectionInput = {
  contentType: string;
  contentId: number;
  name?: string;
  email?: string;
  description: string;
  suggestion: string;
};

export async function listCorrections(status?: string) {
  const where: any = {};
  if (status && status !== "all") where.status = status;
  return prisma.correction.findMany({
    where,
    orderBy: { createdAt: "desc" },
  });
}

export async function createCorrection(input: CorrectionInput) {
  return prisma.correction.create({
    data: {
      contentType: input.contentType,
      contentId:   input.contentId,
      name:        input.name        ?? "",
      email:       input.email       ?? "",
      description: input.description,
      suggestion:  input.suggestion,
    },
  });
}

export async function updateCorrectionStatus(
  id: number,
  status: "pending" | "reviewed" | "resolved",
) {
  return prisma.correction.update({ where: { id }, data: { status } });
}

export async function deleteCorrection(id: number) {
  await prisma.correction.delete({ where: { id } });
}
