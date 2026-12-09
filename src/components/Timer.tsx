import { useState, useEffect } from "react";
import { Session } from "../types";
import {
  Play,
  Square,
  Pause,
  RotateCcw,
  Clock,
  AlertTriangle,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { toast } from "sonner";
import PrDescriptionModal from "./PrDescriptionModal";
import TimerDisplay, { formatElapsed } from "./TimerDisplay";
import { useAppStore } from "../store/appStore";
import { api } from "../lib/api";

export default function Timer() {
  const projects = useAppStore((s) => s.projects);
  const accounts = useAppStore((s) => s.accounts);
  const bumpSessionsVersion = useAppStore((s) => s.bumpSessionsVersion);
  const [sessionType, setSessionType] = useState<"work" | "meet">("work");
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");
  const [selectedAccountId, setSelectedAccountId] = useState<string>("");
  const [activeSession, setActiveSession] = useState<Session | null>(null);
  const [notes, setNotes] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [staleSessions, setStaleSessions] = useState<Session[]>([]);
  const [showPrModal, setShowPrModal] = useState<boolean>(false);
  const [stoppedSession, setStoppedSession] = useState<{
    projectId: number;
    startTime: number;
    endTime: number;
    notes: string;
  } | null>(null);

  const isPaused = activeSession !== null && activeSession.paused_at !== null;
  const activeSessionType = activeSession?.session_type ?? "work";

  useEffect(() => {
    async function load() {
      const session = await api.db.getActiveSession();
      if (session) {
        setActiveSession(session);
        if (session.project_id) setSelectedProjectId(String(session.project_id));
        if (session.account_id) setSelectedAccountId(String(session.account_id));
        setNotes(session.notes || "");
      }
      setLoading(false);
    }
    load();

    // Sesiones abiertas hace más de 24 h (p. ej. si se olvidó parar el timer).
    api.db.getStaleSessions().then((sessions) => {
      if (sessions.length > 0) setStaleSessions(sessions);
    });
  }, []);

  const start = async (type: "work" | "meet" = "work") => {
    if (type === "work" && !selectedProjectId) return;
    if (type === "meet" && !selectedAccountId) return;

    const existing = await api.db.getActiveSession();
    if (existing) {
      toast.error("Ya hay una sesión activa. Deténla antes de iniciar otra.");
      return;
    }

    const session = await api.db.createSession({
      project_id: type === "work" ? Number(selectedProjectId) : undefined,
      account_id: type === "meet" ? Number(selectedAccountId) : undefined,
      start_time: Date.now(),
      notes,
      session_type: type,
    });
    setActiveSession(session);
    bumpSessionsVersion();
  };

  const stop = async () => {
    if (!activeSession) return;
    const endTime = isPaused ? activeSession.paused_at! : Date.now();
    const updated = await api.db.stopSession({
      id: activeSession.id,
      end_time: endTime,
    });
    const project = projects.find((p) => p.id === activeSession.project_id);
    if (project) {
      setStoppedSession({
        projectId: activeSession.project_id!,
        startTime: updated.start_time,
        endTime: updated.end_time ?? Date.now(),
        notes: notes,
      });
      setShowPrModal(true);
    }
    setActiveSession(null);
    setNotes("");
    bumpSessionsVersion();
    const activeMs =
      (updated.end_time ?? 0) - updated.start_time - updated.total_paused_ms;
    toast.success(`Sesión guardada: ${formatElapsed(activeMs)}`);
  };

  const pause = async () => {
    if (!activeSession || isPaused) return;
    const updated = await api.db.pauseSession({ id: activeSession.id });
    setActiveSession(updated);
  };

  const resume = async () => {
    if (!activeSession || !isPaused) return;
    const updated = await api.db.resumeSession({ id: activeSession.id });
    setActiveSession(updated);
  };

  const closeStaleSessions = async () => {
    const ids = staleSessions.map((s) => s.id);
    await api.db.closeStaleSessions({ ids });
    setStaleSessions([]);
    bumpSessionsVersion();
    toast.success(`${ids.length} sesiones antiguas cerradas.`);
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-5 w-32" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="mx-auto h-16 w-72" />
        </CardContent>
      </Card>
    );
  }

  if (!projects.length && !accounts.length) {
    return (
      <Card>
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Clock />
            </EmptyMedia>
            <EmptyTitle>Todavía no hay nada que medir</EmptyTitle>
            <EmptyDescription>
              Crea al menos un proyecto o una cuenta de GitHub para empezar.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </Card>
    );
  }

  const canStart =
    (sessionType === "work" && !!selectedProjectId) ||
    (sessionType === "meet" && !!selectedAccountId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cronómetro</CardTitle>
        <CardDescription>
          {activeSession
            ? "Hay una sesión en curso."
            : "Elige el tipo de sesión y empieza a registrar tiempo."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {staleSessions.length > 0 && (
          <Alert variant="warning">
            <AlertTriangle />
            <AlertTitle>Sesiones olvidadas</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>
                Se detectaron {staleSessions.length} sesiones activas de hace
                más de 24 horas.
              </span>
              <Button size="sm" onClick={closeStaleSessions}>
                Cerrar sesiones antiguas
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {!activeSession && (
          <ToggleGroup
            type="single"
            variant="outline"
            className="w-full"
            value={sessionType}
            onValueChange={(v) => v && setSessionType(v as "work" | "meet")}
            aria-label="Tipo de sesión"
          >
            <ToggleGroupItem
              value="work"
              className="flex-1 data-[state=on]:bg-primary/10 data-[state=on]:text-primary"
            >
              <Clock />
              Trabajo
            </ToggleGroupItem>
            <ToggleGroupItem
              value="meet"
              className="flex-1 data-[state=on]:bg-meet/10 data-[state=on]:text-meet"
            >
              <Video />
              Meet
            </ToggleGroupItem>
          </ToggleGroup>
        )}

        {!activeSession && sessionType === "work" && (
          <div className="grid gap-2">
            <Label htmlFor="timer-project">Proyecto</Label>
            <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
              <SelectTrigger id="timer-project" className="w-full">
                <SelectValue placeholder="Selecciona un proyecto" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>
                    {p.name}
                    <span className="text-muted-foreground">{p.account_label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {!activeSession && sessionType === "meet" && (
          <div className="grid gap-2">
            <Label htmlFor="timer-account">Empresa</Label>
            <Select value={selectedAccountId} onValueChange={setSelectedAccountId}>
              <SelectTrigger id="timer-account" className="w-full">
                <SelectValue placeholder="Selecciona una empresa" />
              </SelectTrigger>
              <SelectContent>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={String(a.id)}>
                    {a.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="grid gap-2">
          <Label htmlFor="timer-notes">
            Notas <span className="font-normal text-muted-foreground">(opcional)</span>
          </Label>
          <Input
            id="timer-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              sessionType === "meet" ? "Tema de la reunión..." : "Qué estás haciendo..."
            }
            disabled={!!activeSession}
          />
        </div>

        <TimerDisplay session={activeSession} />

        {activeSession && (
          <div className="flex justify-center">
            <Badge variant={activeSessionType === "meet" ? "meet" : "work"}>
              {activeSessionType === "meet" ? <Video /> : <Clock />}
              {activeSessionType === "meet" ? "Meet" : "Trabajo"}
            </Badge>
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-3">
          {!activeSession && (
            <Button size="lg" className="min-w-32" onClick={() => start(sessionType)} disabled={!canStart}>
              {sessionType === "meet" ? <Video /> : <Play />}
              {sessionType === "meet" ? "Iniciar Meet" : "Iniciar"}
            </Button>
          )}
          {activeSession && !isPaused && (
            <Button size="lg" variant="secondary" className="min-w-32" onClick={pause}>
              <Pause />
              Pausar
            </Button>
          )}
          {activeSession && isPaused && (
            <Button size="lg" className="min-w-32" onClick={resume}>
              <RotateCcw />
              Reanudar
            </Button>
          )}
          <Button
            size="lg"
            variant="destructive"
            className="min-w-32"
            onClick={stop}
            disabled={!activeSession}
          >
            <Square />
            Detener
          </Button>
        </div>

        {activeSession && (
          <p className="text-center text-sm text-muted-foreground">
            Sesión activa desde{" "}
            {new Date(activeSession.start_time).toLocaleString("es-ES")}
            {activeSession.total_paused_ms > 0 && (
              <span>
                {" "}
                · Pausado {formatElapsed(activeSession.total_paused_ms)} en total
              </span>
            )}
          </p>
        )}
      </CardContent>

      {showPrModal && stoppedSession && (
        <PrDescriptionModal
          isOpen={showPrModal}
          onClose={() => {
            setShowPrModal(false);
            setStoppedSession(null);
          }}
          accountId={
            projects.find((p) => p.id === stoppedSession.projectId)
              ?.account_id ?? 0
          }
          repo={
            projects.find((p) => p.id === stoppedSession.projectId)?.repo ?? ""
          }
          notes={stoppedSession.notes}
        />
      )}
    </Card>
  );
}
