# Sistema de gestión de la migración segura de TecnoNorte a AWS (Grupo 14)

Evaluación 3+4 de **Diseño de Arquitectura de Redes Seguras** (INACAP La Serena, docente Daniel Ruz Moreno).

| | |
|---|---|
| Grupo | **14** |
| Integrantes | Alexis Muñoz, Sebastian Abalos, Andres Perez |
| Sistema (Cloudflare Pages) | https://darsr-grupo14.pages.dev |
| Repositorio | https://github.com/Papovish/darsr-grupo14 |
| Datos del proyecto | [`data/proyecto-grupo14.json`](data/proyecto-grupo14.json) |
| Tienda migrada a AWS | https://52.204.200.51/ (IP elástica; certificado autofirmado) |
| Fecha de la versión de datos | 2026-12-04 |

## Qué hace el sistema

Aplicación web estática (HTML y JavaScript sin dependencias) que automatiza la gestión de la migración: panel de resumen, alcance y criterio de aceptación, inventario, identificación de falencias con evidencia, matriz de riesgos (R = P × I), tratamiento con el catálogo de controles del Anexo A de ISO/IEC 27001:2022, plan de migración con evidencias, verificación con riesgo residual, política de seguridad y generación del documento técnico en PDF.

- Los datos se guardan en el navegador y se exportan o importan en JSON.
- El PDF se genera en el navegador a partir de esos datos, con la estructura 0 a 9 de la pauta.

## Modificaciones respecto de la actividad práctica

La actividad práctica consistió en una **matriz de riesgos** (R = P × I). Para esta evaluación se amplió a una aplicación web que gestiona la migración completa:

1. **Módulos nuevos:** Panel de resumen, Alcance, Inventario, Identificación, Migración, Verificación, Política y Documento. La matriz pasó a ser un módulo más.
2. **Persistencia y JSON:** los datos se guardan en el navegador y se exportan e importan como JSON. Antes, la matriz no tenía persistencia.
3. **Catálogo ISO/IEC 27001:2022:** los controles del Anexo A se seleccionan desde el sistema, y el sistema exige un control a todo riesgo alto o crítico.
4. **Riesgo residual calculado:** el residual se calcula a partir de las pruebas, y se compara con el criterio de aceptación (R ≤ 9). Ya no se declara a mano.
5. **Migración real:** las etapas, los controles y las evidencias corresponden a una infraestructura desplegada en AWS (no solo al análisis).
6. **Documento PDF automático** con la estructura mínima de la pauta.
7. **Número de grupo configurable** e identificadores `R-G14-XX`.

## Falencias encontradas y mitigación

| ID | Falencia original | Mitigación aplicada |
|---|---|---|
| F-01 | Contraseña de BD en el código | Credenciales en `/etc/tienda/app.ini` (640, root), fuera del código |
| F-02 | Respaldo `backup/config.php.bak` publicado | Directorio eliminado; Apache bloquea `.bak`, `.ini` y `.sql` |
| F-03 | Inyección SQL en el buscador | Consulta preparada con `LIKE ?` |
| F-04 | Panel de administración sin login | Login con `password_hash` y sesión |
| F-05 | `GRANT ALL ON *.*` a `tienda@%` | Usuario `tienda_app` con SELECT, INSERT y UPDATE solo sobre `darsr_g14`, desde la IP de la web |
| F-06 | Contraseña débil de la BD | Contraseña aleatoria de 24 caracteres |
| F-07 | Errores con IP y detalle de la BD | Mensaje genérico al usuario; detalle solo en el log |
| F-08 | Sin HTTPS ni cookies seguras | HTTPS (TLS 1.2+), redirección 80→443, HSTS, cookies `Secure`, `HttpOnly` y `SameSite=Strict` |
| F-09 | Sin protección CSRF; quitar productos por GET | Token CSRF en todos los POST |
| F-10 | Checkout sin validación ni transacción | Validación de RUT, correo y teléfono; stock con `FOR UPDATE`; transacción |
| F-11 | Datos personales sin cifrar | RUT, teléfono y dirección cifrados con AES-256-GCM |
| F-12 | Sin trazabilidad | CloudTrail multirregión y registro de intentos de login fallidos |
| F-13 | Datos personales de ejemplo | Eliminados; solo catálogo de productos |

