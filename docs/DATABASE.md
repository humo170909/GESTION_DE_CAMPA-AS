# Base de datos

Migraciones en `supabase/migrations/` (orden numérico). Se aplican pegándolas en **Supabase → SQL Editor** (aún no se usa la CLI de Supabase). Aplicadas en el proyecto de desarrollo: 0001 a 0009 (la 0010 se aplica a continuación).

| Archivo | Contenido |
|---|---|
| `…0001_base_tenants` | enums, `profiles`, `businesses`, `business_branches`, `business_members` |
| `…0002_loyalty_core` | `customers`, programas, reglas, recompensas, tarjetas, libro de movimientos, canjes, `qr_tokens`, `wallet_passes` |
| `…0003_marketing_billing_audit` | campañas, notificaciones, `plans`, suscripciones, pagos, `audit_logs` |
| `…0004_rls` | funciones auxiliares, RLS activada y forzada, políticas |
| `…0005_rpc_loyalty` | `register_business`, `join_business`, `issue_qr_token`, `apply_stamp`, `redeem_reward` |
| `…0006_grants` | privilegios de tabla. **Imprescindible**: en proyectos nuevos de Supabase `authenticated` no tiene privilegios por defecto; RLS filtra filas, los GRANT habilitan la tabla |
| `…0007_public_business_info` | `public_business_info(slug)`: nombre y color públicos para la página de inscripción |
| `…0008_admin_actions` | `add_customer`, `add_member_by_email` (con límites de plan) y `join_business` que reclama un cliente existente por correo confirmado |

| `…0009_superadmin_logos` | `set_business_status`, `set_business_plan` (solo superadmin); bucket público `logos` con escritura solo del admin en `<business_id>/…`; la info pública incluye `logo_path` |
| `…0010_logos_select` | Política de lectura para el admin en su carpeta: Storage la exige para borrar/reemplazar (sin ella el borrado no surte efecto) |

## Aislamiento entre negocios
1. Toda tabla de dominio tiene `business_id`.
2. FKs compuestas `(business_id, id)`: un registro no puede apuntar a otro negocio.
3. RLS con `ENABLE` + `FORCE`; sin política no hay acceso. Las funciones `SECURITY DEFINER` dependen de que el rol `postgres` de Supabase tenga `BYPASSRLS`.
4. Tarjetas, movimientos, canjes, tokens y auditoría no admiten escritura directa: solo vía funciones.

## Pendiente
- `wallet_registrations` (Apple Web Service) en la fase de Wallet.
- Límite de sucursales por plan (hoy solo clientes y empleados).
- Cuentas y datos de prueba (`*@vjcloyalty.test`) deben eliminarse antes de producción.

## 0011 marketing / 0012 customers_guard
- Funciones: `set_marketing_consent(slug, bool)`, `queue_campaign(uuid)`.
- Trigger `customers_guard` en `customers` (ver SECURITY.md).

## 0013 plan_limits
- Trigger enforce_branch_limit en business_branches (lee plans.max_branches de la suscripción más reciente; bloquea el negocio para evitar carreras).

## 0014 plan_limits_customers_staff
- Triggers enforce_customer_limit en customers y enforce_staff_limit en business_members.
