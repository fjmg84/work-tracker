import type { Db } from "./client";
import type { sessions as SessionRecord } from "../generated/prisma/client";
import type { Prisma } from "../generated/prisma/client";

// ============================================================
// Mapeo
// ============================================================

// Los timestamps se guardan como BIGINT (Prisma → bigint); el contrato IPC y
// el renderer trabajan con number (epoch ms, cabe sin pérdida en un double).
export interface SessionRow {
  id: number;
  project_id: number | null;
  start_time: number;
  end_time: number | null;
  notes: string | null;
  paused_at: number | null;
  total_paused_ms: number;
  session_type: string | null;
  account_id: number | null;
}

const toNumber = (value: bigint | null): number | null =>
  value === null ? null : Number(value);

export function toSession(row: SessionRecord): SessionRow {
  return {
    ...row,
    start_time: Number(row.start_time),
    end_time: toNumber(row.end_time),
    paused_at: toNumber(row.paused_at),
    total_paused_ms: Number(row.total_paused_ms),
  };
}

// ============================================================
// Accounts
// ============================================================

export const accountQueries = {
  listAll: (db: Db) =>
    db.accounts.findMany({
      select: { id: true, label: true, username: true },
      orderBy: { label: "asc" },
    }),

  create: (db: Db, { label, username }: { label: string; username: string }) =>
    db.accounts.create({ data: { label, username } }),

  update: (
    db: Db,
    { id, label, username }: { id: number; label: string; username: string },
  ) => db.accounts.update({ where: { id }, data: { label, username } }),

  delete: (db: Db, id: number) => db.accounts.delete({ where: { id } }),

  getById: (db: Db, id: number) => db.accounts.findUnique({ where: { id } }),
};

// ============================================================
// Projects
// ============================================================

export const projectQueries = {
  listAll: async (db: Db) => {
    const rows = await db.projects.findMany({
      include: { account: { select: { label: true, username: true } } },
      orderBy: { name: "asc" },
    });
    return rows.map(({ account, ...project }) => ({
      ...project,
      account_label: account.label,
      account_username: account.username,
    }));
  },

  create: (
    db: Db,
    { name, repo, account_id }: { name: string; repo: string; account_id: number },
  ) => db.projects.create({ data: { name, repo, account_id } }),

  update: (
    db: Db,
    {
      id,
      name,
      repo,
      account_id,
    }: { id: number; name: string; repo: string; account_id: number },
  ) => db.projects.update({ where: { id }, data: { name, repo, account_id } }),

  delete: (db: Db, id: number) => db.projects.delete({ where: { id } }),
};

// ============================================================
// Sessions
// ============================================================

export const sessionQueries = {
  listFiltered: async (
    db: Db,
    {
      projectId,
      from,
      to,
      accountId,
    }: { projectId?: number; from?: number; to?: number; accountId?: number },
  ): Promise<SessionRow[]> => {
    const and: Prisma.sessionsWhereInput[] = [];

    if (projectId) and.push({ project_id: projectId });
    if (accountId) {
      and.push({
        OR: [
          { account_id: accountId },
          { account_id: null, project: { account_id: accountId } },
        ],
      });
    }
    if (from) and.push({ start_time: { gte: from } });
    if (to) and.push({ OR: [{ end_time: null }, { end_time: { lte: to } }] });

    const rows = await db.sessions.findMany({
      where: { AND: and },
      orderBy: { start_time: "desc" },
    });
    return rows.map(toSession);
  },

  create: async (
    db: Db,
    {
      project_id,
      start_time,
      notes,
      session_type,
      account_id,
    }: {
      project_id?: number;
      start_time: number;
      notes?: string;
      session_type?: string;
      account_id?: number;
    },
  ): Promise<SessionRow> =>
    toSession(
      await db.sessions.create({
        data: {
          project_id: project_id ?? null,
          start_time,
          notes: notes || "",
          session_type: session_type || "work",
          account_id: account_id ?? null,
        },
      }),
    ),

  stop: async (
    db: Db,
    { id, end_time }: { id: number; end_time: number },
  ): Promise<SessionRow> =>
    toSession(await db.sessions.update({ where: { id }, data: { end_time } })),

  delete: (db: Db, id: number) => db.sessions.delete({ where: { id } }),

  getActive: async (db: Db): Promise<SessionRow | null> => {
    const row = await db.sessions.findFirst({ where: { end_time: null } });
    return row ? toSession(row) : null;
  },

  getById: async (db: Db, id: number): Promise<SessionRow | undefined> => {
    const row = await db.sessions.findUnique({ where: { id } });
    return row ? toSession(row) : undefined;
  },

  pause: async (
    db: Db,
    { id, paused_at }: { id: number; paused_at: number },
  ): Promise<SessionRow> =>
    toSession(await db.sessions.update({ where: { id }, data: { paused_at } })),

  resume: async (
    db: Db,
    { id, pausedDuration }: { id: number; pausedDuration: number },
  ): Promise<SessionRow> =>
    toSession(
      await db.sessions.update({
        where: { id },
        data: { paused_at: null, total_paused_ms: { increment: pausedDuration } },
      }),
    ),

  markIdlePaused: async (
    db: Db,
    { id, paused_at }: { id: number; paused_at: number },
  ): Promise<void> => {
    await db.sessions.update({ where: { id }, data: { paused_at } });
  },

  getActiveUnpaused: async (db: Db): Promise<SessionRow | undefined> => {
    const row = await db.sessions.findFirst({
      where: { end_time: null, paused_at: null },
    });
    return row ? toSession(row) : undefined;
  },

  closeAllActive: (db: Db, { end_time }: { end_time: number }) =>
    db.sessions.updateMany({ where: { end_time: null }, data: { end_time } }),

  closeStale: async (
    db: Db,
    { ids, end_time }: { ids: number[]; end_time: number },
  ): Promise<void> => {
    await db.sessions.updateMany({
      where: { id: { in: ids } },
      data: { end_time },
    });
  },

  getStaleSessions: async (
    db: Db,
    { threshold }: { threshold: number },
  ): Promise<SessionRow[]> => {
    const rows = await db.sessions.findMany({
      where: { end_time: null, start_time: { lt: threshold } },
    });
    return rows.map(toSession);
  },
};
