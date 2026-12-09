// Configuración de PM2 para ejecutar Work Tracker en producción.
//
// PM2 solo gestiona el proceso Node. Antes de arrancarlo hay que tener
// MySQL levantado, las migraciones aplicadas y el build hecho; el script
// `pnpm pm2:start` hace todo eso en orden.
//
// El servidor lee el .env desde su directorio de trabajo (process.loadEnvFile),
// así que `cwd` debe ser la raíz del proyecto.
const path = require("path");

const ROOT = __dirname;

module.exports = {
  apps: [
    {
      name: "work-tracker",
      cwd: ROOT,
      script: "server/dist/index.js",
      interpreter: "node",
      // Un solo proceso: la app es local y escucha solo en 127.0.0.1.
      exec_mode: "fork",
      instances: 1,

      env: {
        NODE_ENV: "production",
      },

      // Reinicios: si MySQL aún no está listo (p. ej. al arrancar el equipo),
      // connectDb falla y el proceso sale. El backoff exponencial (hasta ~15 s)
      // reintenta sin saturar mientras Docker termina de levantar el contenedor.
      autorestart: true,
      exp_backoff_restart_delay: 1000,
      min_uptime: "10s",
      max_restarts: 50,
      max_memory_restart: "512M",

      // El servidor cierra Fastify y Prisma al recibir SIGINT/SIGTERM.
      kill_timeout: 5000,

      // Sin watch: en producción se reinicia explícitamente tras un build.
      watch: false,

      out_file: path.join(ROOT, "logs/pm2-out.log"),
      error_file: path.join(ROOT, "logs/pm2-error.log"),
      merge_logs: true,
      time: true,
    },
  ],
};
