# Work Tracker

App web local para registrar horas de trabajo, proyectos, PRs y commits de GitHub, y generar reportes mensuales en CSV.

## Características

- Registro de sesiones de trabajo por proyecto (y reuniones por cuenta)
- Pausa/Reanudar manual de sesiones
- Aviso para cerrar sesiones que llevan abiertas más de 24 horas
- Integración con GitHub para obtener PRs y commits
- Descripciones de PR generadas con IA (OpenRouter)
- Reportes mensuales y exportación a CSV
- Tema oscuro/claro

## Arquitectura

- **`server/`**: servidor Node (Fastify) que escucha **solo en `127.0.0.1`**. Expone la API como
  `POST /api/<grupo>/<método>` con cuerpo `{ "payload": ... }` (rutas en `server/shared/contract.ts`)
  y, en producción, sirve el frontend compilado de `dist/`.
- **`src/`**: frontend React + Vite. `src/lib/api.ts` implementa el contrato `Api` sobre `fetch`.
- **MySQL** en Docker, accedido con [Prisma ORM](https://www.prisma.io/) (`prisma/schema.prisma`).

No hay login: está pensado para usarse solo en tu máquina. Para que una web cualquiera no pueda
llamar a la API local, el servidor solo acepta peticiones con `Host` de localhost y
`Content-Type: application/json`.

## Requisitos

- Node.js 20.12+
- pnpm
- Docker (para el contenedor de MySQL)

## Instalación

```bash
pnpm install          # también genera el cliente de Prisma (postinstall)
cp .env.example .env  # cambia las contraseñas y añade tus tokens
pnpm db:up            # arranca MySQL (mysql:latest) en Docker
pnpm db:migrate       # aplica el esquema (prisma/migrations)
```

## Configuración (`.env`)

| Variable                   | Uso                                                                  |
| -------------------------- | -------------------------------------------------------------------- |
| `DATABASE_URL`             | Conexión a MySQL de la app                                           |
| `DATABASE_URL_TEST`        | BD de los tests (debe terminar en `_test`)                           |
| `SHADOW_DATABASE_URL`      | BD auxiliar de `prisma migrate dev`                                  |
| `PORT`                     | Puerto de la API (por defecto `5171`)                                |
| `GITHUB_TOKEN_<USUARIO>`   | Token de GitHub de cada cuenta (ver abajo)                           |
| `OPENROUTER_API_KEY`       | API key de [OpenRouter](https://openrouter.ai/keys) para la IA       |
| `OPENROUTER_MODEL`         | Modelo de OpenRouter (por defecto `google/gemini-2.0-flash-001`)     |

Los cambios en el `.env` se aplican al reiniciar el servidor.

### Tokens de GitHub

Cada cuenta lee su token de `GITHUB_TOKEN_<USUARIO>`: el usuario de GitHub en mayúsculas, con los
caracteres no alfanuméricos cambiados por `_` (p. ej. `fmiranda-ops` → `GITHUB_TOKEN_FMIRANDA_OPS`).
La pantalla de cuentas muestra el nombre exacto, si está configurado, y permite verificarlo.

Crea el token en GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic),
con permisos `repo` (o `public_repo` para repos públicos).

## Desarrollo

```bash
pnpm dev
```

Arranca la API (`tsx watch`, puerto 5171) y Vite (http://127.0.0.1:5170, con proxy de `/api`).

## Producción

```bash
pnpm build   # frontend en dist/ y servidor en server/dist/
pnpm start   # http://127.0.0.1:5171
```

`./start-service.sh` hace todo (MySQL, migraciones, build y arranque); sirve para lanzarlo con
`launchd` (`com.work-tracker.plist`).

### Como servicio con PM2

`ecosystem.config.cjs` define la app `work-tracker` (proceso único, reinicio automático con
backoff exponencial si MySQL aún no está listo, logs en `logs/pm2-*.log`). PM2 se instala de forma global, no
como dependencia del proyecto:

```bash
npm install -g pm2
```

| Comando             | Qué hace                                                              |
| ------------------- | --------------------------------------------------------------------- |
| `pnpm pm2:start`    | MySQL + migraciones + build y arranca (o recarga) el servicio          |
| `pnpm pm2:restart`  | Reinicia el proceso (p. ej. tras cambiar el `.env`)                    |
| `pnpm pm2:stop`     | Lo detiene sin quitarlo de PM2                                        |
| `pnpm pm2:delete`   | Lo quita de PM2                                                       |
| `pnpm pm2:logs`     | Muestra los logs en vivo                                              |
| `pnpm pm2:status`   | Estado del proceso                                                    |

Para que arranque al iniciar sesión en el Mac (una sola vez):

```bash
pm2 save                # guarda la lista de procesos actual
pm2 startup launchd     # imprime un comando con sudo: cópialo y ejecútalo
```

Para actualizar tras un `git pull`, basta con volver a ejecutar `pnpm pm2:start`.

> No uses PM2 y `launchd` (`com.work-tracker.plist`) a la vez: ambos levantan el servidor en
> el puerto 5171.

## Base de datos (MySQL + Prisma)

`docker-compose.yml` crea, además de `work_tracker`, las BD `work_tracker_test` (tests) y
`work_tracker_shadow` (`prisma migrate dev`). Los datos persisten en un volumen de Docker.

| Comando                                      | Qué hace                                             |
| -------------------------------------------- | ---------------------------------------------------- |
| `pnpm db:up` / `pnpm db:down`                | Arranca / para el contenedor                         |
| `pnpm db:migrate`                            | Aplica las migraciones pendientes                    |
| `pnpm db:migrate:dev`                        | Crea una migración nueva tras cambiar `schema.prisma` |
| `pnpm db:studio`                             | Abre Prisma Studio                                   |
| `pnpm db:import-sqlite [ruta.db] [--force]`  | Importa los datos de la antigua BD SQLite            |

### Migrar los datos desde SQLite

La versión de escritorio (Electron) usaba SQLite
(`~/Library/Application Support/work-tracker/work-tracker.db`). `pnpm db:import-sqlite` la abre en
solo lectura (tras guardar una copia `.bak-<fecha>`), copia cuentas, proyectos y sesiones
conservando los ids y compara conteos y sumas de timestamps entre origen y destino. Se niega a
importar sobre una BD con datos salvo con `--force`.

## Tests

```bash
pnpm test        # requiere `pnpm db:up`
pnpm typecheck
```

Los tests de `server/` son de integración contra `work_tracker_test`.

## Estructura del proyecto

```
work-tracker/
├── server/
│   ├── index.ts         # Arranque del servidor
│   ├── app.ts           # Fastify: API /api/* y frontend estático
│   ├── routes/          # Handlers de cada ruta + validación
│   ├── services/        # GitHub (Octokit) y tokens
│   ├── ai.ts            # Descripciones de PR con OpenRouter
│   ├── db/              # Cliente Prisma, queries e importación desde SQLite
│   └── shared/contract.ts  # Tipos y rutas compartidos con el frontend
├── src/                 # Frontend React
├── prisma/              # schema.prisma y migraciones
├── docker/              # Init del contenedor MySQL
├── scripts/             # import-sqlite.ts
└── docker-compose.yml
```

## Tecnología

- **Frontend**: React 18, TypeScript, Tailwind CSS, Vite
- **Servidor**: Node.js, Fastify
- **Base de datos**: MySQL (Docker) + Prisma ORM
- **GitHub API**: Octokit
