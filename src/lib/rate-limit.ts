import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Límite de intentos respaldado por Postgres (función hit_rate_limit, solo service_role).
 * - Sin SUPABASE_SECRET_KEY en desarrollo: NO se limita (se avisa en consola).
 * - Sin SUPABASE_SECRET_KEY en producción: se DENIEGA (falla cerrado, nunca silencioso).
 * - Si la base falla en producción también se deniega; en desarrollo se permite.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (fwd || h.get("x-real-ip") || "unknown").slice(0, 64);
}

export type Limit = { key: string; max: number; windowSeconds: number };

export async function allowed(limits: Limit[]): Promise<boolean> {
  const prod = process.env.NODE_ENV === "production";
  if (!process.env.SUPABASE_SECRET_KEY) {
    if (!prod) console.warn("[rate-limit] SUPABASE_SECRET_KEY ausente: sin límite en desarrollo.");
    return !prod;
  }
  try {
    const admin = createAdminClient();
    for (const l of limits) {
      const { data, error } = await admin.rpc("hit_rate_limit", {
        p_key: l.key.slice(0, 200), p_max: l.max, p_window_seconds: l.windowSeconds,
      });
      if (error) throw error;
      if (data === false) return false;
    }
    return true;
  } catch (e) {
    console.error("[rate-limit] error", e);
    return !prod;
  }
}
