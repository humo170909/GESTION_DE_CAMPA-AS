import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
// Contraseña de las cuentas de PRUEBA: vive solo en .env.local (TEST_PASSWORD), nunca en el repositorio.
export const PASSWORD = process.env.TEST_PASSWORD ?? "";

/** Las pruebas de integración necesitan el proyecto Supabase de desarrollo con las cuentas de prueba. */
export const HAS_DB = Boolean(URL && KEY && PASSWORD);

export type UserKey =
  | "superadmin" | "adminA" | "adminB" | "staffA" | "clienteA" | "clienteB";

const EMAILS: Record<UserKey, string> = {
  superadmin: "superadmin@vjcloyalty.test",
  adminA: "admin@vjcloyalty.test",
  adminB: "admin2@vjcloyalty.test",
  staffA: "staff1@vjcloyalty.test",
  clienteA: "cliente1@vjcloyalty.test",
  clienteB: "cliente2@vjcloyalty.test",
};

/** Cliente de Supabase con la sesión REAL de un usuario (RLS aplica igual que en producción). */
export async function loginAs(who: UserKey): Promise<SupabaseClient> {
  const sb = createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await sb.auth.signInWithPassword({ email: EMAILS[who], password: PASSWORD });
  if (error) throw new Error(`No se pudo iniciar sesión como ${who}: ${error.message}`);
  return sb;
}

export function anonClient(): SupabaseClient {
  return createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Devuelve las filas o lanza si la consulta falló (para distinguir "0 filas" de "error"). */
export async function rows<T = Record<string, unknown>>(
  q: PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export const uid = () => `t-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
