// Aplica las migraciones pendientes de Prisma sobre la BD de tests antes de la
// suite. Cada test vacía las tablas con resetDb().
import { execFileSync } from "child_process";
import path from "path";
import { getTestDatabaseUrl } from "./testDb";

export default function setup(): void {
  const url = getTestDatabaseUrl();
  const root = path.resolve(__dirname, "../..");
  execFileSync(
    path.join(root, "node_modules/.bin/prisma"),
    ["migrate", "deploy"],
    {
      cwd: root,
      stdio: "pipe",
      env: { ...process.env, DATABASE_URL: url },
    },
  );
}
