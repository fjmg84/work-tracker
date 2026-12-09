// Registro de handlers RPC: cada ruta de ROUTES (contract.ts) se expone como
// POST /api/<ruta>. Los handlers reciben el payload ya parseado del JSON.
export type Handler = (payload: any) => unknown;

export class Router {
  private handlers = new Map<string, Handler>();

  handle(route: string, handler: Handler): void {
    if (this.handlers.has(route)) {
      throw new Error(`Ruta duplicada: ${route}`);
    }
    this.handlers.set(route, handler);
  }

  get(route: string): Handler | undefined {
    return this.handlers.get(route);
  }

  routes(): string[] {
    return [...this.handlers.keys()];
  }
}

// Error de entrada del cliente → HTTP 400 (el resto se responde como 500).
export class BadRequestError extends Error {}
