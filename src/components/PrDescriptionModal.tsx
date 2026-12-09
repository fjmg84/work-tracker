import { useState, useEffect } from "react";
import {
  Language,
  AiStatus,
  BranchInfo,
  BranchChanges,
} from "../types";
import {
  Copy,
  Check,
  Loader2,
  AlertCircle,
  Settings,
  ExternalLink,
  GitBranch,
  FileText,
  Sparkles,
  RefreshCw,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { api } from "../lib/api";

interface PrDescriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  accountId: number;
  repo: string;
  prNumber?: number;
  notes: string;
}

export default function PrDescriptionModal({
  isOpen,
  onClose,
  accountId,
  repo,
  prNumber,
  notes,
}: PrDescriptionModalProps) {
  const [language, setLanguage] = useState<Language>("es");
  const [description, setDescription] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);

  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);
  const [testingConnection, setTestingConnection] = useState<boolean>(false);
  const [connectionStatus, setConnectionStatus] = useState<
    "idle" | "success" | "error"
  >("idle");

  const [branches, setBranches] = useState<BranchInfo[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<string>("");
  const [branchChanges, setBranchChanges] = useState<BranchChanges | null>(
    null,
  );
  const [loadingBranches, setLoadingBranches] = useState<boolean>(false);
  const [loadingChanges, setLoadingChanges] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      api.ai.getStatus().then(setAiStatus);
      setDescription("");
      setError(null);
      setCopied(false);
      setConnectionStatus("idle");
      setBranchChanges(null);
      setSelectedBranch("");

      if (!prNumber) {
        setLoadingBranches(true);
        api.github
          .getBranches({ accountId, repo })
          .then((list) => {
            setBranches(list);
            if (list.length > 0) setSelectedBranch(list[0].name);
          })
          .catch(() => setBranches([]))
          .finally(() => setLoadingBranches(false));
      }
    }
  }, [isOpen]);

  useEffect(() => {
    if (!selectedBranch || prNumber) return;
    setLoadingChanges(true);
    setBranchChanges(null);
    api.github
      .getBranchChanges({ accountId, repo, branch: selectedBranch })
      .then(setBranchChanges)
      .catch(() => setBranchChanges(null))
      .finally(() => setLoadingChanges(false));
  }, [selectedBranch]);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      let result;
      if (prNumber) {
        result = await api.ai.generatePrDescriptionFromPr({
          accountId,
          repo,
          prNumber,
          notes,
          language,
        });
      } else {
        result = await api.ai.generatePrDescriptionFromBranch({
          accountId,
          repo,
          branch: selectedBranch,
          notes,
          language,
        });
      }
      setDescription(result.description);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(description);
    setCopied(true);
    toast.success("Descripción copiada al portapapeles");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleTestConnection = async () => {
    setTestingConnection(true);
    setConnectionStatus("idle");
    const result = await api.ai.testConnection();
    setConnectionStatus(result.success ? "success" : "error");
    setTestingConnection(false);
    if (!result.success) {
      toast.error(result.error || "Error de conexión");
    } else {
      toast.success("Conexión exitosa con OpenRouter");
    }
  };

  const hasApiKey = aiStatus?.configured ?? true;

  const code = "rounded bg-muted px-1 py-0.5 font-mono text-xs";

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[85vh] flex-col gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-5">
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-primary" />
            Generar descripción de PR
          </DialogTitle>
          <DialogDescription>
            <span className="font-mono">{repo}</span>
            {prNumber ? ` · PR #${prNumber}` : " · desde una rama"}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <Collapsible open={showSettings} onOpenChange={setShowSettings}>
            <div className="flex items-center gap-3">
              <Label id="pr-language">Idioma</Label>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                value={language}
                onValueChange={(v) => v && setLanguage(v as Language)}
                aria-labelledby="pr-language"
              >
                <ToggleGroupItem value="es" className="px-3">ES</ToggleGroupItem>
                <ToggleGroupItem value="en" className="px-3">EN</ToggleGroupItem>
              </ToggleGroup>
              <div className="flex-1" />
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm" aria-label="Configuración de IA">
                  <Settings />
                  {!hasApiKey ? (
                    <Badge variant="warning">Configurar</Badge>
                  ) : (
                    <span className="hidden sm:inline">IA</span>
                  )}
                  <ChevronDown
                    className={`transition-transform ${showSettings ? "rotate-180" : ""}`}
                  />
                </Button>
              </CollapsibleTrigger>
            </div>

            <CollapsibleContent>
              <div className="mt-3 space-y-3 rounded-lg border bg-muted/30 p-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-medium">Configuración de OpenRouter</h4>
                  <a
                    href="https://openrouter.ai/keys"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-xs text-primary hover:underline"
                  >
                    Obtener API key
                    <ExternalLink className="size-3" />
                  </a>
                </div>
                <p className="text-sm text-muted-foreground">
                  {aiStatus?.configured ? (
                    <>
                      API key configurada. Modelo: <code className={code}>{aiStatus.model}</code>
                    </>
                  ) : (
                    "No hay API key configurada."
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  Se configura en el <code className={code}>.env</code> del servidor con{" "}
                  <code className={code}>OPENROUTER_API_KEY</code> y, opcionalmente,{" "}
                  <code className={code}>OPENROUTER_MODEL</code> (ver{" "}
                  <a
                    href="https://openrouter.ai/models"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    openrouter.ai/models
                  </a>
                  ). Reinicia el servidor tras cambiarlo.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleTestConnection}
                  disabled={testingConnection || !aiStatus?.configured}
                >
                  {testingConnection ? (
                    <Loader2 className="animate-spin" />
                  ) : connectionStatus === "success" ? (
                    <span className="size-2 rounded-full bg-success" />
                  ) : connectionStatus === "error" ? (
                    <span className="size-2 rounded-full bg-destructive" />
                  ) : null}
                  Probar conexión
                </Button>
              </div>
            </CollapsibleContent>
          </Collapsible>

          {!prNumber && (
            <div className="space-y-3 rounded-lg border p-4">
              <Label htmlFor="pr-branch" className="flex items-center gap-2">
                <GitBranch className="size-4" />
                Rama
              </Label>
              {loadingBranches ? (
                <Skeleton className="h-9 w-full" />
              ) : branches.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No se encontraron ramas en el repositorio.
                </p>
              ) : (
                <Select value={selectedBranch} onValueChange={setSelectedBranch}>
                  <SelectTrigger id="pr-branch" className="w-full font-mono">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {branches.map((b) => (
                      <SelectItem key={b.name} value={b.name} className="font-mono">
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {loadingChanges && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  Cargando cambios...
                </div>
              )}
              {branchChanges && !loadingChanges && (
                <div className="flex flex-wrap gap-2">
                  <Badge variant="secondary">
                    <FileText />
                    {branchChanges.commits.length} commit
                    {branchChanges.commits.length !== 1 ? "s" : ""}
                  </Badge>
                  <Badge variant="secondary">
                    {branchChanges.diffs.length} archivo
                    {branchChanges.diffs.length !== 1 ? "s" : ""} modificado
                    {branchChanges.diffs.length !== 1 ? "s" : ""}
                  </Badge>
                </div>
              )}
            </div>
          )}

          {!description && !loading && (
            <Button
              size="lg"
              className="w-full"
              onClick={handleGenerate}
              disabled={!hasApiKey || (!prNumber && !selectedBranch)}
            >
              <Sparkles />
              Generar descripción
            </Button>
          )}

          {loading && (
            <div className="space-y-2" aria-busy="true">
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin text-primary" />
                Generando descripción con OpenRouter...
              </p>
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {description && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="pr-description">Descripción generada</Label>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleCopy}>
                    {copied ? <Check /> : <Copy />}
                    {copied ? "Copiado" : "Copiar"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={handleGenerate} disabled={loading}>
                    <RefreshCw />
                    Regenerar
                  </Button>
                </div>
              </div>
              <Textarea
                id="pr-description"
                className="min-h-[300px] resize-y font-mono text-sm"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          )}
        </div>

        <DialogFooter className="border-t p-4">
          <DialogClose asChild>
            <Button variant="outline">Cerrar</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
