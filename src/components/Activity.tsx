import { useMemo, useState } from "react";
import { GitHubActivity, PullRequest, GitHubActivityError } from "../types";
import MonthYearSelector from "./MonthYearSelector";
import PrDescriptionModal from "./PrDescriptionModal";
import { useAppStore } from "../store/appStore";
import {
  ChevronRight,
  GitPullRequest,
  GitCommit,
  AlertCircle,
  RefreshCw,
  Activity as ActivityIcon,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

const PR_STATE_VARIANT = {
  open: "success",
  merged: "meet",
  closed: "muted",
} as const;
import { api } from "../lib/api";

export default function Activity() {
  const projects = useAppStore((s) => s.projects);
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [month, setMonth] = useState<number>(new Date().getMonth() + 1);
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<GitHubActivity | null>(null);
  const [error, setError] = useState<string>("");
  const [openRepos, setOpenRepos] = useState<Set<string>>(new Set());
  const [showPrModal, setShowPrModal] = useState<boolean>(false);
  const [selectedPr, setSelectedPr] = useState<{
    accountId: number;
    repo: string;
    prNumber: number;
  } | null>(null);

  const toggleRepo = (repo: string) => {
    const newOpenRepos = new Set(openRepos);
    if (newOpenRepos.has(repo)) {
      newOpenRepos.delete(repo);
    } else {
      newOpenRepos.add(repo);
    }
    setOpenRepos(newOpenRepos);
  };

  const openPrDescription = (pr: PullRequest) => {
    const repoSlug = pr.html_url.split("/").slice(3, 5).join("/");
    const project = projects.find((p) => p.repo === repoSlug);
    if (!project) return;

    setSelectedPr({
      accountId: project.account_id,
      repo: project.repo,
      prNumber: pr.number,
    });
    setShowPrModal(true);
  };

  const load = async () => {
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const start = new Date(year, month - 1, 1).getTime();
      const end = new Date(year, month, 0, 23, 59, 59, 999).getTime();

      const results = await Promise.allSettled(
        projects.map(async (project) => {
          // Acción explícita del usuario: ignorar la caché del main
          const { prs } = await api.github.getUserActivity({
            accountId: project.account_id,
            repo: project.repo,
            since: start,
            until: end,
            forceRefresh: true,
          });
          return prs.map((pr) => ({
            ...pr,
            projectName: project.name,
            accountLabel: project.account_label,
          }));
        }),
      );

      const allPrs: (PullRequest | GitHubActivityError)[] = results.flatMap(
        (result, i): (PullRequest | GitHubActivityError)[] => {
          if (result.status === "fulfilled") return result.value;
          console.error(`Error cargando ${projects[i].repo}:`, result.reason);
          return [
            {
              error: true as const,
              projectName: projects[i].name,
              message:
                result.reason instanceof Error
                  ? result.reason.message
                  : String(result.reason),
            },
          ];
        },
      );

      setResult({ prs: allPrs as PullRequest[] });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const prsWithoutError = (result?.prs || []).filter(
    (p): p is PullRequest => !("error" in p),
  );
  const errors = (result?.prs || []).filter(
    (p): p is GitHubActivityError => "error" in p,
  );

  // Group PRs by repository
  const groupedByRepo = useMemo(() => {
    const groups = new Map<string, PullRequest[]>();
    prsWithoutError.forEach((pr) => {
      const repo = `${pr.accountLabel}/${pr.html_url.split("/")[3]}/${pr.html_url.split("/")[4]}`;
      if (!groups.has(repo)) {
        groups.set(repo, []);
      }
      groups.get(repo)!.push(pr);
    });
    return groups;
  }, [result]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Actividad de GitHub</CardTitle>
        <CardDescription>PRs y commits del mes en todos tus proyectos.</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <MonthYearSelector
            year={year}
            month={month}
            onYearChange={setYear}
            onMonthChange={setMonth}
          />
          <Button
            className="flex-1"
            onClick={load}
            disabled={loading || projects.length === 0}
          >
            <RefreshCw className={loading ? "animate-spin" : undefined} />
            {loading ? "Cargando..." : "Consultar GitHub"}
          </Button>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertTitle>No se pudo cargar la actividad</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {errors.length > 0 && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertTitle>Algunos proyectos fallaron</AlertTitle>
            <AlertDescription>
              <ul className="list-inside list-disc">
                {errors.map((e, i) => (
                  <li key={i}>
                    {e.projectName}: {e.message}
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {loading && (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-4 rounded-full" />
                <Skeleton className="h-4 flex-1" />
              </div>
            ))}
          </div>
        )}

        {!result && !loading && (
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ActivityIcon />
              </EmptyMedia>
              <EmptyTitle>Sin consultar</EmptyTitle>
              <EmptyDescription>
                {projects.length
                  ? "Elige un mes y pulsa «Consultar GitHub»."
                  : "Agrega un proyecto para consultar su actividad."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {result && groupedByRepo.size === 0 && (
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <GitPullRequest />
              </EmptyMedia>
              <EmptyTitle>No se encontraron PRs</EmptyTitle>
              <EmptyDescription>No hay pull requests tuyos en este mes.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {result &&
          Array.from(groupedByRepo.entries()).map(([repo, prs]) => (
            <Collapsible
              key={repo}
              open={openRepos.has(repo)}
              onOpenChange={() => toggleRepo(repo)}
              className="rounded-lg border"
            >
              <CollapsibleTrigger className="group flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors hover:bg-muted/50">
                <ChevronRight className="size-4 transition-transform group-data-[state=open]:rotate-90" />
                <span className="flex-1 truncate font-mono">{repo}</span>
                <Badge variant="secondary">{prs.length} PRs</Badge>
              </CollapsibleTrigger>

              <CollapsibleContent className="divide-y border-t">
                {prs.map((pr) => (
                  <div key={pr.id} className="space-y-2 px-3 py-3">
                    <div className="flex items-start gap-2">
                      <GitPullRequest className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div className="min-w-0 flex-1">
                        <a
                          href={pr.html_url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-primary hover:underline"
                        >
                          #{pr.number} {pr.title}
                        </a>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          {new Date(pr.created_at).toLocaleDateString("es-ES")} ·{" "}
                          {pr.projectName}
                          <Badge
                            variant={
                              PR_STATE_VARIANT[pr.state as keyof typeof PR_STATE_VARIANT] ?? "work"
                            }
                          >
                            {pr.state}
                          </Badge>
                        </div>
                      </div>
                      {pr.commits && pr.commits.length > 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openPrDescription(pr)}
                        >
                          <Sparkles />
                          <span className="hidden sm:inline">Generar descripción</span>
                          <span className="sm:hidden">IA</span>
                        </Button>
                      )}
                    </div>

                    {pr.commits && pr.commits.length > 0 && (
                      <div className="ml-6 space-y-1 border-l pl-3">
                        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                          <GitCommit className="size-3.5" />
                          Commits ({pr.commits.length})
                        </p>
                        {pr.commits.map((c) => (
                          <div key={c.sha} className="text-sm">
                            <a
                              href={c.html_url}
                              target="_blank"
                              rel="noreferrer"
                              className="font-mono text-xs text-primary hover:underline"
                            >
                              {c.sha.substring(0, 7)}
                            </a>{" "}
                            {c.message}
                            <span className="ml-2 text-xs text-muted-foreground">
                              {new Date(c.date).toLocaleDateString("es-ES")}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </CollapsibleContent>
            </Collapsible>
          ))}
      </CardContent>

      {showPrModal && selectedPr && (
        <PrDescriptionModal
          isOpen={showPrModal}
          onClose={() => {
            setShowPrModal(false);
            setSelectedPr(null);
          }}
          accountId={selectedPr.accountId}
          repo={selectedPr.repo}
          prNumber={selectedPr.prNumber}
          notes=""
        />
      )}
    </Card>
  );
}
