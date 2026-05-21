import type { FastifyInstance } from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import cookie from "@fastify/cookie";
import { config, corsOrigins } from "../lib/config";

export async function registerPlugins(fastify: FastifyInstance) {
  // ── CORS ──────────────────────────────────────────────────────────────────
  await fastify.register(cors, {
    origin: corsOrigins,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  });

  // ── Cookies (for refresh-token httpOnly cookie) ───────────────────────────
  await fastify.register(cookie, {
    secret: "islamqa-cookie-secret", // set proper secret in prod
    parseOptions: { httpOnly: true, sameSite: "strict" },
  });

  // ── Multipart (file uploads) ──────────────────────────────────────────────
  await fastify.register(multipart, {
    limits: {
      fileSize: 50 * 1024 * 1024, // 50 MB
      files: 2,
    },
  });

  // ── Rate limiting ─────────────────────────────────────────────────────────
  await fastify.register(rateLimit, {
    max: config.RATE_LIMIT_MAX,
    timeWindow: config.RATE_LIMIT_WINDOW_MS,
    errorResponseBuilder: () => ({
      message: "Too many requests — please slow down",
    }),
  });

  // ── Swagger ───────────────────────────────────────────────────────────────
  await fastify.register(swagger, {
    openapi: {
      info: {
        title: "IslamQA API",
        description: "REST API for islamqa-clone and islamqa-admin",
        version: "1.0.0",
      },
      components: {
        securitySchemes: {
          JwtAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "JWT",
          },
        },
      },
    },
  });

  await fastify.register(swaggerUi, {
    routePrefix: "/docs",
    uiConfig: { docExpansion: "list", deepLinking: true },
  });
}
