#!/bin/bash
# Se ejecuta solo la primera vez que se inicializa el volumen de datos.
# Crea la BD de tests y la shadow DB que usa `prisma migrate dev`,
# y da permisos sobre ellas al usuario de la aplicación.
set -euo pipefail

MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot <<SQL
CREATE DATABASE IF NOT EXISTS \`work_tracker_test\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE DATABASE IF NOT EXISTS \`work_tracker_shadow\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
GRANT ALL PRIVILEGES ON \`work_tracker_test\`.* TO '${MYSQL_USER}'@'%';
GRANT ALL PRIVILEGES ON \`work_tracker_shadow\`.* TO '${MYSQL_USER}'@'%';
FLUSH PRIVILEGES;
SQL
