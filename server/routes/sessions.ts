
import type { Db } from "../db/client";
import { sessionQueries } from "../db/queries";
import { ROUTES } from "../shared/contract";
import {
  assertId,
  assertIdArray,
  assertTimestamp,
  optionalString,
  optionalId,
} from "./validate";
import type { Router } from "./router";

// Una sesión abierta más de 24 h se considera olvidada y se ofrece cerrarla.
const STALE_THRESHOLD_MS = 24 * 60 * 60 * 1000;

export function registerSessionHandlers(router: Router, db: Db): void {
  router.handle(ROUTES.db.listSessions, (filters) => {
    const { projectId, from, to, accountId } = filters ?? {};
    if (projectId !== undefined) assertId(projectId, "projectId");
    if (from !== undefined) assertTimestamp(from, "from");
    if (to !== undefined) assertTimestamp(to, "to");
    if (accountId !== undefined) assertId(accountId, "accountId");
    return sessionQueries.listFiltered(db, { projectId, from, to, accountId });
  });

  router.handle(ROUTES.db.createSession, (payload) => {
    const { project_id, start_time, notes, session_type, account_id } = payload ?? {};
    if (project_id !== undefined) assertId(project_id, "project_id");
    assertTimestamp(start_time, "start_time");
    optionalString(notes, "notes");
    optionalString(session_type, "session_type");
    optionalId(account_id, "account_id");
    return sessionQueries.create(db, { project_id, start_time, notes, session_type, account_id });
  });

  router.handle(ROUTES.db.stopSession, (payload) => {
    const { id, end_time } = payload ?? {};
    assertId(id, "id");
    assertTimestamp(end_time, "end_time");
    return sessionQueries.stop(db, { id, end_time });
  });

  router.handle(ROUTES.db.deleteSession, async (id) => {
    assertId(id, "id");
    await sessionQueries.delete(db, id);
    return true;
  });

  router.handle(ROUTES.db.getActiveSession, () => sessionQueries.getActive(db));

  router.handle(ROUTES.db.pauseSession, (payload) => {
    const { id } = payload ?? {};
    assertId(id, "id");
    return sessionQueries.pause(db, { id, paused_at: Date.now() });
  });

  router.handle(ROUTES.db.resumeSession, async (payload) => {
    const { id } = payload ?? {};
    assertId(id, "id");
    const session = await sessionQueries.getById(db, id);
    if (session?.paused_at) {
      const pausedDuration = Date.now() - session.paused_at;
      return sessionQueries.resume(db, { id, pausedDuration });
    }
    return session;
  });

  router.handle(ROUTES.db.getStaleSessions, () =>
    sessionQueries.getStaleSessions(db, {
      threshold: Date.now() - STALE_THRESHOLD_MS,
    }),
  );

  router.handle(ROUTES.db.closeStaleSessions, async (payload) => {
    const { ids } = payload ?? {};
    assertIdArray(ids, "ids");
    await sessionQueries.closeStale(db, { ids, end_time: Date.now() });
    return true;
  });
}
