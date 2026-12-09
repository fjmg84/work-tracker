// Servidor local de Work Tracker: API en /api y, si existe, el frontend
// compilado (dist/). Escucha solo en 127.0.0.1.
import path from "path";
import { buildApp } from "./app";
import { connectDb } from "./db/connection";
import { createRouter } from "./routes";

const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT ?? 5171);

async function main(): Promise<void> {
  try {
    process.loadEnvFile();
  } catch {
    // Sin .env: se usan las variables del entorno.
  }

  const db = await connectDb();
  const app = buildApp({
    router: createRouter(db),
    // Los scripts de pnpm se ejecutan desde la raíz del proyecto.
    staticDir: path.resolve(process.cwd(), "dist"),
    logger: true,
  });

  const shutdown = async () => {
    await app.close();
    await db.$disconnect();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await app.listen({ host: HOST, port: PORT });
}

main().catch((error) => {
  console.error(`\n✗ ${(error as Error).message}`);
  process.exit(1);
});
