
import type { GitHubService } from "../services/github";
import { generatePrDescription, getAiStatus, testAiConnection } from "../ai";
import type { Router } from "./router";
import { ROUTES } from "../shared/contract";
import {
  assertId,
  assertLanguage,
  assertRepo,
  assertString,
  assertTimestamp,
  optionalString,
} from "./validate";

export function registerAiHandlers(
  router: Router,
  github: GitHubService,
): void {
  router.handle(ROUTES.ai.generatePrDescription, async (payload) => {
    const { accountId, repo, since, until, notes, language } = payload ?? {};
    assertId(accountId, "accountId");
    assertRepo(repo, "repo");
    assertTimestamp(since, "since");
    assertTimestamp(until, "until");
    optionalString(notes, "notes");
    assertLanguage(language, "language");

    const { commits, diffs } = await github.getCommitDiffs({
      accountId,
      repo,
      since,
      until,
    });
    if (commits.length === 0) {
      throw new Error("No se encontraron commits en el período seleccionado.");
    }
    const description = await generatePrDescription({
      commits,
      diffs,
      notes: notes ?? "",
      language,
    });
    return { description };
  });

  router.handle(ROUTES.ai.generatePrDescriptionFromPr, async (payload) => {
    const { accountId, repo, prNumber, notes, language } = payload ?? {};
    assertId(accountId, "accountId");
    assertRepo(repo, "repo");
    assertId(prNumber, "prNumber");
    optionalString(notes, "notes");
    assertLanguage(language, "language");

    const { commits, diffs } = await github.getPrCommitsAndDiffs(
      accountId,
      repo,
      prNumber,
    );
    if (commits.length === 0) {
      throw new Error("No se encontraron commits en el PR seleccionado.");
    }
    const description = await generatePrDescription({
      commits,
      diffs,
      notes: notes ?? "",
      language,
    });
    return { description };
  });

  router.handle(ROUTES.ai.generatePrDescriptionFromBranch, async (payload) => {
    const { accountId, repo, branch, notes, language } = payload ?? {};
    assertId(accountId, "accountId");
    assertRepo(repo, "repo");
    assertString(branch, "branch");
    optionalString(notes, "notes");
    assertLanguage(language, "language");

    const { commits, diffs } = await github.getBranchChanges(
      accountId,
      repo,
      branch,
    );
    if (commits.length === 0) {
      throw new Error("No se encontraron commits en la rama seleccionada.");
    }
    const description = await generatePrDescription({
      commits,
      diffs,
      notes: notes ?? "",
      language,
    });
    return { description, branch };
  });

  router.handle(ROUTES.ai.getStatus, () => getAiStatus());

  router.handle(ROUTES.ai.testConnection, () => testAiConnection());
}
