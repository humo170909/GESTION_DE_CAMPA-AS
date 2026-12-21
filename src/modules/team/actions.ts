"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/components/forms/types";
import { createClient } from "@/lib/supabase/server";
import { requireBusinessRole } from "@/modules/auth/guards";

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

const branchSchema = z.object({
  slug,
  name: z.string().trim().min(2, "Nombre muy corto").max(60),
  city: z.string().trim().max(60).optional(),
});

export async function createBranchAction(_p: FormState, fd: FormData): Promise<FormState> {
  const parsed = branchSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { slug: s, name, city } = parsed.data;

  await requireBusinessRole(s, ["admin"]);
  const supabase = await createClient();
  const { data: biz } = await supabase.from("businesses").select("id").eq("slug", s).maybeSingle();
  if (!biz) return { error: "Negocio no encontrado" };

  const { error } = await supabase
    .from("business_branches").insert({ business_id: biz.id, name, city: city || null });
  if (error) {
    return { error: error.code === "P0001" ? error.message : "No se pudo crear la sucursal" };
  }

  revalidatePath(`/b/${s}/admin/equipo`);
  return { ok: "Sucursal creada" };
}

const memberSchema = z.object({
  slug,
  email: z.email("Correo no válido"),
  role: z.enum(["admin", "staff"]),
  branch: z.union([z.uuid(), z.literal("")]).optional(),
});

export async function addMemberAction(_p: FormState, fd: FormData): Promise<FormState> {
  const parsed = memberSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { slug: s, email, role, branch } = parsed.data;

  await requireBusinessRole(s, ["admin"]);
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_member_by_email", {
    p_slug: s, p_email: email, p_role: role, p_branch: branch || null,
  });
  if (error) {
    const safe = error.code === "P0001" || error.code === "42501";
    return { error: safe ? error.message : "No se pudo agregar al empleado" };
  }
  revalidatePath(`/b/${s}/admin/equipo`);
  return { ok: "Empleado agregado" };
}
