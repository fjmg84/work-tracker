import { Fragment } from "react";
import { Clock, Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

type SessionAgg = {
  projectId: number | null;
  projectName: string;
  accountLabel: string;
  minutes: number;
  count: number;
  type: "work" | "meet";
};

type WeekData = Record<string, Record<string, SessionAgg[]>>;

const formatHours = (minutes: number) => `${Math.floor(minutes / 60)}h ${minutes % 60}m`;

export default function WeekView({
  data,
  hasSessions,
}: {
  data: WeekData;
  hasSessions: boolean;
}) {
  if (!hasSessions) {
    return (
      <Empty className="border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Clock />
          </EmptyMedia>
          <EmptyTitle>No hay sesiones en este rango</EmptyTitle>
          <EmptyDescription>
            Selecciona un rango de fechas con actividad para ver el reporte.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="space-y-6">
      {Object.entries(data).map(([weekKey, days], weekIdx) => {
        const dayEntries = Object.entries(days).map(([dayKey, sessionAggs]) => ({
          dayKey,
          sessionAggs,
          dayMinutes: sessionAggs.reduce((acc, a) => acc + a.minutes, 0),
        }));
        const weekMinutes = dayEntries.reduce((acc, d) => acc + d.dayMinutes, 0);

        return (
          <section key={weekKey} className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead colSpan={2}>Semana {weekIdx + 1}</TableHead>
                  <TableHead className="text-right">Sesiones</TableHead>
                  <TableHead className="w-24 text-right">Tiempo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dayEntries.map(({ dayKey, sessionAggs, dayMinutes }) => (
                  <Fragment key={dayKey}>
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={3}
                        className="pt-4 text-xs font-semibold tracking-wide uppercase"
                      >
                        {dayKey}
                      </TableCell>
                      <TableCell className="pt-4 text-right text-xs font-medium text-muted-foreground tabular-nums">
                        {formatHours(dayMinutes)}
                      </TableCell>
                    </TableRow>
                    {sessionAggs.map((agg, idx) => (
                      <TableRow key={`${agg.projectId}-${agg.type}-${idx}`}>
                        <TableCell className="w-24">
                          <Badge variant={agg.type === "meet" ? "meet" : "work"}>
                            {agg.type === "meet" ? <Video /> : <Clock />}
                            {agg.type === "meet" ? "Meet" : "Trabajo"}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-0 truncate">
                          {agg.projectName}
                          {agg.type === "meet" && agg.accountLabel !== "Sin empresa" && (
                            <span className="ml-1 text-xs text-muted-foreground">
                              ({agg.accountLabel})
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">
                          {agg.count} {agg.count === 1 ? "sesión" : "sesiones"}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {formatHours(agg.minutes)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </Fragment>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow className="bg-primary/10 hover:bg-primary/10">
                  <TableCell colSpan={3} className="font-semibold text-primary">
                    Total de la semana
                  </TableCell>
                  <TableCell className="text-right font-bold text-primary tabular-nums">
                    {formatHours(weekMinutes)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </section>
        );
      })}
    </div>
  );
}
