import { FormEvent, useState } from "react";
import { Account, githubTokenEnvVar } from "../types";
import {
  Pencil,
  Plus,
  Key,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import ConfirmDeleteButton from "./ConfirmDeleteButton";
import { toast } from "sonner";
import { useAppStore } from "../store/appStore";
import { api } from "../lib/api";

export default function Accounts() {
  const accounts = useAppStore((s) => s.accounts);
  const loadAccounts = useAppStore((s) => s.loadAccounts);
  const loadProjects = useAppStore((s) => s.loadProjects);
  const [editing, setEditing] = useState<Account | null>(null);
  const [label, setLabel] = useState<string>("");
  const [username, setUsername] = useState<string>("");
  const [checkingId, setCheckingId] = useState<number | null>(null);

  const reset = () => {
    setEditing(null);
    setLabel("");
    setUsername("");
  };

  const startEdit = (account: Account) => {
    setEditing(account);
    setLabel(account.label);
    setUsername(account.username);
  };

  const checkToken = async (account: Account) => {
    setCheckingId(account.id);
    try {
      const result = await api.github.checkToken({ accountId: account.id });
      if (result.valid) {
        toast.success(`Token válido para @${result.username}`);
      } else {
        toast.error(`Token inválido: ${result.error}`);
      }
    } finally {
      setCheckingId(null);
    }
  };

  const startNew = () => {
    reset();
    setEditing({ id: 0, label: "", username: "" });
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !username.trim()) return;

    if (editing && editing.id) {
      await api.db.updateAccount({ id: editing.id, label, username });
      toast.success("Cuenta actualizada");
    } else {
      await api.db.createAccount({ label, username });
      toast.success(
        `Cuenta creada. Añade ${githubTokenEnvVar(username.trim())} al .env y reinicia el servidor.`,
      );
    }
    reset();
    await loadAccounts();
    await loadProjects();
  };

  const remove = async (id: number) => {
    await api.db.deleteAccount(id);
    await loadAccounts();
    await loadProjects();
    toast.success("Cuenta eliminada");
  };

  const isEdit = !!editing?.id;
  const code = "rounded bg-muted px-1 py-0.5 font-mono text-xs";

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cuentas de GitHub</CardTitle>
        <CardDescription>Cuentas desde las que se lee la actividad (PRs y commits).</CardDescription>
        <CardAction>
          <Button onClick={startNew}>
            <Plus />
            Agregar cuenta
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent>
        {accounts.length === 0 ? (
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Key />
              </EmptyMedia>
              <EmptyTitle>No hay cuentas registradas</EmptyTitle>
              <EmptyDescription>
                Agrega tu cuenta de GitHub para poder crear proyectos.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="divide-y">
            {accounts.map((a) => (
              <li
                key={a.id}
                className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-3 transition-colors hover:bg-muted/50"
              >
                <div className="min-w-0 space-y-1">
                  <p className="font-medium">
                    {a.label}{" "}
                    <span className="font-normal text-muted-foreground">@{a.username}</span>
                  </p>
                  <Badge variant={a.has_token ? "success" : "warning"}>
                    {a.has_token ? <ShieldCheck /> : <ShieldAlert />}
                    <span className="font-mono">{a.token_env}</span>
                    {a.has_token ? "configurado" : "no está en el .env"}
                  </Badge>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => checkToken(a)}
                    disabled={!a.has_token || checkingId === a.id}
                    aria-label="Verificar token"
                  >
                    {checkingId === a.id ? <Loader2 className="animate-spin" /> : <ShieldCheck />}
                    <span className="hidden sm:inline">Verificar</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => startEdit(a)}
                    aria-label="Editar cuenta"
                  >
                    <Pencil />
                    <span className="hidden sm:inline">Editar</span>
                  </Button>
                  <ConfirmDeleteButton
                    label="Eliminar cuenta"
                    title={`¿Eliminar la cuenta «${a.label}»?`}
                    description="Se perderán también los proyectos asociados y sus sesiones. Esta acción no se puede deshacer."
                    onConfirm={() => remove(a.id)}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <CardFooter>
        <Alert>
          <Info />
          <AlertDescription>
            <p>
              Los tokens se configuran en el <code className={code}>.env</code> (una variable{" "}
              <code className={code}>GITHUB_TOKEN_&lt;USUARIO&gt;</code> por cuenta) y se aplican
              al reiniciar el servidor. Crea un token en GitHub → Settings → Developer settings →
              Personal access tokens → Tokens (classic). Necesita permisos de lectura de
              repositorios (<code className={code}>repo</code> o{" "}
              <code className={code}>public_repo</code> según corresponda).
            </p>
          </AlertDescription>
        </Alert>
      </CardFooter>

      <Dialog open={!!editing} onOpenChange={(open) => !open && reset()}>
        <DialogContent>
          <form onSubmit={save} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{isEdit ? "Editar cuenta" : "Nueva cuenta"}</DialogTitle>
              <DialogDescription>
                El token no se guarda aquí: se lee del .env del servidor.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor="account-label">Etiqueta (ej. Trabajo, Personal)</Label>
              <Input
                id="account-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="account-username">Usuario de GitHub</Label>
              <Input
                id="account-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
            {username.trim() && (
              <p className="text-sm text-muted-foreground">
                El token se lee de{" "}
                <code className={code}>{githubTokenEnvVar(username.trim())}</code> en el{" "}
                <code className={code}>.env</code> del servidor.
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={reset}>
                Cancelar
              </Button>
              <Button type="submit" disabled={!label.trim() || !username.trim()}>
                Guardar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
