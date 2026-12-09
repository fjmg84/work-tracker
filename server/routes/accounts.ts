import type { Db } from "../db/client";
import { accountQueries } from "../db/queries";
import { getGitHubToken } from "../services/tokens";
import { ROUTES, githubTokenEnvVar } from "../shared/contract";
import type { Router } from "./router";
import { assertId, assertString } from "./validate";

// Los tokens de GitHub viven en el .env (GITHUB_TOKEN_<USUARIO>); aquí solo se
// gestionan label y username.
export function registerAccountHandlers(
  router: Router,
  db: Db,
  onAccountChanged: (accountId: number) => void,
): void {
  router.handle(ROUTES.db.listAccounts, async () => {
    const accounts = await accountQueries.listAll(db);
    return accounts.map((account) => ({
      ...account,
      token_env: githubTokenEnvVar(account.username),
      has_token: getGitHubToken(account.username) !== null,
    }));
  });

  router.handle(ROUTES.db.createAccount, async (payload) => {
    const { label, username } = payload ?? {};
    assertString(label, "label");
    assertString(username, "username");
    const { id } = await accountQueries.create(db, { label, username });
    return { id, label, username };
  });

  router.handle(ROUTES.db.updateAccount, async (payload) => {
    const { id, label, username } = payload ?? {};
    assertId(id, "id");
    assertString(label, "label");
    assertString(username, "username");
    await accountQueries.update(db, { id, label, username });
    onAccountChanged(id);
    return { id, label, username };
  });

  router.handle(ROUTES.db.deleteAccount, async (id) => {
    assertId(id, "id");
    await accountQueries.delete(db, id);
    onAccountChanged(id);
    return true;
  });
}
