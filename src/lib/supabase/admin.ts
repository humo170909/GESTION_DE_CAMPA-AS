import "server-only";
import { createClient } from "@supabase/supabase-js";
import { requirePublicEnv } from "@/lib/env";

/**
 * Cliente con SERVICE ROLE: IGNORA RLS. Úsalo solo en tareas de sistema
 * (webhooks, cron, generación de passes), nunca para peticiones normales
 * de usuarios. `server-only` hace fallar el build si se importa desde el cliente.
 */
export function createAdminClient() {
  const env = requirePublicEnv();
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Falta SUPABASE_SECRET_KEY (solo servidor).");

  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, secret, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
