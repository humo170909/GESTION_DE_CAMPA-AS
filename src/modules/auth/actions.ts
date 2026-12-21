"use server";

import { redirect } from "next/navigation";
import { getPublicEnv } from "@/lib/env";
import { allowed, clientIp } from "@/lib/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { loginSchema, registerSchema, type AuthState } from "./schemas";
import { homeFor, loadContext } from "./session";

const NOT_CONFIGURED: AuthState = {
  error: "La base de datos aún no está conectada.",
};

export async function loginAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!getPublicEnv()) return NOT_CONFIGURED;

  const ip = await clientIp();
  const ok = await allowed([
    { key: `login:ip:${ip}`, max: 30, windowSeconds: 600 },
    { key: `login:email:${parsed.data.email.toLowerCase()}`, max: 8, windowSeconds: 600 },
  ]);
  if (!ok) return { error: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  // Mensaje genérico: no revelar si el correo existe.
  if (error || !data.user) return { error: "Correo o contraseña incorrectos" };

  // Destino opcional: solo rutas internas (evita redirecciones abiertas como //sitio.com).
  const next = String(formData.get("next") ?? "");
  // Rutas internas simples, o el mostrador con el código del QR (/b/<negocio>/staff?t=<hex>).
  if (/^\/(?!\/)[A-Za-z0-9\-_/]*$/.test(next) || /^\/b\/[a-z0-9-]+\/staff\?t=[0-9a-f]{32,128}$/i.test(next)) {
    redirect(next);
  }

  const ctx = await loadContext(supabase, data.user.id, data.user.email ?? null);
  redirect(homeFor(ctx));
}

export async function registerAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!getPublicEnv()) return NOT_CONFIGURED;

  const ok = await allowed([
    { key: `register:ip:${await clientIp()}`, max: 10, windowSeconds: 3600 },
  ]);
  if (!ok) return { error: "Demasiados registros desde esta red. Inténtalo más tarde." };

  const supabase = await createClient();
  const { email, password, fullName } = parsed.data;
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } },
  });
  if (error) return { error: "No se pudo crear la cuenta" };
  // Con "Confirm email" desactivado hay sesión inmediata.
  if (data.session) redirect("/c");
  return { ok: "Cuenta creada. Revisa tu correo para confirmarla." };
}

export async function logoutAction() {
  if (getPublicEnv()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
