import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import type { Db } from "./client";
import { accountQueries, projectQueries, sessionQueries } from "./queries";
import { createTestDb, resetDb } from "../test/testDb";

let db: Db;

beforeAll(() => {
  db = createTestDb();
});

afterAll(async () => {
  await db.$disconnect();
});

// Cuenta 1 con proyectos 1..n (los ids se reinician con TRUNCATE).
async function seed(projectNames: string[] = ["Proj"]): Promise<void> {
  await resetDb(db);
  await accountQueries.create(db, { label: "Test", username: "tester" });
  for (const name of projectNames) {
    await projectQueries.create(db, {
      name,
      repo: `t/${name.toLowerCase()}`,
      account_id: 1,
    });
  }
}

describe("schema", () => {
  async function indexNames(table: string): Promise<string[]> {
    const rows = await db.$queryRawUnsafe<{ INDEX_NAME: string }[]>(
      "SELECT DISTINCT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?",
      table,
    );
    return rows.map((r) => r.INDEX_NAME);
  }

  it("creates the sessions indexes", async () => {
    const indexes = await indexNames("sessions");
    expect(indexes).toContain("idx_sessions_start_time");
    expect(indexes).toContain("idx_sessions_project_start");
    expect(indexes).toContain("idx_sessions_end_time");
  });

  it("applies the Prisma migrations", async () => {
    const rows = await db.$queryRawUnsafe<{ migration_name: string }[]>(
      "SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL",
    );
    expect(rows.some((r) => r.migration_name.endsWith("_init"))).toBe(true);
  });

  it("cascades project deletion to its sessions", async () => {
    await seed();
    await sessionQueries.create(db, { project_id: 1, start_time: 1000 });
    await projectQueries.delete(db, 1);
    expect(await sessionQueries.listFiltered(db, {})).toEqual([]);
  });

  it("sets session.account_id to NULL when the account is deleted", async () => {
    await seed([]);
    const s = await sessionQueries.create(db, {
      start_time: 1000,
      session_type: "meet",
      account_id: 1,
    });
    await accountQueries.delete(db, 1);
    expect((await sessionQueries.getById(db, s.id))?.account_id).toBeNull();
  });
});

describe("accounts and projects", () => {
  beforeEach(() => seed(["Zeta", "Alpha"]));

  it("listAll projects joins account label/username and orders by name", async () => {
    const projects = await projectQueries.listAll(db);
    expect(projects.map((p) => p.name)).toEqual(["Alpha", "Zeta"]);
    expect(projects[0]).toMatchObject({
      account_id: 1,
      account_label: "Test",
      account_username: "tester",
    });
  });

  it("getById returns the account or null", async () => {
    expect(await accountQueries.getById(db, 1)).toMatchObject({
      username: "tester",
    });
    expect(await accountQueries.getById(db, 999)).toBeNull();
  });
});

