import "server-only";
import { redirect } from "next/navigation";
import { getPublicEnv } from "@/lib/env";
import { getSessionContext, homeFor, type SessionContext } from "./session";

/**
 * Guardas de acceso para layouts y páginas. Redirigen; nunca devuelven si no hay permiso.
 * Son una comodidad de navegación: la barrera real son las políticas RLS de la base de datos.
 */
async function sessionOrLogin(): Promise<SessionContext> {
  if (!getPublicEnv()) redirect("/login");
  const ctx = await getSessionContext();
  if (!ctx) redirect("/login");
  return ctx;
}

export async function requireUser() {
  return sessionOrLogin();
}

export async function requireSuperadmin() {
  const ctx = await sessionOrLogin();
  if (!ctx.isSuperadmin) redirect(homeFor(ctx));
  return ctx;
}

export async function requireBusinessRole(slug: string, roles: ("admin" | "staff")[]) {
  const ctx = await sessionOrLogin();
  if (ctx.isSuperadmin) return { ctx, membership: null };
  const membership = ctx.memberships.find(
    (m) => m.business.slug === slug && roles.includes(m.role),
  );
  if (!membership) redirect(homeFor(ctx));
  return { ctx, membership };
}
