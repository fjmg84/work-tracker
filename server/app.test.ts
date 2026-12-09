import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "./app";
import { BadRequestError, Router } from "./routes/router";
import { assertId } from "./routes/validate";

let app: FastifyInstance;

beforeAll(async () => {
  const router = new Router();
  router.handle("test/echo", (payload) => ({ received: payload ?? null }));
  router.handle("test/nothing", () => undefined);
  router.handle("test/validate", (payload) => {
    assertId(payload, "id");
    return payload;
  });
  router.handle("test/bad", () => {
    throw new BadRequestError("entrada mala");
  });
  router.handle("test/boom", async () => {
    throw new Error("fallo interno");
  });
  app = buildApp({ router });
  await app.ready();
});

afterAll(() => app.close());

function post(url: string, body: unknown, headers: Record<string, string> = {}) {
  return app.inject({
    method: "POST",
    url,
    headers: { host: "127.0.0.1:5171", "content-type": "application/json", ...headers },
    payload: JSON.stringify(body),
  });
}

describe("API HTTP", () => {
  it("ejecuta el handler y devuelve { data }", async () => {
    const res = await post("/api/test/echo", { payload: { a: 1 } });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ data: { received: { a: 1 } } });
  });

  it("devuelve data: null cuando el handler no devuelve nada", async () => {
    const res = await post("/api/test/nothing", { payload: undefined });
    expect(res.json()).toEqual({ data: null });
  });

  it("responde 404 a rutas desconocidas", async () => {
    const res = await post("/api/test/missing", {});
    expect(res.statusCode).toBe(404);
  });

  it("responde 400 a errores de validación", async () => {
    const res = await post("/api/test/validate", { payload: "x" });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/id debe ser un entero positivo/);
    expect((await post("/api/test/bad", {})).statusCode).toBe(400);
  });

  it("responde 500 con el mensaje en otros errores", async () => {
    const res = await post("/api/test/boom", {});
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: "fallo interno" });
  });

  it("rechaza peticiones que no son JSON (protección CSRF)", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/test/echo",
      headers: { host: "localhost:5171", "content-type": "text/plain" },
      payload: "{}",
    });
    expect(res.statusCode).toBe(415);
  });

  it("rechaza Hosts que no son localhost (DNS rebinding)", async () => {
    const res = await post("/api/test/echo", {}, { host: "evil.example.com" });
    expect(res.statusCode).toBe(403);
  });

  it("acepta localhost y [::1] como Host", async () => {
    expect((await post("/api/test/echo", {}, { host: "localhost:5170" })).statusCode).toBe(200);
    expect((await post("/api/test/echo", {}, { host: "[::1]:5171" })).statusCode).toBe(200);
  });
});
