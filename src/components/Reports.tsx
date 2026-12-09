import { Download, RefreshCw, Clock, Briefcase, Building2 } from "lucide-react";
import Summary from "./Summary";
import WeekView from "./WeekView";
import DateRangePicker from "./reports/DateRangePicker";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface FilterOption {
  id: number;
  label: string;
  hint?: string;
}

/** Lista de checkboxes con opción "Todos" (= sin filtro). */
function FilterList({
  name,
  allLabel,
  options,
  selected,
  onChange,
}: {
  name: string;
  allLabel: string;
  options: FilterOption[];
  selected: number[];
  onChange: (updater: (prev: number[]) => number[]) => void;
}) {
  const rowClass =
    "flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-muted/60";
  const list = (
      <div className="space-y-0.5">
        <Label className={rowClass} htmlFor={`${name}-all`}>
          <Checkbox
            id={`${name}-all`}
            checked={selected.length === 0}
            onCheckedChange={() => onChange(() => [])}
          />
          <span className="font-medium">{allLabel}</span>
        </Label>
        {options.map((o) => (
          <Label key={o.id} className={rowClass} htmlFor={`${name}-${o.id}`}>
            <Checkbox
              id={`${name}-${o.id}`}
              checked={selected.includes(o.id)}
              onCheckedChange={() =>
                onChange((prev) =>
                  prev.includes(o.id) ? prev.filter((id) => id !== o.id) : [...prev, o.id],
                )
              }
            />
            <span className="truncate font-normal">{o.label}</span>
            {o.hint && (
              <span className="ml-auto text-xs font-normal text-muted-foreground">{o.hint}</span>
            )}
          </Label>
        ))}
      </div>
  );
  // Con pocas opciones no hace falta scroll (evita un hueco vacío fijo).
  return options.length > 5 ? <ScrollArea className="h-48 pr-3">{list}</ScrollArea> : list;
}
import { useReportData } from "../hooks/useReportData";

export default function Reports() {
  const {
    selectedProjects,
    setSelectedProjects,
    selectedAccounts,
    setSelectedAccounts,
    filterTab,
    setFilterTab,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    summary,
    activeProjects,
    activeAccounts,
    sessionsByWeekAggregated,
    loadingActivity,
    hasSessions,
    projects,
    exportCsv,
    forceRefresh,
  } = useReportData();

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <CardTitle>Reportes</CardTitle>
            <CardDescription>Horas registradas y actividad de GitHub por rango.</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <DateRangePicker
              from={dateFrom}
              to={dateTo}
              onApply={(from, to) => {
                setDateFrom(from);
                setDateTo(to);
              }}
            />
            <Separator orientation="vertical" className="h-6" />
            <Button onClick={exportCsv} disabled={!hasSessions && projects.length === 0}>
              <Download />
              CSV
            </Button>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={forceRefresh}
                  disabled={projects.length === 0 || loadingActivity}
                  aria-label="Actualizar actividad de GitHub"
                >
                  <RefreshCw className={loadingActivity ? "animate-spin" : undefined} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Actualizar actividad de GitHub</TooltipContent>
            </Tooltip>
          </div>
        </CardHeader>

        <CardContent>
          <Tabs
            value={filterTab}
            onValueChange={(v) => setFilterTab(v as "work" | "meet")}
          >
            <TabsList className="w-full">
              <TabsTrigger value="work" className="data-[state=active]:bg-card">
                <Briefcase />
                Proyectos
                {selectedProjects.length > 0 && (
                  <Badge className="h-5 min-w-5 px-1.5 tabular-nums">
                    {selectedProjects.length}
                  </Badge>
                )}
              </TabsTrigger>
              {activeAccounts.length > 0 && (
                <TabsTrigger value="meet" className="data-[state=active]:bg-card">
                  <Building2 />
                  Empresas
                  {selectedAccounts.length > 0 && (
                    <Badge className="h-5 min-w-5 bg-meet px-1.5 text-meet-foreground tabular-nums">
                      {selectedAccounts.length}
                    </Badge>
                  )}
                </TabsTrigger>
              )}
            </TabsList>
            <TabsContent value="work" className="pt-2">
              <FilterList
                name="project"
                allLabel="Todos los proyectos"
                options={activeProjects.map((p) => ({
                  id: p.id,
                  label: p.name,
                  hint: p.account_label,
                }))}
                selected={selectedProjects}
                onChange={setSelectedProjects}
              />
            </TabsContent>
            {activeAccounts.length > 0 && (
              <TabsContent value="meet" className="pt-2">
                <FilterList
                  name="account"
                  allLabel="Todas las empresas"
                  options={activeAccounts.map((a) => ({ id: a.id, label: a.label }))}
                  selected={selectedAccounts}
                  onChange={setSelectedAccounts}
                />
              </TabsContent>
            )}
          </Tabs>
        </CardContent>
      </Card>

      {loadingActivity && (
        <p className="flex items-center gap-2 px-1 text-sm text-muted-foreground" aria-live="polite">
          <RefreshCw className="size-4 animate-spin" />
          Cargando actividad de GitHub...
        </p>
      )}

      <Summary summary={summary} />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="size-4" />
            Sesiones del periodo
          </CardTitle>
        </CardHeader>
        <CardContent>
          <WeekView data={sessionsByWeekAggregated} hasSessions={hasSessions} />
        </CardContent>
      </Card>
    </div>
  );
}
