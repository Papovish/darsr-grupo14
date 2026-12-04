#!/bin/bash
set -euo pipefail
F=$(ls -t /var/backups/mysql/darsr_g14-*.sql.gz | head -1)
echo "archivo: $F"
mariadb -e 'DROP DATABASE IF EXISTS darsr_restore_test; CREATE DATABASE darsr_restore_test;'
gunzip -c "$F" | mariadb darsr_restore_test
for t in $(mariadb -N -e 'SHOW TABLES' darsr_g14); do a=$(mariadb -N -e "SELECT COUNT(*) FROM $t" darsr_g14); b=$(mariadb -N -e "SELECT COUNT(*) FROM $t" darsr_restore_test); echo "tabla $t: origen=$a restaurada=$b"; done
mariadb -e 'DROP DATABASE darsr_restore_test'
echo 'prueba de restauracion OK, base temporal eliminada'
