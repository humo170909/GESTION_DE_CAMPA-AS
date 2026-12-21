"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/components/forms/types";
import { createClient } from "@/lib/supabase/server";
import { SLUG_RE } from "@/lib/slug";
import { requireBusinessRole } from "@/modules/auth/guards";

const createSchema = z.object({
  slug: z.string().regex(SLUG_RE),
  name: z.string().trim().min(2, "Nombre muy corto").max(80),
  message: z.string().trim().min(5, "El mensaje es muy corto").max(500, "Máximo 500 caracteres"),
});

export async function createCampaignAction(_p: FormState, fd: FormData): Promise<FormState> {
  const parsed = createSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { slug, name, message } = parsed.data;

  await requireBusinessRole(slug, ["admin"]);
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const { data: biz } = await supabase.from("businesses").select("id").eq("slug", slug).maybeSingle();
  if (!biz) return { error: "Negocio no encontrado" };

  const { error } = await supabase
    .from("campaigns")
    .insert({ business_id: biz.id, name, message, created_by: auth.user?.id });
  if (error) return { error: "No se pudo crear la campaña" };

  revalidatePath(`/b/${slug}/admin/campanas`);
  return { ok: "Campaña creada como borrador" };
}

const queueSchema = z.object({ slug: z.string().regex(SLUG_RE), id: z.uuid() });

/** Pone la campaña en cola. Quién puede y a quién se encola lo decide la función SQL queue_campaign. */
export async function queueCampaignAction(fd: FormData): Promise<void> {
  const parsed = queueSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return;
  const { slug, id } = parsed.data;

  await requireBusinessRole(slug, ["admin"]);
  const supabase = await createClient();
  await supabase.rpc("queue_campaign", { p_campaign: id });
  revalidatePath(`/b/${slug}/admin/campanas`);
}
