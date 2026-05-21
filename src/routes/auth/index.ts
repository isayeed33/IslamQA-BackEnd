import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  loginSchema,
  registerSchema,
  forgotPasswordSchema,
} from "../../schemas/auth.schema";
import {
  loginUser,
  logoutUser,
  registerUser,
  forgotPassword,
} from "../../services/auth.service";

export async function authRoutes(fastify: FastifyInstance) {
  // POST /api/login/
  fastify.post("/login/", async (req, reply) => {
    const body = loginSchema.parse(req.body);
    try {
      const user = await loginUser(body);
      return reply.send(user);
    } catch (err: any) {
      return reply.status(401).send({ message: err.message });
    }
  });

  // POST /api/logout/
  fastify.post("/logout/", async (req, reply) => {
    // Best-effort revoke; don't error if not authenticated
    const authHeader = req.headers.authorization ?? "";
    const token = authHeader.startsWith("JWT ") ? authHeader.slice(4) : null;
    if (token) {
      try {
        const { verifyAccessToken } = await import("../../lib/jwt");
        const payload = verifyAccessToken(token);
        await logoutUser(payload.sub);
      } catch {}
    }
    reply.clearCookie("refreshToken");
    return reply.send({});
  });

  // POST /api/register/
  fastify.post("/register/", async (req, reply) => {
    const body = registerSchema.parse(req.body);
    try {
      const user = await registerUser(body);
      return reply.status(201).send(user);
    } catch (err: any) {
      return reply.status(400).send({ message: err.message });
    }
  });

  // POST /api/forgot-password/
  fastify.post("/forgot-password/", async (req, reply) => {
    const body = forgotPasswordSchema.parse(req.body);
    await forgotPassword(body.username);
    return reply.send({ message: "If the account exists, a reset link has been sent." });
  });
}
