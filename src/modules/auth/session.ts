import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export type Membership = {
  role: "admin" | "staff";
  branchId: string | null;
  business: { id: string; slug: string; name: string };
};

export type SessionContext = {
  userId: string;
  email: string | null;
  fullName: string | null;
  isSuperadmin: boolean;
  memberships: Membership[];
};

/** Carga rol de plataforma y membresías. Todo pasa por RLS con la sesión del usuario. */
export async function loadContext(
  supabase: SupabaseClient,
  userId: string,
  email: string | null,
): Promise<SessionContext> {
  const [profile, members] = await Promise.all([
    supabase.from("profiles").select("full_name, platform_role").eq("id", userId).maybeSingle(),
    supabase
      .from("business_members")
      .select("role, branch_id, business:businesses(id, slug, name)")
      .eq("user_id", userId)
      .eq("active", true),
  ]);

  const memberships: Membership[] = (members.data ?? []).flatMap((m) => {
    const b = Array.isArray(m.business) ? m.business[0] : m.business;
    return b
      ? [{ role: m.role as Membership["role"], branchId: m.branch_id, business: b }]
      : [];
  });

  return {
    userId,
    email,
    fullName: profile.data?.full_name ?? null,
    isSuperadmin: profile.data?.platform_role === "superadmin",
    memberships,
  };
}

/** Usuario autenticado (verificado con el servidor de Auth) o null. */
export async function getSessionContext(): Promise<SessionContext | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  return loadContext(supabase, data.user.id, data.user.email ?? null);
}

/** Página de inicio según el rol más alto del usuario. */
export function homeFor(ctx: SessionContext): string {
  if (ctx.isSuperadmin) return "/superadmin";
  const admin = ctx.memberships.find((m) => m.role === "admin");
  if (admin) return `/b/${admin.business.slug}/admin`;
  const staff = ctx.memberships.find((m) => m.role === "staff");
  if (staff) return `/b/${staff.business.slug}/staff`;
  return "/c";
}
