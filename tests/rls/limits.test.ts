import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HAS_DB, loginAs, rows, uid } from "../helpers";

/** Límite de sucursales por plan. MODIFICA datos de prueba (plan y sucursales), solo con TEST_MUTATE=1. */
const RUN = HAS_DB && process.env.TEST_MUTATE === "1";

describe.skipIf(!RUN)("plan: límite de sucursales (modifica datos de prueba)", () => {
  let sa: SupabaseClient, adminA: SupabaseClient;
  let bizA: string, originalPlan: string;
  const created: string[] = [];

  const add = (name = "Lim " + uid()) =>
    adminA.from("business_branches").insert({ business_id: bizA, name }).select("id").single();

  const currentPlan = async () => {
    const r = (await rows(
      adminA.from("subscriptions").select("plans(code)").eq("business_id", bizA))) as unknown as
      { plans: { code: string } | { code: string }[] }[];
    const p = r[0].plans;
    return Array.isArray(p) ? p[0].code : p.code;
  };

  beforeAll(async () => {
    [sa, adminA] = await Promise.all([loginAs("superadmin"), loginAs("adminA")]);
    bizA = (await rows<{ id: string }>(adminA.from("businesses").select("id").eq("slug", "cafe-aurora")))[0].id;
    originalPlan = await currentPlan();
  });

  afterAll(async () => {
    for (const id of created) await adminA.from("business_branches").delete().eq("id", id);
    await sa.rpc("set_business_plan", { p_business: bizA, p_plan_code: originalPlan });
  });

  it("en plan básico no se pueden crear más sucursales que las del plan", async () => {
    expect((await sa.rpc("set_business_plan", { p_business: bizA, p_plan_code: "basic" })).error).toBeNull();
    const existing = (await rows(adminA.from("business_branches").select("id").eq("business_id", bizA))).length;
    if (existing >= 1) {
      const { error } = await add();
      expect(error?.message).toMatch(/plan permite/i);
    } else {
      expect((await add()).error).toBeNull();
      const { error } = await add();
      expect(error?.message).toMatch(/plan permite/i);
    }
  });

  it("al subir a Pro se pueden crear más, hasta su propio límite", async () => {
    expect((await sa.rpc("set_business_plan", { p_business: bizA, p_plan_code: "pro" })).error).toBeNull();
    const { data, error } = await add();
    expect(error).toBeNull();
    created.push(data!.id);
  });

  it("un staff no puede crear sucursales aunque haya cupo", async () => {
    const staff = await loginAs("staffA");
    const { error } = await staff.from("business_branches").insert({ business_id: bizA, name: "Staff " + uid() });
    expect(error).not.toBeNull();
  });
});