describe("session pause/resume queries", () => {
  beforeEach(() => seed());

  it("pause() sets paused_at on the session", async () => {
    const now = Date.now();
    const session = await sessionQueries.create(db, {
      project_id: 1,
      start_time: now,
    });

    const paused = await sessionQueries.pause(db, {
      id: session.id,
      paused_at: now + 5000,
    });

    expect(paused.paused_at).toBe(now + 5000);
    expect(paused.total_paused_ms).toBe(0);
  });

  it("resume() clears paused_at and accumulates total_paused_ms without changing start_time", async () => {
    const now = Date.now();
    const session = await sessionQueries.create(db, {
      project_id: 1,
      start_time: now,
    });

    await sessionQueries.pause(db, { id: session.id, paused_at: now + 5000 });
    const resumed = await sessionQueries.resume(db, {
      id: session.id,
      pausedDuration: 5000,
    });

    expect(resumed.paused_at).toBeNull();
    expect(resumed.total_paused_ms).toBe(5000);
    expect(resumed.start_time).toBe(now);
  });

  it("resume() accumulates across multiple pause/resume cycles", async () => {
    const now = Date.now();
    const session = await sessionQueries.create(db, {
      project_id: 1,
      start_time: now,
    });

    await sessionQueries.pause(db, { id: session.id, paused_at: now + 1000 });
    await sessionQueries.resume(db, { id: session.id, pausedDuration: 3000 });
    await sessionQueries.pause(db, { id: session.id, paused_at: now + 5000 });
    const resumed = await sessionQueries.resume(db, {
      id: session.id,
      pausedDuration: 7000,
    });

    expect(resumed.total_paused_ms).toBe(10000);
    expect(resumed.start_time).toBe(now);
  });

  it("markIdlePaused() pauses an active session for suspend auto-pause", async () => {
    const now = Date.now();
    const session = await sessionQueries.create(db, {
      project_id: 1,
      start_time: now,
    });

    expect(await sessionQueries.getActiveUnpaused(db)).toBeTruthy();

    await sessionQueries.markIdlePaused(db, {
      id: session.id,
      paused_at: now + 1000,
    });

    const updated = await sessionQueries.getActive(db);
    expect(updated?.paused_at).toBe(now + 1000);
    expect(updated?.start_time).toBe(now);
    expect(await sessionQueries.getActiveUnpaused(db)).toBeUndefined();
  });

  it("getActiveUnpaused() returns only unpaused active sessions", async () => {
    const now = Date.now();
    const session = await sessionQueries.create(db, {
      project_id: 1,
      start_time: now,
    });

    expect(await sessionQueries.getActiveUnpaused(db)).toBeTruthy();

    await sessionQueries.pause(db, { id: session.id, paused_at: now + 1000 });
    expect(await sessionQueries.getActiveUnpaused(db)).toBeUndefined();

    await sessionQueries.resume(db, { id: session.id, pausedDuration: 2000 });
    expect(await sessionQueries.getActiveUnpaused(db)).toBeTruthy();
  });

  it("closeAllActive() stops all active sessions", async () => {
    const now = Date.now();
    const session = await sessionQueries.create(db, {
      project_id: 1,
      start_time: now,
    });

    await sessionQueries.closeAllActive(db, { end_time: now + 5000 });

    expect(await sessionQueries.getActive(db)).toBeNull();
    const all = await sessionQueries.listFiltered(db, {});
    expect(all.length).toBe(1);
    expect(all[0].id).toBe(session.id);
    expect(all[0].end_time).toBe(now + 5000);
  });
});

describe("session object completeness", () => {
  beforeEach(() => seed());

  it("create returns the full session with defaults", async () => {
    const now = Date.now();
    const session = await sessionQueries.create(db, {
      project_id: 1,
      start_time: now,
    });

    expect(session).toEqual({
      id: 1,
      project_id: 1,
      start_time: now,
      end_time: null,
      notes: "",
      paused_at: null,
      total_paused_ms: 0,
      session_type: "work",
      account_id: null,
    });
  });

  it("returns timestamps as numbers, not bigint", async () => {
    const now = Date.now();
    const created = await sessionQueries.create(db, {
      project_id: 1,
      start_time: now,
    });
    await sessionQueries.pause(db, { id: created.id, paused_at: now + 1 });
    await sessionQueries.stop(db, { id: created.id, end_time: now + 2 });

    const session = await sessionQueries.getById(db, created.id);
    for (const key of [
      "start_time",
      "end_time",
      "paused_at",
      "total_paused_ms",
    ] as const) {
      expect(typeof session?.[key]).toBe("number");
    }
  });

  it("getActive returns paused_at and total_paused_ms for new sessions", async () => {
    await sessionQueries.create(db, { project_id: 1, start_time: Date.now() });
    const session = await sessionQueries.getActive(db);

    expect(session).toBeDefined();
    expect(session?.paused_at).toBeNull();
    expect(session?.total_paused_ms).toBe(0);
  });
});

