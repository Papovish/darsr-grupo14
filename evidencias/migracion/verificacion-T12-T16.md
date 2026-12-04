# Evidencia de verificación T-12 a T-16 (04-12-2026)

Datos sensibles omitidos: número de cuenta (<CUENTA>) y dirección de administración (<IP-ADMIN>).

| Prueba | Riesgo | Comando | Resultado |
|---|---|---|---|
| T-12 | R-G14-10 | `aws ec2 describe-route-tables --filters Name=vpc-id,Values=<VPC>` | rtb-0b039911093e51c34: 0.0.0.0/0 → igw. La subred privada sale por la instancia web (NAT). Aprobado con mitigación parcial (una zona). |
| T-13 | R-G14-11 | `nmap -Pn -sT -p 139,445,3306 52.204.200.51` | 139, 445 y 3306 filtrados desde Internet. Aprobado. |
| T-14 | R-G14-12 | `id cisco`; `sudo sshd -T` en web y BD | Usuario cisco inexistente; PasswordAuthentication no. Aprobado. |
| T-15 | R-G14-16 | `aws iam get-account-summary`; `aws cloudtrail get-trail-status`; `aws budgets describe-budgets` | AccountMFAEnabled = 0 (limitación del Learner Lab). CloudTrail IsLogging = true. Presupuesto darsr-g14-presupuesto activo. Aprobado con limitación. |
| T-16 | R-G14-17 | `infra/backup/backup-darsr.sh` y `infra/backup/restore-test-darsr.sh` | Respaldo darsr_g14-2026-12-04-2018.sql.gz. Restauración en base temporal: clientes 1=1, detalle_pedido 1=1, pedidos 1=1, productos 8=8. Base temporal eliminada. Aprobado. |

Salida de la prueba de restauración:

```
respaldo 2026-12-04-2018 ok
archivo: /var/backups/mysql/darsr_g14-2026-12-04-2018.sql.gz
tabla clientes: origen=1 restaurada=1
tabla detalle_pedido: origen=1 restaurada=1
tabla pedidos: origen=1 restaurada=1
tabla productos: origen=8 restaurada=8
prueba de restauración OK, base temporal eliminada
```