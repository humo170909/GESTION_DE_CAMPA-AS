"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/components/forms/types";
import { createClient } from "@/lib/supabase/server";
import { SLUG_RE } from "@/lib/slug";
import { requireBusinessRole } from "@/modules/auth/guards";

const MAX_LOGO = 1024 * 1024; // 1 MB (el bucket también lo limita)

/** Detecta el tipo REAL por los primeros bytes; no se confía en el nombre ni en el tipo declarado. */
function detectImage(b: Uint8Array): { ext: string; mime: string } | null {
  if (b.length > 12) {
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: "png", mime: "image/png" };
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
    const riff = String.fromCharCode(b[0], b[1], b[2], b[3]);
    const webp = String.fromCharCode(b[8], b[9], b[10], b[11]);
    if (riff === "RIFF" && webp === "WEBP") return { ext: "webp", mime: "image/webp" };
  }
  return null;
}

const schema = z.object({
  slug: z.string().regex(SLUG_RE),
  name: z.string().trim().min(2, "Nombre muy corto").max(60),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color no válido"),
  goal: z.coerce.number().int().min(4, "Mínimo 4 sellos").max(12, "Máximo 12 sellos"),
});

export async function saveCardDesignAction(_p: FormState, fd: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { slug, name, color, goal } = parsed.data;

  await requireBusinessRole(slug, ["admin"]);
  const supabase = await createClient();
  const { data: biz } = await supabase.from("businesses").select("id, logo_path").eq("slug", slug).maybeSingle();
  if (!biz) return { error: "Negocio no encontrado" };

  let logoPath: string | undefined;
  const file = fd.get("logo");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_LOGO) return { error: "El logo pesa más de 1 MB" };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const kind = detectImage(bytes);
    if (!kind) return { error: "El logo debe ser PNG, JPG o WEBP" };

    logoPath = `${biz.id}/logo-${Date.now()}.${kind.ext}`;
    const { error: upErr } = await supabase.storage
      .from("logos")
      .upload(logoPath, bytes, { contentType: kind.mime, upsert: false });
    if (upErr) return { error: "No se pudo subir el logo" };
  }

  const { data: updated, error } = await supabase
    .from("businesses")
    .update({ name, brand_color: color, ...(logoPath ? { logo_path: logoPath } : {}) })
    .eq("id", biz.id)
    .select("id");
  if (error || !updated?.length) {
    // No dejar un archivo huérfano si no se pudo enlazar al negocio.
    if (logoPath) await supabase.storage.from("logos").remove([logoPath]);
    return { error: "No se pudo guardar el diseño" };
  }
  // Logo reemplazado: se borra el anterior (mejor esfuerzo; un fallo aquí no invalida el guardado).
  if (logoPath && biz.logo_path && biz.logo_path !== logoPath) {
    await supabase.storage.from("logos").remove([biz.logo_path]);
  }

  const { error: gErr } = await supabase
    .from("loyalty_programs").update({ goal }).eq("business_id", biz.id).eq("active", true);
  if (gErr) return { error: "Se guardó el diseño, pero no la meta de sellos" };

  revalidatePath(`/b/${slug}/admin`, "layout");
  return { ok: "Diseño guardado" };
}
