import { memo, useEffect, useState } from "react";
import { Clock } from "lucide-react";
import type { Session } from "../types";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function formatElapsed(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

interface TimerDisplayProps {
  session: Session | null;
}

// Componente memoizado: el tick de 1s solo re-renderiza este subárbol,
// no el formulario completo del Timer.
const TimerDisplay = memo(function TimerDisplay({
  session,
}: TimerDisplayProps) {
  const isPaused = session !== null && session.paused_at !== null;
  const [elapsed, setElapsed] = useState<number>(0);

  useEffect(() => {
    if (!session) {
      setElapsed(0);
      return;
    }
    if (isPaused) {
      setElapsed(
        session.paused_at! - session.start_time - session.total_paused_ms,
      );
      return;
    }
    const tick = () =>
      setElapsed(Date.now() - session.start_time - session.total_paused_ms);
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [session, isPaused]);

  const running = session !== null && !isPaused;

  return (
    <div className="my-4 flex flex-col items-center gap-3 rounded-xl bg-muted/50 py-6">
      <div
        className="flex items-center gap-3 text-5xl font-bold tabular-nums tracking-tight sm:text-6xl"
        aria-live="off"
      >
        <Clock className="size-8 text-primary" />
        {formatElapsed(elapsed)}
      </div>
      {session && (
        <Badge variant={isPaused ? "warning" : "success"}>
          <span
            className={cn(
              "size-1.5 rounded-full bg-current",
              running && "animate-pulse",
            )}
          />
          {isPaused ? "Pausado" : "En curso"}
        </Badge>
      )}
    </div>
  );
});

export default TimerDisplay;
