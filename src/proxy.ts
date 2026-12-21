import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";

/**
 * Proxy (antes "middleware"). Hace dos cosas:
 *  1. Refresca la sesión de Supabase y reescribe las cookies.
 *  2. Añade cabeceras de seguridad básicas.
 * La autorización real NO vive aquí: cada página/acción vuelve a verificar,
 * y la base de datos aplica RLS.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

  const env = getPublicEnv();
  if (!env) return response; // Supabase aún sin configurar (Fase 1 inicial)

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Valida/refresca el token. No poner lógica entre createServerClient y esta llamada.
  const { data } = await supabase.auth.getClaims();

  // QR del cliente escaneado sin sesión: se va al login y, al entrar, vuelve al mostrador
  // CON el código (dura 90 s). Solo se conserva un código hexadecimal, nada más.
  const { pathname, searchParams } = request.nextUrl;
  const t = searchParams.get("t");
  if (!data?.claims && /^\/b\/[a-z0-9-]+\/staff$/.test(pathname) && t && /^[0-9a-f]{32,128}$/i.test(t)) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", `${pathname}?t=${t}`);
    return NextResponse.redirect(login);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
