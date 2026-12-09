// Helpers de tests de integración contra MySQL (BD work_tracker_test).
// Requiere el contenedor arriba: `pnpm db:up`.
import { createPrisma, type Db } from "../db/client";

export function getTestDatabaseUrl(): string {
  try {
    process.loadEnvFile();
  } catch {
    // Sin .env: se usan las variables del entorno.
  }
  const url = process.env.DATABASE_URL_TEST;
  if (!url) {
    throw new Error("Falta DATABASE_URL_TEST (ver .env.example).");
  }
  const dbName = new URL(url).pathname.replace(/^\//, "");
  if (!dbName.endsWith("_test")) {
    throw new Error(
      `DATABASE_URL_TEST debe apuntar a una BD *_test (recibido "${dbName}").`,
    );
  }
  return url;
}

export function createTestDb(): Db {
  return createPrisma(getTestDatabaseUrl());
}

// Vacía las tablas (hijas primero, por las FK) y reinicia los AUTO_INCREMENT
// para que los ids vuelvan a empezar en 1.
export async function resetDb(db: Db): Promise<void> {
  await db.sessions.deleteMany();
  await db.projects.deleteMany();
  await db.accounts.deleteMany();
  for (const table of ["sessions", "projects", "accounts"]) {
    await db.$executeRawUnsafe(`ALTER TABLE \`${table}\` AUTO_INCREMENT = 1`);
  }
}
