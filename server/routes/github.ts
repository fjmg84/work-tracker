
import type { GitHubService } from "../services/github";
import type { Router } from "./router";
import { ROUTES } from "../shared/contract";
import {
  assertId,
  assertRepo,
  assertString,
  assertTimestamp,
  optionalBoolean,
} from "./validate";

export function registerGitHubHandlers(
  router: Router,
  github: GitHubService,
): void {
  router.handle(ROUTES.github.getUserActivity, (payload) => {
    const { accountId, repo, since, until, forceRefresh } = payload ?? {};
    assertId(accountId, "accountId");
    assertRepo(repo, "repo");
    assertTimestamp(since, "since");
    assertTimestamp(until, "until");
    optionalBoolean(forceRefresh, "forceRefresh");
    return github.getUserActivity({
      accountId,
      repo,
      since,
      until,
      forceRefresh,
    });
  });

  router.handle(ROUTES.github.checkToken, (payload) => {
    const { accountId } = payload ?? {};
    assertId(accountId, "accountId");
    return github.checkAccountToken(accountId);
  });

  router.handle(ROUTES.github.getCommitDiffs, (payload) => {
    const { accountId, repo, since, until } = payload ?? {};
    assertId(accountId, "accountId");
    assertRepo(repo, "repo");
    assertTimestamp(since, "since");
    assertTimestamp(until, "until");
    return github.getCommitDiffs({ accountId, repo, since, until });
  });

  router.handle(ROUTES.github.getBranches, (payload) => {
    const { accountId, repo } = payload ?? {};
    assertId(accountId, "accountId");
    assertRepo(repo, "repo");
    return github.getBranches(accountId, repo);
  });

  router.handle(ROUTES.github.getBranchChanges, (payload) => {
    const { accountId, repo, branch } = payload ?? {};
    assertId(accountId, "accountId");
    assertRepo(repo, "repo");
    assertString(branch, "branch");
    return github.getBranchChanges(accountId, repo, branch);
  });
}
