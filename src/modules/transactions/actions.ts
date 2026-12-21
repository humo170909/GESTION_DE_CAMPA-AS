"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const base = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  token: z.string().trim().min(10).max(200),
  key: z.string().min(8).max(100),
});
const redeemSchema = base.extend({ rewardId: z.uuid() });

export type OpResult = { ok?: string; error?: string };
type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Los errores de negocio (P0001/42501) traen un mensaje pensado para el usuario. */
function friendly(error: { code?: string; message: string }, fallback: string) {
  return error.code === "P0001" || error.code === "42501" ? error.message : fallback;
}

/** Negocio y sucursal desde la que opera quien llama (la suya, o la primera activa). */
async function resolveContext(supabase: Supabase, slug: string) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Sesión expirada" } as const;

  const { data: biz } = await supabase.from("businesses").select("id").eq("slug", slug).maybeSingle();
  if (!biz) return { error: "Negocio no encontrado" } as const;

  const { data: member } = await supabase
    .from("business_members")
    .select("branch_id")
    .eq("business_id", biz.id)
    .eq("user_id", auth.user.id)
    .maybeSingle();

  let branchId = member?.branch_id ?? null;
  if (!branchId) {
    const { data: b } = await supabase
      .from("business_branches")
      .select("id")
      .eq("business_id", biz.id)
      .eq("active", true)
      .limit(1)
      .maybeSingle();
    branchId = b?.id ?? null;
  }
  if (!branchId) return { error: "No hay una sucursal activa" } as const;
  return { branchId } as const;
}

/**
 * Suma un sello. La decisión completa (sesión, rol, sucursal, reglas, idempotencia,
 * token de un solo uso) la toma la función SQL apply_stamp; aquí solo se valida la forma.
 */
export async function stampAction(input: unknown): Promise<OpResult> {
  const parsed = base.safeParse(input);
  if (!parsed.success) return { error: "Código no válido" };
  const { slug, token, key } = parsed.data;

  const supabase = await createClient();
  const ctx = await resolveContext(supabase, slug);
  if ("error" in ctx) return { error: ctx.error };

  const { data, error } = await supabase.rpc("apply_stamp", {
    p_token: token,
    p_branch_id: ctx.branchId,
    p_idempotency_key: key,
  });
  if (error) return { error: friendly(error, "No se pudo registrar el sello") };

  const res = data as { status: string; balance: number };
  return {
    ok: res.status === "duplicate"
      ? `Ya estaba registrado. Saldo: ${res.balance}`
      : `Sello sumado. Saldo: ${res.balance}`,
  };
}

/** Canjea un premio. Saldo, recompensa activa y un solo uso del código los valida redeem_reward. */
export async function redeemAction(input: unknown): Promise<OpResult> {
  const parsed = redeemSchema.safeParse(input);
  if (!parsed.success) return { error: "Datos no válidos" };
  const { slug, token, key, rewardId } = parsed.data;

  const supabase = await createClient();
  const ctx = await resolveContext(supabase, slug);
  if ("error" in ctx) return { error: ctx.error };

  const { data, error } = await supabase.rpc("redeem_reward", {
    p_token: token,
    p_reward_id: rewardId,
    p_branch_id: ctx.branchId,
    p_idempotency_key: key,
  });
  if (error) return { error: friendly(error, "No se pudo canjear el premio") };

  const res = data as { status: string; balance: number };
  return {
    ok: res.status === "duplicate"
      ? `Ya estaba canjeado. Saldo: ${res.balance}`
      : `Premio canjeado. Saldo restante: ${res.balance}`,
  };
}
