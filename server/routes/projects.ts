
import type { Db } from "../db/client";
import { projectQueries } from "../db/queries";
import { ROUTES } from "../shared/contract";
import type { Router } from "./router";
import { assertId, assertString, assertRepo } from "./validate";

export function registerProjectHandlers(router: Router, db: Db): void {
  router.handle(ROUTES.db.listProjects, () => projectQueries.listAll(db));

  router.handle(ROUTES.db.createProject, async (payload) => {
    const { name, repo, account_id } = payload ?? {};
    assertString(name, "name");
    assertRepo(repo, "repo");
    assertId(account_id, "account_id");
    const { id } = await projectQueries.create(db, { name, repo, account_id });
    return { id, name, repo, account_id };
  });

  router.handle(ROUTES.db.updateProject, async (payload) => {
    const { id, name, repo, account_id } = payload ?? {};
    assertId(id, "id");
    assertString(name, "name");
    assertRepo(repo, "repo");
    assertId(account_id, "account_id");
    await projectQueries.update(db, { id, name, repo, account_id });
    return { id, name, repo, account_id };
  });

  router.handle(ROUTES.db.deleteProject, async (id) => {
    assertId(id, "id");
    await projectQueries.delete(db, id);
    return true;
  });
}
