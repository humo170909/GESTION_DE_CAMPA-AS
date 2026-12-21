# Changelog

## [Unreleased] — Fase 1: entorno

- Proyecto Next.js 16.5.3 (App Router, TypeScript, Tailwind 4, `src/`).
- Dependencias: `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `server-only`; dev: `supabase` CLI, `vitest`, `@types/node@24`.
- Clientes Supabase: navegador, servidor (sesión de usuario, RLS) y admin (service role, solo servidor).
- `src/proxy.ts`: refresco de sesión y cabeceras de seguridad básicas.
- `/api/health` y página inicial con identidad de marca.
- `.env.example` y `.gitignore` ajustado para versionarlo.
- `supabase init` (config local en `supabase/`).

## [Unreleased] — Registro de negocios, superadmin, logos y pruebas automáticas

- Registro de negocio por su dueño (`/negocio/nuevo`) con `register_business`.
- Superadmin: suspender/reactivar negocios y cambiar su plan (funciones SQL, solo superadmin).
- Constructor de tarjeta guardado en BD; logo en Storage validado por contenido (PNG/JPG/WEBP, 1 MB); se borra el logo anterior.
- Migraciones 0006–0010 (permisos de tabla, info pública, altas del panel, superadmin/logos, política de lectura de Storage).
- Vitest: pruebas unitarias, de aislamiento/permisos y de flujo con concurrencia (`npm test`, `npm run test:flow`).

## [Unreleased] — Interfaz y base de datos (sin Supabase conectado)

- Sistema de diseño (`components/ui`), landing, login/registro (Server Actions con Zod), paneles superadmin, administrador, trabajador y cliente con datos de demostración.
- Constructor visual de tarjeta, tarjeta de sellos y QR (token de demostración).
- 5 migraciones SQL (tablas, RLS, funciones transaccionales). Sin aplicar ni probar.
- Documentación en `docs/`.

## 0011–0012 · Marketing y candado de clientes
- Consentimiento de marketing: lo decide solo el cliente (`set_marketing_consent`); `queue_campaign` solo encola a quien consintió y tiene correo. El envío real queda pendiente de un proveedor de correo.
- Estadísticas del negocio (14 días, retención, top clientes) y campañas en borrador/cola.
- Seguridad: se detectó que un admin podía escribir `customers.marketing_consent` y `customers.user_id` (suplantar cuenta). Los permisos por columna no bastaron; el trigger `customers_guard` (0012) lo bloquea. Tests: 62/62.

## 0013 · Límite de sucursales por plan
- Trigger enforce_branch_limit: Básico 1, Pro 5 (NULL = sin límite). Se aplica en la base de datos. Tests: 65/65.

## 0014 · Límites de clientes y personal por plan
- Triggers enforce_customer_limit (Básico 500 / Pro 5000) y enforce_staff_limit (3 / 20, solo rol staff). Suite 65/65 (no hay prueba directa del bloqueo: los planes no son editables por usuarios de prueba).

## Wallet (capa modular, apagada)
- src/modules/wallet: flags + credenciales obligatorias; sin credenciales NO emite nada (no simula). Firma real del pase pendiente de credenciales oficiales.

## 0015 · Límite de intentos
- Tabla rate_limits + hit_rate_limit (solo service_role). Login: 8/10 min por correo y 30/10 min por IP; registro: 10/h por IP. Falla cerrado en producción si falta la clave de servidor.
