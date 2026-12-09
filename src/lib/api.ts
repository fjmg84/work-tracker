// Cliente de la API local (server/). Implementa el contrato Api con fetch:
// cada método hace POST /api/<ruta> con { payload } y devuelve `data`.
import { ROUTES } from "../types";
import type { Api } from "../types";

async function call<T>(route: string, payload?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/${route}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payload }),
    });
  } catch {
    throw new Error(
      "No se puede contactar con el servidor local. ¿Está corriendo `pnpm dev`?",
    );
  }
  const body = (await response.json().catch(() => null)) as {
    data?: T;
    error?: string;
  } | null;
  if (!response.ok) {
    throw new Error(body?.error ?? `Error ${response.status} en ${route}`);
  }
  return body?.data as T;
}

// Convierte { metodo: "grupo/metodo" } en { metodo: (payload) => call(...) }.
function group<G extends Record<string, string>>(routes: G) {
  return Object.fromEntries(
    Object.entries(routes).map(([name, route]) => [
      name,
      (payload?: unknown) => call(route, payload),
    ]),
  );
}

export const api = {
  db: group(ROUTES.db),
  github: group(ROUTES.github),
  ai: group(ROUTES.ai),
} as unknown as Api;
