#!/usr/bin/env bash
# Configura el servidor web (EC2 darsr-g14-web, IP privada 10.14.1.87).
# Requiere en /tmp/tienda-env: DB_PASS_APP, ADMIN_USER, ADMIN_PASS, CRYPTO_KEY_B64
# y el código en /tmp/web/ (sin la carpeta backup/).
set -euo pipefail
set -a; . /tmp/tienda-env; set +a
: "${DB_PASS_APP:?}"; : "${ADMIN_PASS:?}"; : "${CRYPTO_KEY_B64:?}"; : "${ADMIN_USER:?}"
DB_HOST="10.14.2.65"
WEB_DIR="/var/www/tienda"
WEB_IP="$(hostname -I | awk '{print $1}')"

# 1) Paquetes (PHP 8.3 y Apache ya instalados) + módulos necesarios
apt-get install -y -qq openssl php8.3-mysql >/dev/null
a2enmod ssl headers rewrite >/dev/null
a2dissite 000-default >/dev/null 2>&1 || true

# 2) Código de la tienda fuera del directorio por defecto, sin respaldos
rm -rf "$WEB_DIR" && mkdir -p "$WEB_DIR"
cp -r /tmp/web/. "$WEB_DIR/"
rm -rf "$WEB_DIR/backup"
find "$WEB_DIR" -name '*.bak' -delete
chown -R root:www-data "$WEB_DIR"
find "$WEB_DIR" -type f -exec chmod 640 {} \;
find "$WEB_DIR" -type d -exec chmod 750 {} \;

# 3) Configuración sensible fuera del webroot (F-01, F-06, F-11)
install -d -m 750 -o root -g www-data /etc/tienda
ADMIN_HASH="$(ADMIN_PASS="$ADMIN_PASS" php -r 'echo password_hash(getenv("ADMIN_PASS"), PASSWORD_BCRYPT);')"
cat > /etc/tienda/app.ini <<INI
[db]
host = ${DB_HOST}
user = tienda_app
pass = ${DB_PASS_APP}
name = darsr_g14

[crypto]
key = ${CRYPTO_KEY_B64}

[admin]
usuario = ${ADMIN_USER}
hash = ${ADMIN_HASH}
INI
chown root:www-data /etc/tienda/app.ini
chmod 640 /etc/tienda/app.ini

# 4) Certificado TLS (autofirmado: el lab no tiene dominio público propio)
install -d -m 750 /etc/ssl/tienda
if [ ! -f /etc/ssl/tienda/tienda.crt ]; then
  openssl req -x509 -nodes -newkey rsa:2048 -days 365 \
    -keyout /etc/ssl/tienda/tienda.key -out /etc/ssl/tienda/tienda.crt \
    -subj "/C=CL/O=TecnoNorte G14/CN=${WEB_IP}" \
    -addext "subjectAltName=IP:${WEB_IP}" >/dev/null 2>&1
  chmod 600 /etc/ssl/tienda/tienda.key
fi

# 5) Virtual host: HTTP redirige a HTTPS; cabeceras de seguridad; sin listados ni firma
cat > /etc/apache2/sites-available/tienda.conf <<'CONF'
ServerTokens Prod
ServerSignature Off
TraceEnable Off

<VirtualHost *:80>
    ServerName tienda
    RewriteEngine on
    RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]
</VirtualHost>

<VirtualHost *:443>
    ServerName tienda
    DocumentRoot /var/www/tienda
    SSLEngine on
    SSLCertificateFile    /etc/ssl/tienda/tienda.crt
    SSLCertificateKeyFile /etc/ssl/tienda/tienda.key
    SSLProtocol -all +TLSv1.2 +TLSv1.3

    Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"
    Header always set X-Content-Type-Options "nosniff"
    Header always set X-Frame-Options "DENY"
    Header always set Referrer-Policy "strict-origin-when-cross-origin"
    Header always set Content-Security-Policy "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'"

    <Directory /var/www/tienda>
        Options -Indexes -FollowSymLinks
        AllowOverride None
        Require all granted
    </Directory>

    # Bloquea cualquier respaldo o archivo de configuración servido por error (F-02)
    <FilesMatch "\.(bak|ini|sql|env|orig|old)$">
        Require all denied
    </FilesMatch>

    ErrorLog ${APACHE_LOG_DIR}/tienda-error.log
    CustomLog ${APACHE_LOG_DIR}/tienda-access.log combined
</VirtualHost>
CONF
a2dissite 000-default >/dev/null 2>&1 || true
a2ensite tienda >/dev/null
apache2ctl configtest
systemctl restart apache2

echo "WEB lista en https://${WEB_IP}/ (BD ${DB_HOST})"
