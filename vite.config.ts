import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

const PORT = 5170;
// Servidor de la API (server/index.ts)
const API_PORT = Number(process.env.PORT ?? 5171);

export default defineConfig(async () => {
  // @ts-expect-error - @tailwindcss/vite is ESM-only
  const tailwindcss = await import("@tailwindcss/vite");
  return {
    plugins: [react(), tailwindcss.default()],
    root: "src",
    base: "/",
    build: {
      outDir: "../dist",
      emptyOutDir: true,
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      host: "127.0.0.1",
      port: PORT,
      strictPort: true,
      proxy: {
        "/api": `http://127.0.0.1:${API_PORT}`,
      },
    },
  };
});
