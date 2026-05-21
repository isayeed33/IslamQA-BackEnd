import type { FastifyInstance } from "fastify";
import { getDashboardStats, getRecentActivity } from "../../services/dashboard.service";

export async function dashboardRoutes(fastify: FastifyInstance) {
  // GET /api/dashboard/stats  (admin only)
  fastify.get(
    "/dashboard/stats",
    { preHandler: [fastify.authenticate] },
    async () => getDashboardStats()
  );

  // GET /api/dashboard/activity
  fastify.get(
    "/dashboard/activity",
    { preHandler: [fastify.authenticate] },
    async (req) => {
      const limit = Number((req.query as any).limit) || 10;
      return getRecentActivity(limit);
    }
  );
}
