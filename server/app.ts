import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyInstance } from "fastify";
import fs from "fs";
import path from "path";
import { BadRequestError, type Router } from "./routes/router";

// Solo se atiende a peticiones dirigidas a localhost: junto con la escucha en
// 127.0.0.1 evita ataques de DNS rebinding desde webs visitadas.
const ALLOWED_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function hostname(hostHeader: string | undefined): string {
  if (!hostHeader) return "";
  return hostHeader.startsWith("[")
    ? hostHeader.slice(0, hostHeader.indexOf("]") + 1)
    : hostHeader.split(":")[0];
}

export interface AppOptions {
  router: Router;
  // Carpeta del frontend compilado (vite build). Si no existe, solo se sirve la API.
  staticDir?: string;
  logger?: boolean;
}

export function buildApp({
  router,
  staticDir,
  logger = false,
}: AppOptions): FastifyInstance {
  const app = Fastify({ logger, bodyLimit: 1024 * 1024 });

  app.addHook("onRequest", async (request, reply) => {
    if (!ALLOWED_HOSTS.has(hostname(request.headers.host))) {
      return reply.code(403).send({ error: "Host no permitido." });
    }
  });

  app.post<{ Params: { group: string; method: string }; Body: unknown }>(
    "/api/:group/:method",
    async (request, reply) => {
      // Exigir JSON obliga al navegador a hacer preflight CORS en peticiones
      // de otros orígenes (que no se autorizan): bloquea CSRF.
      if (!request.headers["content-type"]?.startsWith("application/json")) {
        return reply
          .code(415)
          .send({ error: "Content-Type debe ser application/json." });
      }
      const handler = router.get(
        `${request.params.group}/${request.params.method}`,
      );
      if (!handler) {
        return reply.code(404).send({ error: "Ruta no encontrada." });
      }
      const body = request.body as { payload?: unknown } | null;
      try {
        const result = await handler(body?.payload);
        return { data: result ?? null };
      } catch (error) {
        const message = (error as Error).message || "Error interno.";
        if (error instanceof BadRequestError) {
          return reply.code(400).send({ error: message });
        }
        request.log.error(error);
        return reply.code(500).send({ error: message });
      }
    },
  );

  if (staticDir && fs.existsSync(path.join(staticDir, "index.html"))) {
    app.register(fastifyStatic, { root: staticDir });
  }

  return app;
}
