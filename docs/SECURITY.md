# Seguridad

## Implementado
- Claves secretas solo en servidor (`server-only`, sin prefijo `NEXT_PUBLIC_`).
- Validación de entradas con Zod en el servidor; mensajes de login genéricos; destino `next` del login restringido a rutas internas.
- Cabeceras básicas en `proxy.ts`.
- Guardas de acceso en layouts **y** en cada página (las páginas se renderizan en paralelo con su layout, no pueden depender de él).
- QR = token opaco, hasheado, 90 s, un solo uso; **nunca autoriza por sí solo** (el servidor exige sesión de staff, rol, sucursal y reglas). Un rechazo no consume el token (la transacción se revierte).
- Idempotencia por `(staff_user_id, idempotency_key)`; libro de movimientos inmutable (trigger).
- Un cliente creado por el negocio solo se vincula a una cuenta con el mismo correo **confirmado**.

## Probado contra la base real (proyecto de desarrollo)
Con sesiones reales, por la API REST:
- Cada rol ve solo lo suyo; el superadmin ve todo.
- Admin A no lee, crea, edita ni borra datos de B (RLS), ni cruza programas o sucursales (FK compuestas).
- QR válido de un negocio no sirve en el otro; el cliente no puede pedir QR de una tarjeta ajena.
- Trabajador: solo su sucursal; no crea premios, no cambia el negocio, no se sube a admin.
- Un cliente no puede editar su saldo, ni leer tokens, miembros o auditoría.
- Reintento con la misma clave no duplica sellos ni canjes; saldo insuficiente se rechaza.
- Altas de clientes y empleados: rechazadas fuera del propio negocio; reclamo de tarjeta sin duplicar.

## Suite automática (`npm test` / `npm run test:flow`)
`tests/rls/isolation.test.ts` (34 pruebas, no modifican datos) y `tests/rls/flow.test.ts` (modifica datos de prueba) repiten y amplían lo anterior, incluyendo:
- **Controles positivos** (lo permitido SÍ funciona): sin ellos, un "debe fallar" puede aprobar por una causa equivocada. Un control positivo de Storage reveló que el admin no podía borrar logos (faltaba la política de lectura, migración 0010).
- **Concurrencia**: dos escaneos simultáneos del mismo token → solo uno suma; dos reintentos simultáneos con la misma clave → saldo +1 una sola vez.
- **Integridad del libro**: la suma de movimientos coincide con el saldo; ni el superadmin puede alterar el libro.
- Storage: carpeta ajena, HTML disfrazado de imagen, trabajador/cliente subiendo.

## No probado todavía
- Límites de plan (max_customers, max_staff) con cifras reales.
- Que un correo SIN confirmar no pueda reclamar una tarjeta.
- Carga con muchos usuarios a la vez (solo se probó concurrencia de 2).
- Que un administrador distinto no pueda reclamar la tarjeta de otro con un correo SIN confirmar (necesita una cuenta sin confirmar).
- Las pruebas de interfaz (clics en navegador) siguen siendo manuales; las automáticas cubren la capa de datos y reglas.

## Pendiente
- Activar "Confirm email" en Supabase antes de usar con clientes reales.
- Rate limiting (Upstash) en login, scan y redeem.
- CSP completa.
- Revisión por una segunda persona de las funciones `SECURITY DEFINER` antes de producción.
- `add_member_by_email` permite a un admin saber si un correo tiene cuenta (riesgo menor).

## Candado en `customers` (migración 0012)
`marketing_consent`, `user_id` y `business_id` no pueden modificarse por la API directa (authenticated/anon); solo las funciones SECURITY DEFINER (`join_business`, `add_customer`, `set_marketing_consent`). No depende de GRANTs: lo impone un trigger. Cubierto por `tests/rls/marketing.test.ts`.

## Revisión (2026-12-21)
- La clave secreta solo se lee en src/lib/supabase/admin.ts (server-only); ningún componente cliente la importa. Variables NEXT_PUBLIC_ solo URL y clave publicable.
- Único dangerouslySetInnerHTML: QrCode (SVG generado por la librería qrcode a partir de un token propio, sin HTML de usuario).
- Pendiente: límite de intentos (rate limiting) y confirmación de correo antes de producción.

## Rate limiting (0015)
hit_rate_limit solo ejecutable por service_role (si fuera pública, un atacante podría bloquear a terceros). Requiere SUPABASE_SECRET_KEY en el servidor; sin ella: desarrollo no limita, producción deniega.