Las 16 falencias con evidencia por línea están en `data/proyecto-grupo14.json`.

## Arquitectura en AWS (us-east-1, cuenta del Learner Lab)

| Componente | Recurso | Detalle |
|---|---|---|
| VPC | `10.14.0.0/16` | `darsr-g14-vpc` |
| Subred pública | `10.14.1.0/24` | Servidor web `darsr-g14-web` (10.14.1.87, IP elástica 52.204.200.51) |
| Subred privada | `10.14.2.0/24` | Base de datos `darsr-g14-db` (10.14.2.65, sin IP pública) |
| Internet Gateway | `darsr-g14-igw` | Salida a Internet de la subred pública |
| NAT | Instancia web | La BD sale a Internet a través de la web (sin NAT Gateway de pago) |
| Security Group web | `darsr-g14-web-sg` | 80 y 443 desde Internet; 22 solo desde la IP de administración |
| Security Group BD | `darsr-g14-db-sg` | 3306 solo desde `darsr-g14-web-sg`; 22 solo desde la web |
| Cifrado | EBS cifrados | Ambos volúmenes en reposo |
| Auditoría | CloudTrail `darsr-g14-trail` | Multirregión, bucket S3 privado |
| Costos | Budget `darsr-g14-presupuesto` | USD 5 mensual, alerta al 50 % |
| Respaldos | Cron en la BD (`infra/backup/`) | `mariadb-dump` diario de `darsr_g14`, retención de 7 días, con prueba de restauración |

Los IDs de recursos están en `data/proyecto-grupo14.json`, en la etapa E3.

## Verificación

Las pruebas están en `data/proyecto-grupo14.json` y cada una tiene su método y su evidencia. Hay 16 pruebas (T-01 a T-16) y cada riesgo `R-G14-XX` tiene al menos una.

- **Operatividad extremo a extremo:** catálogo, carrito y checkout; se registró el pedido N.º 1 y el stock bajó de 15 a 14.
- **Escaneo de puertos (nmap):** 22, 80 y 443 abiertos en la web (22 solo desde la IP de administración). 139, 445 y 3306 filtrados desde Internet.
- **Respaldo y restauración:** la restauración de `darsr_g14` en una base temporal coincide tabla por tabla con el origen. Registro en `evidencias/migracion/verificacion-T12-T16.md`.
- **Riesgo residual:** todos los riesgos residuales cumplen el criterio (R ≤ 9).
- **Capturas:** en evidencias/capturas/ (catálogo de la tienda, login del panel de administración, matriz y verificación del sistema).

## Limitaciones conocidas

- **MFA en la cuenta root no está configurado** y no se puede configurar en el Learner Lab. Se trata con controles compensatorios (CloudTrail, alerta de presupuesto, sin usuarios IAM ni uso de root). Ver riesgo `R-G14-16` y prueba T-15.
- **Certificado TLS autofirmado** (la instancia no tiene dominio propio). El navegador mostrará una advertencia.
- **Una sola zona de disponibilidad** y una instancia web que actúa como NAT para la BD. Son puntos únicos de falla que se aceptan por el costo y el entorno.
- **Costo:** las instancias t3.micro encendidas 24/7 superan las 750 horas mensuales de la capa gratuita. Se detienen cuando no se usan.

## Ejecución local

```bash
python -m http.server 8766
# abrir http://127.0.0.1:8766/
```

Los datos se cargan desde `data/proyecto-grupo14.json`. Si el navegador ya tiene datos guardados, esos tienen prioridad sobre el archivo del repositorio.
