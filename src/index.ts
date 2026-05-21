import Fastify from "fastify";
import { config } from "./lib/config";
import { registerPlugins } from "./plugins";
import { registerAuthDecorators } from "./middleware/auth";

// ── Routes ────────────────────────────────────────────────────────────────────
import { authRoutes }          from "./routes/auth";
import { questionRoutes }      from "./routes/questions";
import { categoryRoutes }      from "./routes/categories";
import { articleRoutes }       from "./routes/articles";
import { bookRoutes }          from "./routes/books";
import { essentialRoutes }     from "./routes/essential";
import { knowledgeFileRoutes } from "./routes/knowledge-files";
import { searchRoutes }        from "./routes/search";
import { dashboardRoutes }     from "./routes/dashboard";
import { faqRoutes }           from "./routes/faqs";
import { settingsRoutes }      from "./routes/settings";
import { sitePageRoutes }      from "./routes/site-pages";
import { correctionRoutes }    from "./routes/corrections";
import { userQuestionRoutes }  from "./routes/user-questions";

async function bootstrap() {
  const fastify = Fastify({
    logger: {
      level:     config.NODE_ENV === "production" ? "warn" : "info",
      transport: config.NODE_ENV !== "production"
        ? { target: "pino-pretty", options: { colorize: true } }
        : undefined,
    },
  });

  // ── Plugins ────────────────────────────────────────────────────────────────
  await registerPlugins(fastify);

  // ── Auth decorators ────────────────────────────────────────────────────────
  registerAuthDecorators(fastify);

  // ── Global error handler ───────────────────────────────────────────────────
  fastify.setErrorHandler((error, req, reply) => {
    const statusCode = error.statusCode ?? 500;

    if (error.name === "ZodError") {
      return reply.status(422).send({
        message: "Validation error",
        errors:  JSON.parse(error.message),
      });
    }

    fastify.log.error({ err: error, url: req.url }, "Unhandled error");
    return reply.status(statusCode).send({ message: error.message || "Internal Server Error" });
  });

  // ── Routes under /api prefix ───────────────────────────────────────────────
  fastify.register(async (api) => {
    api.register(authRoutes);
    api.register(questionRoutes);
    api.register(categoryRoutes);
    api.register(articleRoutes);
    api.register(bookRoutes);
    api.register(essentialRoutes);
    api.register(knowledgeFileRoutes);
    api.register(searchRoutes);
    api.register(dashboardRoutes);
    api.register(faqRoutes);
    api.register(settingsRoutes);
    api.register(sitePageRoutes);
    api.register(correctionRoutes);
    api.register(userQuestionRoutes);

    // Health check
    api.get("/health", async () => ({
      status: "ok",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    }));
  }, { prefix: "/api" });

  // ── Start ──────────────────────────────────────────────────────────────────
  try {
    await fastify.listen({ port: config.PORT, host: config.HOST });
    console.log(`\n  IslamQA API running at http://${config.HOST}:${config.PORT}`);
    console.log(`  Swagger docs:         http://localhost:${config.PORT}/docs\n`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

bootstrap();
