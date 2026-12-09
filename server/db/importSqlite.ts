// Importación única de los datos de la antigua BD SQLite a MySQL.
// Lo usa scripts/import-sqlite.ts; la app no lo importa en runtime.
import type SqliteDatabase from "better-sqlite3";
import type { Db } from "./client";

const TABLES = ["accounts", "projects", "sessions"] as const;
type Table = (typeof TABLES)[number];

interface SqliteSession {
  id: number;
  project_id: number | null;
  start_time: number;
  end_time: number | null;
  notes: string | null;
  paused_at: number | null;
  total_paused_ms: number | null;
  session_type: string | null;
  account_id: number | null;
}

export interface Checksums {
  accounts: number;
  projects: number;
  sessions: number;
  sumStart: bigint;
  sumEnd: bigint;
  sumPaused: bigint;
}

export interface ImportResult {
  source: Checksums;
  target: Checksums;
  ok: boolean;
}

// Último esquema de SQLite (migración 6 de la versión anterior).
const REQUIRED_SQLITE_VERSION = 6;

function sqliteChecksums(sqlite: SqliteDatabase.Database): Checksums {
  const count = (t: Table) =>
    (sqlite.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n;
  const sums = sqlite
    .prepare(
      `SELECT COALESCE(SUM(start_time),0) AS s, COALESCE(SUM(end_time),0) AS e,
              COALESCE(SUM(total_paused_ms),0) AS p FROM sessions`,
    )
    .safeIntegers(true)
    .get() as { s: bigint; e: bigint; p: bigint };
  return {
    accounts: count("accounts"),
    projects: count("projects"),
    sessions: count("sessions"),
    sumStart: BigInt(sums.s),
    sumEnd: BigInt(sums.e),
    sumPaused: BigInt(sums.p),
  };
}

async function mysqlChecksums(db: Db): Promise<Checksums> {
  const [accounts, projects, sessions, sums] = await Promise.all([
    db.accounts.count(),
    db.projects.count(),
    db.sessions.count(),
    db.sessions.aggregate({
      _sum: { start_time: true, end_time: true, total_paused_ms: true },
    }),
  ]);
  return {
    accounts,
    projects,
    sessions,
    sumStart: sums._sum.start_time ?? 0n,
    sumEnd: sums._sum.end_time ?? 0n,
    sumPaused: sums._sum.total_paused_ms ?? 0n,
  };
}

function sameChecksums(a: Checksums, b: Checksums): boolean {
  return (Object.keys(a) as (keyof Checksums)[]).every((k) => a[k] === b[k]);
}

export async function importFromSqlite(
  sqlite: SqliteDatabase.Database,
  db: Db,
  { force = false }: { force?: boolean } = {},
): Promise<ImportResult> {
  const version = sqlite.pragma("user_version", { simple: true }) as number;
  if (version < REQUIRED_SQLITE_VERSION) {
    throw new Error(
      `La BD SQLite está en la versión de esquema ${version}; se esperaba ${REQUIRED_SQLITE_VERSION}. ` +
        "Abre una vez la versión anterior de la app para que la actualice y vuelve a intentarlo.",
    );
  }

  const existing =
    (await db.accounts.count()) +
    (await db.projects.count()) +
    (await db.sessions.count());
  if (existing > 0 && !force) {
    throw new Error(
      `La BD MySQL ya tiene ${existing} filas. Usa --force para borrarlas e importar de nuevo.`,
    );
  }

  const accounts = sqlite
    .prepare("SELECT id, label, username FROM accounts ORDER BY id")
    .all() as { id: number; label: string; username: string }[];
  const projects = sqlite
    .prepare("SELECT id, name, repo, account_id FROM projects ORDER BY id")
    .all() as { id: number; name: string; repo: string; account_id: number }[];
  const sessions = sqlite
    .prepare(
      `SELECT id, project_id, start_time, end_time, notes, paused_at,
              total_paused_ms, session_type, account_id
       FROM sessions ORDER BY id`,
    )
    .all() as SqliteSession[];

  await db.$transaction(async (tx) => {
    if (force) {
      await tx.sessions.deleteMany();
      await tx.projects.deleteMany();
      await tx.accounts.deleteMany();
    }
    // Se conservan los ids: los tokens cifrados (token_<accountId>.bin) y las
    // referencias entre tablas siguen siendo válidos.
    await tx.accounts.createMany({ data: accounts });
    await tx.projects.createMany({ data: projects });
    await tx.sessions.createMany({
      data: sessions.map((s) => ({
        ...s,
        start_time: BigInt(s.start_time),
        end_time: s.end_time === null ? null : BigInt(s.end_time),
        paused_at: s.paused_at === null ? null : BigInt(s.paused_at),
        total_paused_ms: BigInt(s.total_paused_ms ?? 0),
      })),
    });
  });

  // Los siguientes inserts deben continuar tras el id más alto importado.
  for (const table of TABLES) {
    const rows = await db.$queryRawUnsafe<{ next: bigint | number | null }[]>(
      `SELECT COALESCE(MAX(id), 0) + 1 AS next FROM \`${table}\``,
    );
    await db.$executeRawUnsafe(
      `ALTER TABLE \`${table}\` AUTO_INCREMENT = ${Number(rows[0].next ?? 1)}`,
    );
  }

  const source = sqliteChecksums(sqlite);
  const target = await mysqlChecksums(db);
  // total_paused_ms NULL en SQLite se importa como 0: no cambia la suma.
  return { source, target, ok: sameChecksums(source, target) };
}