describe("stale sessions", () => {
  beforeEach(() => seed());

  it("getStaleSessions returns only open sessions older than the threshold", async () => {
    const now = Date.now();
    await sessionQueries.create(db, {
      project_id: 1,
      start_time: now - 48 * 3600_000,
    });
    await sessionQueries.create(db, {
      project_id: 1,
      start_time: now - 3600_000,
    });

    const stale = await sessionQueries.getStaleSessions(db, {
      threshold: now - 24 * 3600_000,
    });
    expect(stale.length).toBe(1);
    expect(stale[0].start_time).toBe(now - 48 * 3600_000);
  });

  it("getStaleSessions ignores already closed sessions", async () => {
    const now = Date.now();
    const session = await sessionQueries.create(db, {
      project_id: 1,
      start_time: now - 48 * 3600_000,
    });
    await sessionQueries.stop(db, {
      id: session.id,
      end_time: now - 47 * 3600_000,
    });

    const stale = await sessionQueries.getStaleSessions(db, {
      threshold: now - 24 * 3600_000,
    });
    expect(stale.length).toBe(0);
  });

  it("closeStale closes only the given ids", async () => {
    const now = Date.now();
    const a = await sessionQueries.create(db, {
      project_id: 1,
      start_time: now - 50 * 3600_000,
    });
    const b = await sessionQueries.create(db, {
      project_id: 1,
      start_time: now - 49 * 3600_000,
    });

    await sessionQueries.closeStale(db, { ids: [a.id], end_time: now });

    expect((await sessionQueries.getById(db, a.id))?.end_time).toBe(now);
    expect((await sessionQueries.getById(db, b.id))?.end_time).toBeNull();
  });
});

describe("listFiltered", () => {
  beforeEach(() => seed(["P1", "P2"]));

  it("filters by projectId", async () => {
    await sessionQueries.create(db, { project_id: 1, start_time: 1000 });
    await sessionQueries.create(db, { project_id: 2, start_time: 2000 });

    const result = await sessionQueries.listFiltered(db, { projectId: 2 });
    expect(result.length).toBe(1);
    expect(result[0].project_id).toBe(2);
  });

  it("filters by from/to range and includes still-open sessions", async () => {
    const s1 = await sessionQueries.create(db, {
      project_id: 1,
      start_time: 1000,
    });
    await sessionQueries.stop(db, { id: s1.id, end_time: 2000 });
    await sessionQueries.create(db, { project_id: 1, start_time: 5000 });
    await sessionQueries.create(db, { project_id: 1, start_time: 9000 }); // abierta

    // Las sesiones abiertas (end_time NULL) siempre pasan el filtro "to" para
    // que la sesión en curso aparezca en el reporte del mes.
    const result = await sessionQueries.listFiltered(db, {
      from: 1500,
      to: 6000,
    });
    expect(result.map((s) => s.start_time)).toEqual([9000, 5000]);
  });

  it("filters by accountId via session.account_id or the project's account", async () => {
    await accountQueries.create(db, { label: "Other", username: "other" });
    await projectQueries.create(db, {
      name: "P3",
      repo: "o/p3",
      account_id: 2,
    });
    await sessionQueries.create(db, { project_id: 1, start_time: 1000 }); // cuenta 1 vía proyecto
    await sessionQueries.create(db, { start_time: 2000, account_id: 1 }); // meet cuenta 1
    await sessionQueries.create(db, { project_id: 3, start_time: 3000 }); // cuenta 2 vía proyecto
    await sessionQueries.create(db, { start_time: 4000, account_id: 2 }); // meet cuenta 2

    const result = await sessionQueries.listFiltered(db, { accountId: 1 });
    expect(result.map((s) => s.start_time)).toEqual([2000, 1000]);
  });

  it("orders by start_time descending", async () => {
    await sessionQueries.create(db, { project_id: 1, start_time: 1000 });
    await sessionQueries.create(db, { project_id: 1, start_time: 3000 });
    await sessionQueries.create(db, { project_id: 1, start_time: 2000 });

    const result = await sessionQueries.listFiltered(db, {});
    expect(result.map((s) => s.start_time)).toEqual([3000, 2000, 1000]);
  });
});
