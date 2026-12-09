// Importa los datos de la antigua BD SQLite de Work Tracker a MySQL.
//
//   pnpm db:import-sqlite [ruta/a/work-tracker.db] [--force]
//
// Requisitos: contenedor arriba (`pnpm db:up`) y esquema aplicado
// (`pnpm db:migrate`). La BD SQLite se abre en solo lectura y antes se guarda
// una copia de seguridad junto a ella.
import Database from "better-sqlite3";
import fs from "fs";
import os from "os";
import path from "path";
import { createPrisma } from "../server/db/client";
import { importFromSqlite, type Checksums } from "../server/db/importSqlite";

const DEFAULT_SQLITE_PATH = path.join(
  os.homedir(),
  "Library",
  "Application Support",
  "work-tracker",
  "work-tracker.db",
);

function printTable(source: Checksums, target: Checksums): void {
  const rows = (Object.keys(source) as (keyof Checksums)[]).map((key) => ({
    dato: key,
    sqlite: String(source[key]),
    mysql: String(target[key]),
    ok: source[key] === target[key] ? "✓" : "✗",
  }));
  console.table(rows);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const sqlitePath = path.resolve(
    args.find((a) => !a.startsWith("--")) ?? DEFAULT_SQLITE_PATH,
  );

  try {
    process.loadEnvFile();
  } catch {
    // Sin .env: se usan las variables del entorno.
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL (copia .env.example a .env).");
  if (!fs.existsSync(sqlitePath)) {
    throw new Error(`No existe la BD SQLite: ${sqlitePath}`);
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupPath = `${sqlitePath}.bak-${stamp}`;
  fs.copyFileSync(sqlitePath, backupPath);
  console.log(`Copia de seguridad: ${backupPath}`);

  const sqlite = new Database(sqlitePath, { readonly: true, fileMustExist: true });
  const db = createPrisma(url);
  try {
    console.log(`Importando ${sqlitePath} → ${new URL(url).host}${new URL(url).pathname}`);
    const result = await importFromSqlite(sqlite, db, { force });
    printTable(result.source, result.target);
    if (!result.ok) {
      throw new Error("Los datos importados no coinciden con el origen.");
    }
    console.log("Importación completada correctamente.");
  } finally {
    sqlite.close();
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error(`\n✗ ${(error as Error).message}`);
  process.exit(1);
});
