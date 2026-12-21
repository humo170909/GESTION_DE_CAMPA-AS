"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireBusinessRole } from "@/modules/auth/guards";

const slugRe = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const base = z.object({
  slug: z.string().regex(slugRe),
  fullName: z.string().trim().min(2, "Escribe tu nombre").max(80),
  phone: z
    .string()
    .trim()
    .max(20)
    .regex(/^[0-9+()\-\s]*$/, "Teléfono no válido")
    .optional(),
});
const withAccount = base.extend({
  email: z.email("Correo no válido"),
  password: z.string().min(8, "Mínimo 8 caracteres"),
});

export type JoinState = { error?: string; ok?: string };

const addSchema = base.extend({ email: z.union([z.email("Correo no válido"), z.literal("")]).optional() });

/** Alta de un cliente por parte del negocio (admin o staff). La reglas y el límite del plan las aplica SQL. */
export async function addCustomerAction(_p: JoinState, fd: FormData): Promise<JoinState> {
  const parsed = addSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { slug, fullName, phone, email } = parsed.data;

  await requireBusinessRole(slug, ["admin", "staff"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_customer", {
    p_slug: slug, p_full_name: fullName, p_phone: phone || null, p_email: email || null,
  });
  if (error) {
    const safe = error.code === "P0001" || error.code === "42501";
    return { error: safe ? error.message : "No se pudo agregar al cliente" };
  }
  revalidatePath(`/b/${slug}/admin/clientes`);
  return { ok: "Cliente agregado" };
}

/**
 * Inscribe a la persona en un negocio y le crea su tarjeta.
 * Si no tiene sesión, primero crea la cuenta. La inscripción la hace join_business (SQL).
 */
export async function joinAction(_prev: JoinState, formData: FormData): Promise<JoinState> {
  const raw = Object.fromEntries(formData);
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
      return { ok: "Cuenta creada. Confirma tu correo y vuelve a abrir este enlace para obtener tu tarjeta." };
    }
    user = data.user;
  }

  const { error } = await supabase.rpc("join_business", {
    p_slug: input.slug,
    p_full_name: input.fullName,
    p_phone: input.phone || null,
  });
  if (error) {
    const safe = error.code === "P0001" || error.code === "42501";
    return { error: safe ? error.message : "No se pudo crear tu tarjeta" };
  }
  // Consentimiento: solo si el cliente marcó la casilla (nunca activado por defecto).
  if (raw.marketing === "on") {
    await supabase.rpc("set_marketing_consent", { p_slug: input.slug, p_value: true });
  }
  redirect("/c");
}
