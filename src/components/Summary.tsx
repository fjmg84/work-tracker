import { SummaryType } from "@/types/reports";
import { Clock, Timer, GitPullRequest, GitCommit, Video } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const formatHours = (minutes: number) => `${Math.floor(minutes / 60)}h ${minutes % 60}m`;

function Stat({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  accent?: "primary" | "meet";
}) {
  return (
    <Card className="relative gap-1 overflow-hidden px-4 py-4">
      <div className="flex items-center justify-between text-muted-foreground">
        <span className="text-xs font-medium tracking-wide uppercase">{label}</span>
        <span
          className={cn(
            "[&_svg]:size-4",
            accent === "primary" && "text-primary",
            accent === "meet" && "text-meet",
          )}
        >
          {icon}
        </span>
      </div>
      <div
        className={cn(
          "text-2xl font-semibold tabular-nums",
          accent === "primary" && "text-primary",
          accent === "meet" && "text-meet",
        )}
      >
        {value}
      </div>
      {accent && (
        <div
          className={cn(
            "absolute inset-x-0 bottom-0 h-1",
            accent === "primary" ? "bg-primary" : "bg-meet",
          )}
        />
      )}
    </Card>
  );
}

export default function Summary({ summary }: { summary: SummaryType | null }) {
  if (!summary) {
    return (
      <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-[88px] rounded-xl" />
        ))}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-3">
      <Stat icon={<Clock />} label="Trabajo" value={formatHours(summary.workMinutes)} accent="primary" />
      <Stat icon={<Video />} label="Meet" value={formatHours(summary.meetMinutes)} accent="meet" />
      <Stat icon={<Timer />} label="Sesiones" value={summary.sessions} />
      <Stat icon={<GitPullRequest />} label="PRs" value={summary.prs} />
      <Stat icon={<GitCommit />} label="Commits" value={summary.commits} />
    </div>
  );
}
