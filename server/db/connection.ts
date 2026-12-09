import { createPrisma, type Db } from "./client";

export type { Db } from "./client";

// Crea el cliente y comprueba que MySQL responde. Lanza un error legible si
// falta la configuración o el servidor no está disponible.
export async function connectDb(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "Falta DATABASE_URL. Copia .env.example a .env y arranca MySQL con `pnpm db:up`.",
    );
  }
  const db = createPrisma(url);
  try {
    await db.$queryRaw`SELECT 1`;
  } catch (error) {
    await db.$disconnect().catch(() => {});
    throw new Error(
      `No se puede conectar a MySQL (${new URL(url).host}). ¿Está el contenedor arriba? (\`pnpm db:up\`)\n\n${(error as Error).message}`,
    );
  }
  return db;
}
