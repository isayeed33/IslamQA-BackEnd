import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../../lib/prisma";

/** Keys for page visibility — each is stored as "true" or "false" in site_settings */
const PAGE_KEYS = [
  "page_faq_visible",
  "page_privacy_visible",
  "page_terms_visible",
  "page_about_visible",
  "page_contact_visible",
  "page_donate_visible",
  "section_newsletter_visible",
  "section_app_download_visible",
] as const;

type PageKey = typeof PAGE_KEYS[number];

async function getSetting(key: string): Promise<string | null> {
  const row = await prisma.siteSetting.findUnique({ where: { key } });
  return row?.value ?? null;
}

async function setSetting(key: string, value: string) {
  await prisma.siteSetting.upsert({
    where: { key },
    create: { key, value },
    update: { value },
  });
}

export async function settingsRoutes(fastify: FastifyInstance) {
  // GET /api/settings/pages — returns visibility map
  fastify.get("/settings/pages", async () => {
    const rows = await prisma.siteSetting.findMany({
      where: { key: { in: PAGE_KEYS as unknown as string[] } },
    });
    const map: Record<string, boolean> = {};
    for (const k of PAGE_KEYS) {
      const row = rows.find((r) => r.key === k);
      // default visible = true unless explicitly set to "false"
      map[k] = row ? row.value !== "false" : true;
    }
    return map;
  });

  // PATCH /api/settings/pages — set multiple page visibility flags
  fastify.patch(
    "/settings/pages",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const schema = z.record(z.boolean()).refine(
        (obj) => Object.keys(obj).every((k) => PAGE_KEYS.includes(k as PageKey)),
        { message: "Unknown page key" },
      );
      const body = schema.parse(req.body);
      await Promise.all(
        Object.entries(body).map(([k, v]) => setSetting(k, v ? "true" : "false")),
      );
      return { ok: true };
    },
  );
}
