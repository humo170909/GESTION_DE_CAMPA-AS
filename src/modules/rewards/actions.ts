"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/components/forms/types";
import { createClient } from "@/lib/supabase/server";
import { requireBusinessRole } from "@/modules/auth/guards";

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

const createSchema = z.object({
  slug,
  name: z.string().trim().min(2, "Nombre muy corto").max(60),
  cost: z.coerce.number().int("Debe ser un número entero").min(1).max(1000),
});

export async function createRewardAction(_p: FormState, fd: FormData): Promise<FormState> {
  const parsed = createSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { slug: s, name, cost } = parsed.data;

  await requireBusinessRole(s, ["admin"]);
  const supabase = await createClient();

  const { data: biz } = await supabase.from("businesses").select("id").eq("slug", s).maybeSingle();
  if (!biz) return { error: "Negocio no encontrado" };
  const { data: prog } = await supabase
    .from("loyalty_programs").select("id").eq("business_id", biz.id).eq("active", true).limit(1).maybeSingle();
  if (!prog) return { error: "El negocio no tiene un programa activo" };

  const { error } = await supabase
    .from("rewards").insert({ business_id: biz.id, program_id: prog.id, name, cost });
  if (error) return { error: "No se pudo crear el premio" };

  revalidatePath(`/b/${s}/admin/recompensas`);
  return { ok: "Premio creado" };
}

const toggleSchema = z.object({ slug, id: z.uuid(), active: z.enum(["true", "false"]) });

export async function toggleRewardAction(fd: FormData): Promise<void> {
  const parsed = toggleSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return;
  const { slug: s, id, active } = parsed.data;

  await requireBusinessRole(s, ["admin"]);
  const supabase = await createClient();
  await supabase.from("rewards").update({ active: active === "true" }).eq("id", id);
  revalidatePath(`/b/${s}/admin/recompensas`);
}
