"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/components/forms/types";
import { createClient } from "@/lib/supabase/server";
import { SLUG_RE } from "@/lib/slug";

const base = z.object({
  businessName: z.string().trim().min(2, "Escribe el nombre del negocio").max(80),
  slug: z.string().trim().toLowerCase().min(3, "El enlace es muy corto").max(40).regex(SLUG_RE, "Solo letras, números y guiones"),
});
const withAccount = base.extend({
  fullName: z.string().trim().min(2, "Escribe tu nombre").max(80),
  email: z.email("Correo no válido"),
  password: z.string().min(8, "Mínimo 8 caracteres"),
});

/**
 * Alta de un negocio por su dueño. Si no tiene sesión, primero crea su cuenta.
 * El negocio, la membresía de admin, el plan de prueba y el programa inicial los crea register_business (SQL).
 */
export async function registerBusinessAction(_p: FormState, fd: FormData): Promise<FormState> {
  const raw = Object.fromEntries(fd);
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  let user = auth.user;

  const parsed = (user ? base : withAccount).safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const input = parsed.data as z.infer<typeof withAccount>;

  if (!user) {
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: { data: { full_name: input.fullName } },
    });
    if (error) return { error: "No se pudo crear la cuenta. Si ya tienes una, inicia sesión." };
    if (!data.session) {
      return { ok: "Cuenta creada. Confirma tu correo, inicia sesión y vuelve a esta página para crear tu negocio." };
    }
    user = data.user;
  }

  const { error } = await supabase.rpc("register_business", {
    p_name: input.businessName,
    p_slug: input.slug,
  });
  if (error) {
    if (error.code === "23505") return { error: "Ese enlace ya está en uso. Prueba con otro." };
    const safe = error.code === "P0001" || error.code === "42501";
    return { error: safe ? error.message : "No se pudo crear el negocio" };
  }
  redirect(`/b/${input.slug}/admin`);
}
