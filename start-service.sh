#!/bin/bash
# Arranca Work Tracker (web) en modo producción: http://127.0.0.1:5171
# Ejecutar desde el directorio del proyecto: ./start-service.sh
set -euo pipefail
cd "$(dirname "$0")"

echo "Arrancando MySQL..."
docker compose up -d --wait

echo "Aplicando migraciones y construyendo..."
pnpm db:migrate
pnpm build

echo "Iniciando Work Tracker en http://127.0.0.1:${PORT:-5171}"
exec pnpm start
