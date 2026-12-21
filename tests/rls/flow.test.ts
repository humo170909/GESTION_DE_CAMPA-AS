import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HAS_DB, loginAs, rows, uid } from "../helpers";

/**
 * Flujo completo de sellos y canje. MODIFICA datos de prueba (suma sellos, canjea un premio),
 * así que solo corre con  TEST_MUTATE=1  (npm run test:flow).
 * Pone el intervalo mínimo en 0 durante la prueba y lo RESTAURA al terminar.
 */
const RUN = HAS_DB && process.env.TEST_MUTATE === "1";

describe.skipIf(!RUN)("flujo de sellos y canje (modifica datos de prueba)", () => {
  let adminA: SupabaseClient, staffA: SupabaseClient, clienteA: SupabaseClient;
  let cardA: string, brA: string, ruleId: string, originalInterval: number, reward: { id: string; cost: number };

  const token = async () => ((await clienteA.rpc("issue_qr_token", { p_card_id: cardA })).data as string);
  const balance = async () => (await rows<{ balance: number }>(clienteA.from("loyalty_cards").select("balance").eq("id", cardA)))[0].balance;
  const stamp = async (c: SupabaseClient, t: string, key = uid()) => c.rpc("apply_stamp", { p_token: t, p_branch_id: brA, p_idempotency_key: key });

  beforeAll(async () => {
    [adminA, staffA, clienteA] = await Promise.all([loginAs("adminA"), loginAs("staffA"), loginAs("clienteA")]);
    // Todo acotado a Café Aurora: el admin puede tener otros negocios (p. ej. creados en /negocio/nuevo).
    const bizA = (await rows<{ id: string }>(adminA.from("businesses").select("id").eq("slug", "cafe-aurora")))[0].id;
    cardA = (await rows<{ id: string }>(clienteA.from("loyalty_cards").select("id").eq("business_id", bizA)))[0].id;
    brA = (await rows<{ id: string }>(adminA.from("business_branches").select("id").eq("business_id", bizA)))[0].id;
    const rule = (await rows<{ id: string; min_interval_minutes: number }>(
      adminA.from("loyalty_rules").select("id, min_interval_minutes").eq("business_id", bizA)))[0];
    ruleId = rule.id;
    originalInterval = rule.min_interval_minutes;
    await adminA.from("loyalty_rules").update({ min_interval_minutes: 0 }).eq("id", ruleId);
    reward = (await rows<{ id: string; cost: number }>(
      adminA.from("rewards").select("id, cost").eq("business_id", bizA).eq("active", true).order("cost")))[0];
  });

  afterAll(async () => {
    if (adminA && ruleId) await adminA.from("loyalty_rules").update({ min_interval_minutes: originalInterval }).eq("id", ruleId);
  });

  it("suma un sello y sube el saldo exactamente en 1", async () => {
    const before = await balance();
    const r = await stamp(adminA, await token());
    expect(r.error).toBeNull();
    expect(r.data.status).toBe("ok");
    expect(await balance()).toBe(before + 1);
  });

  it("un reintento con la misma clave no duplica", async () => {
    const t = await token();
    const key = uid();
    const before = await balance();
    const a = await stamp(adminA, t, key);
    const b = await stamp(adminA, t, key);
    expect(a.data.status).toBe("ok");
    expect(b.data.status).toBe("duplicate");
    expect(b.data.transaction_id).toBe(a.data.transaction_id);
    expect(await balance()).toBe(before + 1);
  });

  it("un token usado no se puede reutilizar con otra clave", async () => {
    const t = await token();
    expect((await stamp(adminA, t)).error).toBeNull();
    expect((await stamp(adminA, t)).error?.message).toBe("Código inválido o vencido");
  });

  it("dos escaneos simultáneos del MISMO token: solo uno gana", async () => {
    const t = await token();
    const before = await balance();
    const [x, y] = await Promise.all([stamp(adminA, t), stamp(staffA, t)]);
    const wins = [x, y].filter((r) => !r.error).length;
    expect(wins).toBe(1);
    expect(await balance()).toBe(before + 1);
  });

  it("dos reintentos simultáneos con la MISMA clave no duplican", async () => {
    const t = await token();
    const key = uid();
    const before = await balance();
    const [x, y] = await Promise.all([stamp(adminA, t, key), stamp(adminA, t, key)]);
    // Uno suma; el otro puede devolver 'duplicate' o un rechazo, pero el saldo sube UNA sola vez.
    expect([x, y].some((r) => r.data?.status === "ok")).toBe(true);
    expect(await balance()).toBe(before + 1);
  });

  it("respeta el intervalo mínimo entre sellos", async () => {
    await adminA.from("loyalty_rules").update({ min_interval_minutes: 60 }).eq("id", ruleId);
    try {
      expect((await stamp(adminA, await token())).error?.message).toBe("Demasiado pronto para otro sello");
    } finally {
      await adminA.from("loyalty_rules").update({ min_interval_minutes: 0 }).eq("id", ruleId);
    }
  });

  it("un trabajador puede sellar en su sucursal", async () => {
    const r = await stamp(staffA, await token());
    expect(r.error).toBeNull();
  });

  it("canje: rechaza saldo insuficiente y descuenta exactamente el costo", async () => {
    // Deja el saldo en 0 canjeando lo que haya, para probar el caso insuficiente.
    let guard = 0;
    while ((await balance()) >= reward.cost && guard++ < 20) {
      await adminA.rpc("redeem_reward", { p_token: await token(), p_reward_id: reward.id, p_branch_id: brA, p_idempotency_key: uid() });
    }
    const low = await adminA.rpc("redeem_reward", { p_token: await token(), p_reward_id: reward.id, p_branch_id: brA, p_idempotency_key: uid() });
    expect(low.error?.message).toBe("Saldo insuficiente");

    while ((await balance()) < reward.cost) expect((await stamp(adminA, await token())).error).toBeNull();
    const before = await balance();
    const key = uid();
    const t = await token();
    const ok = await adminA.rpc("redeem_reward", { p_token: t, p_reward_id: reward.id, p_branch_id: brA, p_idempotency_key: key });
    expect(ok.error).toBeNull();
    expect(await balance()).toBe(before - reward.cost);
    const again = await adminA.rpc("redeem_reward", { p_token: t, p_reward_id: reward.id, p_branch_id: brA, p_idempotency_key: key });
    expect(again.data.status).toBe("duplicate");
    expect(await balance()).toBe(before - reward.cost);
  });

  it("el libro cuadra: la suma de movimientos = saldo de la tarjeta", async () => {
    const txs = await rows<{ amount: number }>(clienteA.from("loyalty_transactions").select("amount").eq("card_id", cardA));
    expect(txs.reduce((s, t) => s + t.amount, 0)).toBe(await balance());
  });

  it("el libro no se puede alterar ni con el superadmin", async () => {
    const sa = await loginAs("superadmin");
    const { error } = await sa.from("loyalty_transactions").update({ amount: 999 }).eq("card_id", cardA);
    expect(error).not.toBeNull();
  });
});
