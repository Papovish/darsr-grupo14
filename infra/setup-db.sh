#!/usr/bin/env bash
# Configura el servidor de base de datos (EC2 darsr-g14-db, IP privada 10.14.2.65).
# Uso: DB_PASS_APP=... WEB_IP=10.14.1.87 sudo -E bash setup-db.sh
set -euo pipefail
: "${DB_PASS_APP:?Falta DB_PASS_APP}"
: "${WEB_IP:?Falta WEB_IP}"
DB_BIND_IP="$(hostname -I | awk '{print $1}')"

# 1) Escuchar solo en la IP privada (nunca 0.0.0.0) – mitiga exposición de 3306.
sed -i "s/^bind-address.*/bind-address = ${DB_BIND_IP}/" /etc/mysql/mariadb.conf.d/50-server.cnf
systemctl restart mariadb

# 2) Base de datos y usuario de aplicación con privilegios mínimos (F-05).
#    El usuario solo puede conectarse desde el servidor web y solo sobre darsr_g14.
mariadb <<SQL
CREATE DATABASE IF NOT EXISTS darsr_g14 CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
CREATE USER IF NOT EXISTS 'tienda_app'@'${WEB_IP}' IDENTIFIED BY '${DB_PASS_APP}';
ALTER USER 'tienda_app'@'${WEB_IP}' IDENTIFIED BY '${DB_PASS_APP}';
GRANT SELECT, INSERT, UPDATE ON darsr_g14.* TO 'tienda_app'@'${WEB_IP}';
-- Limpieza de cuentas por defecto inseguras
DROP USER IF EXISTS ''@'localhost';
DROP USER IF EXISTS ''@'$(hostname)';
DROP DATABASE IF EXISTS test;
FLUSH PRIVILEGES;
SQL

echo "BD lista. Escuchando en ${DB_BIND_IP}:3306; usuario tienda_app@${WEB_IP}."
