import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { listSitePages, getSitePage, updateSitePage } from "../../services/site-page.service";

const slugParamSchema = z.object({ slug: z.string().min(1) });

const sitePageBodySchema = z.object({
  title:      z.string().optional().default(""),
  content:    z.string().optional().default(""),
  title_ar:   z.string().optional().default(""),
  content_ar: z.string().optional().default(""),
});

export async function sitePageRoutes(fastify: FastifyInstance) {
  // GET /api/site-pages
  fastify.get("/site-pages", async () => {
    return listSitePages();
  });

  // GET /api/site-pages/:slug
  fastify.get<{ Params: { slug: string } }>(
    "/site-pages/:slug",
    async (req, reply) => {
      const { slug } = slugParamSchema.parse(req.params);
      const page = await getSitePage(slug);
      if (!page) return reply.status(404).send({ message: "Not found" });
      return page;
    },
  );

  // PATCH /api/site-pages/:slug
  fastify.patch<{ Params: { slug: string } }>(
    "/site-pages/:slug",
    { preHandler: [fastify.authenticate] },
    async (req, reply) => {
      const { slug } = slugParamSchema.parse(req.params);
      const body = sitePageBodySchema.partial().parse(req.body);
      const page = await updateSitePage(slug, body);
      if (!page) return reply.status(404).send({ message: "Not found" });
      return page;
    },
  );
}
