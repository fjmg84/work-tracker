import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    include: ["server/**/*.test.ts"],
    // Tests de integración contra MySQL: requieren `pnpm db:up`.
    globalSetup: ["server/test/globalSetup.ts"],
    // Los ficheros comparten la BD de tests: sin paralelismo entre ellos.
    fileParallelism: false,
  },
});
