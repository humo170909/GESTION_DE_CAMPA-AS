# Pruebas — VJC LOYALTY

## Automáticas (contra el proyecto Supabase de DESARROLLO)
```powershell
npm test                                   # unitarias + aislamiento (solo lectura)
$env:TEST_MUTATE="1"; npx vitest run       # + flujos que modifican datos de prueba (restauran al terminar)
npx tsc --noEmit ; npx eslint . ; npx next build
```
Estado: 65/65 pruebas, tsc sin errores, build correcto.
Cubren: validaciones, aislamiento entre negocios (RLS), flujo sellar/canjear con concurrencia e
idempotencia, consentimiento/campañas, candado de `customers`, límite de sucursales, capa Wallet apagada.
**No cubren:** límite de clientes/personal (0014), interfaz en navegador, envío de correo.

## Manuales (checklist) — `npm run dev` → http://localhost:3000
Cuentas de prueba (contraseña en `TEST_PASSWORD` de tu `.env.local`): superadmin@, admin@, staff1@, cliente1@, admin2@, cliente2@ `vjcloyalty.test`.

1. **Registro de negocio** `/negocio/nuevo`: crear negocio con una cuenta nueva → cae en su panel.
2. **Tarjeta** `/b/cafe-aurora/admin/tarjeta`: cambiar nombre/color/meta, subir logo PNG/JPG ≤1 MB; un archivo falso (.txt renombrado a .png) debe rechazarse.
3. **Clientes**: copiar enlace `/join/cafe-aurora`, abrirlo en ventana privada, registrarse (marketing sin marcar).
4. **Staff** `/b/cafe-aurora/staff` (staff1@): cliente muestra QR en `/c`; escanear (o pegar) → sellar; repetir el mismo QR → debe rechazar; esperar >90 s → expirado.
5. **Canje**: con meta alcanzada, canjear una vez; el segundo intento no repite.
6. **Aislamiento**: logueado como admin2@, abrir `/b/cafe-aurora/admin` → debe negar/redirigir.
7. **Campañas**: crear borrador y ponerlo en cola → solo cuenta clientes que dieron consentimiento y tienen correo.
8. **Superadmin**: cambiar plan a Básico y crear 2.ª sucursal → mensaje de límite; suspender negocio → staff no puede sellar.
9. **Móvil**: la cámara exige HTTPS o localhost del mismo equipo.

## Antes de producción
- Borrar cuentas `*@vjcloyalty.test` y datos de prueba; activar «Confirm email» en Supabase.
- Rotar/ocultar claves; `SUPABASE_SECRET_KEY` solo en variables del servidor.
