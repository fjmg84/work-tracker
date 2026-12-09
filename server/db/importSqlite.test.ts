import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import Database from "better-sqlite3";
import type { Db } from "./client";
import { importFromSqlite } from "./importSqlite";
import { sessionQueries } from "./queries";
import { createTestDb, resetDb } from "../test/testDb";

// Esquema final de la BD SQLite antigua (user_version = 6).
function createLegacySqlite(): Database.Database {
  const sqlite = new Database(":memory:");
  sqlite.exec(`
    CREATE TABLE accounts (id INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT NOT NULL, username TEXT NOT NULL UNIQUE);
    CREATE TABLE projects (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, repo TEXT NOT NULL,
      account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE);
    CREATE TABLE sessions (id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
      start_time INTEGER NOT NULL, end_time INTEGER, notes TEXT,
      paused_at INTEGER DEFAULT NULL, total_paused_ms INTEGER DEFAULT 0,
      session_type TEXT DEFAULT 'work',
      account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL);
  `);
  sqlite.pragma("user_version = 6");
  // Ids con huecos para comprobar que se conservan.
  sqlite.prepare("INSERT INTO accounts (id, label, username) VALUES (3, 'Trabajo', 'octocat')").run();
  sqlite.prepare("INSERT INTO projects (id, name, repo, account_id) VALUES (7, 'Widgets', 'acme/widgets', 3)").run();
  const insert = sqlite.prepare(
    "INSERT INTO sessions (id, project_id, start_time, end_time, notes, paused_at, total_paused_ms, session_type, account_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  insert.run(10, 7, 1_782_488_980_619, 1_782_492_580_619, "dev", null, 120_000, "work", null);
  insert.run(12, null, 1_796_411_322_794, 1_796_413_122_794, null, null, null, "meet", 3);
  insert.run(15, 7, 1_796_411_400_000, null, "", 1_796_411_500_000, 0, "work", null);
  return sqlite;
}

let db: Db;

beforeAll(() => {
  db = createTestDb();
});

afterAll(async () => {
  await db.$disconnect();
});

beforeEach(() => resetDb(db));

describe("importFromSqlite", () => {
  it("copies all rows preserving ids and values", async () => {
    const result = await importFromSqlite(createLegacySqlite(), db);

    expect(result.ok).toBe(true);
    expect(result.target).toMatchObject({ accounts: 1, projects: 1, sessions: 3 });
    expect(await db.accounts.findUnique({ where: { id: 3 } })).toMatchObject({
      username: "octocat",
    });
    expect(await sessionQueries.getById(db, 12)).toEqual({
      id: 12,
      project_id: null,
      start_time: 1_796_411_322_794,
      end_time: 1_796_413_122_794,
      notes: null,
      paused_at: null,
      total_paused_ms: 0,
      session_type: "meet",
      account_id: 3,
    });
    expect((await sessionQueries.getActive(db))?.paused_at).toBe(1_796_411_500_000);
  });

  it("continues AUTO_INCREMENT after the highest imported id", async () => {
    await importFromSqlite(createLegacySqlite(), db);
    const created = await sessionQueries.create(db, { project_id: 7, start_time: 1 });
    expect(created.id).toBe(16);
  });

  it("refuses to import into a non-empty database unless forced", async () => {
    await importFromSqlite(createLegacySqlite(), db);
    await expect(importFromSqlite(createLegacySqlite(), db)).rejects.toThrow(/--force/);

    const result = await importFromSqlite(createLegacySqlite(), db, { force: true });
    expect(result.ok).toBe(true);
    expect(result.target.sessions).toBe(3);
  });

  it("rejects outdated SQLite schemas", async () => {
    const sqlite = createLegacySqlite();
    sqlite.pragma("user_version = 3");
    await expect(importFromSqlite(sqlite, db)).rejects.toThrow(/versión de esquema 3/);
  });
});
