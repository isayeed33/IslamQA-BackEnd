import type { FastifyRequest, FastifyReply, FastifyInstance } from "fastify";
import { verifyAccessToken } from "../lib/jwt";

declare module "fastify" {
  interface FastifyInstance {
    authenticate: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
  interface FastifyRequest {
    userId: number;
    userRole: string;
  }
}

export function registerAuthDecorators(fastify: FastifyInstance) {
  // Extract user from Authorization header: "JWT <token>"  (admin format)
  fastify.decorate("authenticate", async (req: FastifyRequest, reply: FastifyReply) => {
    const authHeader = req.headers.authorization ?? "";
    const token = authHeader.startsWith("JWT ") ? authHeader.slice(4) : null;

    if (!token) {
      return reply.status(401).send({ message: "Unauthorized" });
    }

    try {
      const payload = verifyAccessToken(token);
      req.userId   = payload.sub;
      req.userRole = payload.role;
    } catch {
      return reply.status(401).send({ message: "Token invalid or expired" });
    }
  });

}
