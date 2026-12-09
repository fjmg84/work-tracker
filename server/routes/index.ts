import type { Db } from "../db/client";
import { GitHubService } from "../services/github";
import { registerAccountHandlers } from "./accounts";
import { registerProjectHandlers } from "./projects";
import { registerSessionHandlers } from "./sessions";
import { registerGitHubHandlers } from "./github";
import { registerAiHandlers } from "./ai";
import { Router } from "./router";

export function createRouter(db: Db): Router {
  const router = new Router();
  const github = new GitHubService(db);

  registerAccountHandlers(router, db, (accountId) =>
    github.invalidateAccount(accountId),
  );
  registerProjectHandlers(router, db);
  registerSessionHandlers(router, db);
  registerGitHubHandlers(router, github);
  registerAiHandlers(router, github);

  return router;
}
