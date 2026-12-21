# Arquitectura

- **Frontend/Backend:** Next.js 16 (App Router). Server Components para lectura, Server Actions para formularios, Route Handlers para endpoints externos (scan, wallet, webhooks).
- **Capas por módulo:** `UI → actions/route → service (reglas) → repository (consultas)`. Cada módulo vive en `src/modules/<dominio>`.
- **Datos:** Supabase (Auth, PostgreSQL, Storage). Las peticiones de usuario usan su sesión, por lo que RLS siempre aplica. `service_role` solo en `src/lib/supabase/admin.ts` (`server-only`).
- **Proxy:** `src/proxy.ts` refresca sesión y añade cabeceras. La autorización real está en cada página/acción y en RLS.
- **Rutas:** `/` landing · `/login` `/registro` · `/superadmin` · `/b/[slug]/admin` · `/b/[slug]/staff` · `/c` (cliente).

## Estado
Las pantallas usan datos de demostración (`src/lib/demo-data.ts`) hasta conectar Supabase. Wallet (Apple/Google) NO está implementado: requiere credenciales oficiales.
