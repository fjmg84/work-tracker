import { useState } from "react";
import { Project, ProjectInput } from "../types";
import { Pencil, Plus, FolderGit2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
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

export default function Projects() {
  const projects = useAppStore((s) => s.projects);
  const accounts = useAppStore((s) => s.accounts);
  const loadProjects = useAppStore((s) => s.loadProjects);
  const [editing, setEditing] = useState<ProjectInput | null>(null);
  const [name, setName] = useState<string>("");
  const [repo, setRepo] = useState<string>("");
  const [accountId, setAccountId] = useState<string>("");

  const reset = () => {
    setEditing(null);
    setName("");
    setRepo("");
    setAccountId("");
  };

  const startNew = () => {
    reset();
    setEditing({ id: undefined, name: "", repo: "", account_id: 0 });
  };

  const startEdit = (project: Project) => {
    setEditing(project);
    setName(project.name);
    setRepo(project.repo);
    setAccountId(String(project.account_id));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !repo.trim() || !accountId) return;

    if (editing && editing.id) {
      await api.db.updateProject({
        id: editing.id,
        name,
        repo,
        account_id: Number(accountId),
      });
    } else {
      await api.db.createProject({
        name,
        repo,
        account_id: Number(accountId),
      });
    }
    reset();
    await loadProjects();
  };

  const remove = async (id: number) => {
    await api.db.deleteProject(id);
    await loadProjects();
    toast.success("Proyecto eliminado");
  };

  const isEdit = !!editing?.id;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Proyectos</CardTitle>
        <CardDescription>Repositorios de GitHub a los que imputas horas.</CardDescription>
        <CardAction>
          <Button onClick={startNew} disabled={!accounts.length}>
            <Plus />
            Agregar proyecto
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent>
        {projects.length === 0 ? (
          <Empty className="border border-dashed">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FolderGit2 />
              </EmptyMedia>
              <EmptyTitle>No hay proyectos registrados</EmptyTitle>
              <EmptyDescription>
                {accounts.length
                  ? "Agrega un proyecto para empezar a registrar horas."
                  : "Primero debes agregar al menos una cuenta de GitHub."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="divide-y">
            {projects.map((p) => (
              <li
                key={p.id}
                className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-3 transition-colors hover:bg-muted/50"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    <span className="font-mono">{p.repo}</span> · {p.account_label} (@
                    {p.account_username})
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => startEdit(p)}
                    aria-label="Editar proyecto"
                  >
                    <Pencil />
                    <span className="hidden sm:inline">Editar</span>
                  </Button>
                  <ConfirmDeleteButton
                    label="Eliminar proyecto"
                    title={`¿Eliminar «${p.name}»?`}
                    description="Se borrarán también todas sus sesiones. Esta acción no se puede deshacer."
                    onConfirm={() => remove(p.id)}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>

      <Dialog open={!!editing} onOpenChange={(open) => !open && reset()}>
        <DialogContent>
          <form onSubmit={save} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{isEdit ? "Editar proyecto" : "Nuevo proyecto"}</DialogTitle>
              <DialogDescription>
                Asocia un repositorio a una de tus cuentas de GitHub.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor="project-name">Nombre del proyecto</Label>
              <Input
                id="project-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="project-repo">Repositorio (organización/repo)</Label>
              <Input
                id="project-repo"
                className="font-mono"
                value={repo}
                onChange={(e) => setRepo(e.target.value)}
                required
                placeholder="octocat/Hello-World"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="project-account">Cuenta de GitHub</Label>
              <Select value={accountId} onValueChange={setAccountId} required>
                <SelectTrigger id="project-account" className="w-full">
                  <SelectValue placeholder="Selecciona cuenta" />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={String(a.id)}>
                      {a.label}
                      <span className="text-muted-foreground">@{a.username}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={reset}>
                Cancelar
              </Button>
              <Button type="submit" disabled={!name.trim() || !repo.trim() || !accountId}>
                Guardar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
