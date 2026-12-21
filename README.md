# VJC LOYALTY — Smart Digital Loyalty Platform

Plataforma SaaS multinegocio de fidelización (sellos, QR, Wallet en fases posteriores) de VJC Tecnología.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Auth, PostgreSQL, Storage, RLS) · Vitest.

## Puesta en marcha

```powershell
npm install
Copy-Item .env.example .env.local   # rellena URL y clave pública de Supabase
npm run dev                          # http://localhost:3000
```

Comprobación: `http://localhost:3000/api/health` → `{"app":"vjc-loyalty","supabase":"ok"}`

La base de datos se prepara pegando, en orden, los archivos de `supabase/migrations/` en el **SQL Editor** de Supabase.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm run lint` | ESLint |
| `npm test` | Pruebas unitarias + aislamiento/permisos contra Supabase (**no modifican datos**) |
| `npm run test:unit` | Solo pruebas unitarias (no necesitan base de datos) |
| `npm run test:flow` | Todo lo anterior + flujo de sellos/canje y concurrencia (**modifica datos de prueba**; restaura la regla de intervalo al terminar) |

Las pruebas de integración usan las cuentas `*@vjcloyalty.test` del proyecto de **desarrollo**. Nunca las apuntes a producción.

## Variables de entorno

Ver [.env.example](.env.example). `SUPABASE_SECRET_KEY` es solo de servidor y **nunca** debe llevar prefijo `NEXT_PUBLIC_`.

## Estructura

- `src/app` rutas · `src/components` UI · `src/modules` lógica por dominio · `src/lib` utilidades y clientes Supabase
- `supabase/migrations` esquema, RLS y funciones transaccionales
- `tests/unit`, `tests/rls` pruebas · `docs/` arquitectura, base de datos, seguridad y roadmap

## Estado

Ver [docs/ROADMAP.md](docs/ROADMAP.md) y [CHANGELOG.md](CHANGELOG.md).
