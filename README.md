# darsr-grupo14 – Tienda TecnoNorte migrada a AWS (Grupo 14)

Repositorio de la práctica *Migración segura de infraestructura on premise a AWS* (INACAP, Diseño de Arquitectura de Redes Seguras).

## Arquitectura en AWS (us-east-1, cuenta del Learner Lab)

| Componente | Recurso | Detalle |
|---|---|---|
| VPC | `10.14.0.0/16` | `darsr-g14-vpc` |
| Subred pública | `10.14.1.0/24` | Servidor web `darsr-g14-web` (10.14.1.87, IP pública) |
| Subred privada | `10.14.2.0/24` | Base de datos `darsr-g14-db` (10.14.2.65, sin IP pública) |
| Internet Gateway | `darsr-g14-igw` | Salida a Internet de la subred pública |
| NAT (instancia web) | — | La BD sale a Internet (actualizaciones) a través de la web, sin NAT Gateway de pago |
| Security Group web | `darsr-g14-web-sg` | 80 y 443 desde Internet; 22 solo desde IP de administración |
| Security Group BD | `darsr-g14-db-sg` | 3306 solo desde `darsr-g14-web-sg`; 22 desde la web |
| Cifrado | EBS cifrados | Ambos volúmenes con cifrado en reposo |
| Auditoría | CloudTrail `darsr-g14-trail` | Multi-región, bucket S3 privado |
| Costos | Budget `darsr-g14-presupuesto` | USD 5 mensual, alerta al 50% |

Los IDs de cada recurso están en `recursos-aws-grupo14.md` (carpeta del proyecto).

## Qué se cambió respecto de la tienda original

| ID | Falencia original | Cambio aplicado | Archivo |
|---|---|---|---|
| F-01 | Contraseña de BD en el código | Credenciales en `/etc/tienda/app.ini` (fuera del webroot, 640) | `web/config.php` |
| F-02 | `backup/config.php.bak` público | Directorio eliminado; Apache bloquea `.bak`, `.ini`, `.sql` | `infra/setup-web.sh` |
| F-03 | Inyección SQL en el buscador | Consulta preparada con `LIKE ?` | `web/index.php` |
| F-04 | Panel admin sin login | Login con contraseña `password_hash` y sesión | `web/admin.php`, `web/admin_login.php` |
| F-05 | `GRANT ALL ON *.*` a `tienda@%` | Usuario `tienda_app` con SELECT/INSERT/UPDATE solo en `darsr_g14`, solo desde la IP de la web | `infra/setup-db.sh` |
| F-06 | Contraseña débil | Contraseña aleatoria de 24 caracteres | — |
| F-07 | Errores con IP y detalle de BD | Mensaje genérico al usuario; detalle solo al log | `web/config.php` |
| F-08 | Sin HTTPS ni cookies seguras | HTTPS (TLS 1.2+), redirección 80→443, HSTS, cookies `Secure`/`HttpOnly`/`SameSite=Strict` | `infra/setup-web.sh` |
| F-09 | Sin CSRF; quitar por GET | Token CSRF en todos los POST; quitar del carrito por POST | `web/*.php` |
| F-10 | Checkout sin validación ni transacción | Validación de RUT (dígito verificador), correo y teléfono; stock con `FOR UPDATE`; transacción | `web/checkout.php` |
| F-11 | Datos personales sin cifrar | RUT, teléfono y dirección cifrados con AES-256-GCM | `web/config.php`, `bd/darsr_g14.sql` |
| F-12 | Sin trazabilidad | CloudTrail multi-región + log de intentos de login fallidos | `web/admin_login.php` |
| F-13 | Datos personales de ejemplo | Eliminados; solo catálogo de productos | `bd/darsr_g14.sql` |

## Verificación realizada

Pruebas ejecutadas el 04-12-2026 contra `https://10.14.1.87/` y la BD privada:

- Catálogo, carrito y checkout funcionan de extremo a extremo; se registró el pedido N.º 1 y se descontó el stock (15 → 14).
- El RUT se guarda cifrado en `clientes.rut`.
- Token CSRF falso: HTTP 403 en `carrito.php` y `checkout.php`.
- Inyección SQL en el buscador (`' OR 1=1--`): 0 resultados, sin error de SQL.
- `/admin.php` sin sesión: redirige a `admin_login.php`.
- `/backup/config.php.bak`: HTTP 404.
- Escaneo desde Internet: 80, 443 y 22 (solo desde la IP de administración) responden; 3306 no responde desde fuera.
- La BD (10.14.2.65:3306) no es alcanzable desde Internet.
- Cabeceras: HSTS, X-Frame-Options DENY, Content-Security-Policy, `Server: Apache` sin versión.

## Limitaciones conocidas

- El certificado TLS es autofirmado (la instancia no tiene dominio público propio). El navegador mostrará una advertencia.
- La instancia web actúa como NAT para la BD. Es una solución de costo cero, pero concentra el tráfico de salida de la BD en la web.
- MFA en la cuenta root: pendiente. No se pudo verificar en el Learner Lab; se debe documentar como limitación del entorno de aprendizaje.
- Costo: dos instancias t3.micro encendidas 24/7 superan las 750 horas mensuales de la capa gratuita. Se deben detener cuando no se usen.
