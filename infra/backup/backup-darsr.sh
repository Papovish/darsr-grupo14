#!/bin/bash
set -euo pipefail
DIR=/var/backups/mysql
mkdir -p "$DIR"; chmod 700 "$DIR"
STAMP=$(date +%F-%H%M)
mariadb-dump --single-transaction --routines --events darsr_g14 | gzip > "$DIR/darsr_g14-$STAMP.sql.gz"
chmod 600 "$DIR/darsr_g14-$STAMP.sql.gz"
find "$DIR" -name 'darsr_g14-*.sql.gz' -mtime +7 -delete
echo "respaldo $STAMP ok"
