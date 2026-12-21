import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HAS_DB, loginAs, rows, uid } from "../helpers";

/**
 * Consentimiento y cola de campañas. MODIFICA datos de prueba (crea y borra una campaña,
 * cambia y restaura el consentimiento), así que solo corre con TEST_MUTATE=1.
 */
const RUN = HAS_DB && process.env.TEST_MUTATE === "1";

describe.skipIf(!RUN)("marketing: consentimiento y cola (modifica datos de prueba)", () => {
  let adminA: SupabaseClient, adminB: SupabaseClient, clienteA: SupabaseClient, clienteB: SupabaseClient, staffA: SupabaseClient;
  let bizA: string, bizB: string, originalConsent: boolean;
  const campaignsToDelete: string[] = [];

  const newDraft = async (client = adminA, biz = bizA) => {
    const { data, error } = await client.from("campaigns").insert({ business_id: biz, name: "Prueba " + uid(), message: "Mensaje de prueba" }).select("id").single();
    expect(error).toBeNull();
    campaignsToDelete.push(data!.id);
    return data!.id as string;
  };

  beforeAll(async () => {
    [adminA, adminB, clienteA, clienteB, staffA] = await Promise.all([
      loginAs("adminA"), loginAs("adminB"), loginAs("clienteA"), loginAs("clienteB"), loginAs("staffA"),
    ]);
    bizA = (await rows<{ id: string }>(adminA.from("businesses").select("id").eq("slug", "cafe-aurora")))[0].id;
    bizB = (await rows<{ id: string }>(adminB.from("businesses").select("id").eq("slug", "barberia-el-corte")))[0].id;
    originalConsent = (await rows<{ marketing_consent: boolean }>(
      clienteA.from("customers").select("marketing_consent").eq("business_id", bizA)))[0].marketing_consent;
  });

  afterAll(async () => {
    for (const id of campaignsToDelete) await adminA.from("campaigns").delete().eq("id", id);
    await clienteA.rpc("set_marketing_consent", { p_slug: "cafe-aurora", p_value: originalConsent });
    // Si algún intento de forzar el consentimiento llegó a surtir efecto (permisos mal configurados),
    // se revierte aquí para no dejar datos contaminados. Con los permisos correctos esta línea no hace nada.
    await adminA.from("customers").update({ marketing_consent: false }).eq("business_id", bizA).is("user_id", null);
    await adminA.from("customers").delete().eq("business_id", bizA).in("full_name", ["Forzado", "Suplantado"]);
  });

  it("el consentimiento por defecto es NO (clientes dados de alta por el negocio)", async () => {
    const noAccount = await rows<{ marketing_consent: boolean }>(
      adminA.from("customers").select("marketing_consent").eq("business_id", bizA).is("user_id", null));
    for (const c of noAccount) expect(c.marketing_consent).toBe(false);
  });

  it("un cliente cambia SU consentimiento (y solo el suyo)", async () => {
    const otherBefore = (await rows<{ marketing_consent: boolean }>(
      clienteB.from("customers").select("marketing_consent").eq("business_id", bizB)))[0].marketing_consent;
    expect((await clienteA.rpc("set_marketing_consent", { p_slug: "cafe-aurora", p_value: true })).error).toBeNull();
    const mine = (await rows<{ marketing_consent: boolean }>(clienteA.from("customers").select("marketing_consent").eq("business_id", bizA)))[0];
    expect(mine.marketing_consent).toBe(true);
    const otherAfter = (await rows<{ marketing_consent: boolean }>(
      clienteB.from("customers").select("marketing_consent").eq("business_id", bizB)))[0].marketing_consent;
    expect(otherAfter).toBe(otherBefore);
  });

  it("no se puede dar consentimiento en un negocio donde no eres cliente", async () => {
    const { error } = await clienteA.rpc("set_marketing_consent", { p_slug: "barberia-el-corte", p_value: true });
    expect(error?.code).toBe("P0001");
  });

  it("un admin o staff NO puede forzar el consentimiento de un cliente (ni por función ni por tabla)", async () => {
    const target = (await rows<{ id: string }>(adminA.from("customers").select("id").eq("business_id", bizA).is("user_id", null)))[0];

    // Por función: solo toca registros con user_id = quien llama; el admin no es cliente de su negocio.
    expect((await adminA.rpc("set_marketing_consent", { p_slug: "cafe-aurora", p_value: true })).error?.code).toBe("P0001");

    // Por tabla: el permiso de UPDATE no incluye la columna → error de permisos (no "0 filas").
    expect((await adminA.from("customers").update({ marketing_consent: true }).eq("id", target.id)).error).not.toBeNull();
    expect((await staffA.from("customers").update({ marketing_consent: true }).eq("id", target.id)).error).not.toBeNull();

    // Al INSERTAR tampoco pueden marcar el consentimiento ni asignar una cuenta ajena.
    const consent = await adminA.from("customers").insert({ business_id: bizA, full_name: "Forzado", marketing_consent: true });
    expect(consent.error).not.toBeNull();
    const victim = (await rows<{ id: string }>(clienteB.from("profiles").select("id")))[0].id;
    const spoof = await adminA.from("customers").insert({ business_id: bizA, full_name: "Suplantado", user_id: victim });
    expect(spoof.error).not.toBeNull();

    // CONTROL POSITIVO: lo permitido sigue funcionando (datos de contacto) y el consentimiento no cambió.
    const ok = await adminA.from("customers").update({ phone: "55 0000 0000" }).eq("id", target.id).select("marketing_consent");
    expect(ok.error).toBeNull();
    expect(ok.data?.[0].marketing_consent).toBe(false);
  });

  it("solo el admin del negocio pone una campaña en cola", async () => {
    const id = await newDraft();
    for (const [who, c] of [["adminB", adminB], ["clienteA", clienteA], ["staffA", staffA]] as const) {
      const { error } = await c.rpc("queue_campaign", { p_campaign: id });
      expect(error?.code, who).toBe("42501");
    }
    expect((await rows(adminA.from("notifications").select("id").eq("campaign_id", id)))).toHaveLength(0);
  });

  it("un admin no crea campañas en otro negocio ni ve las ajenas", async () => {
    const { error } = await adminA.from("campaigns").insert({ business_id: bizB, name: "x", message: "hack hack" });
    expect(error).not.toBeNull();
    const id = await newDraft();
    expect(await rows(adminB.from("campaigns").select("id").eq("id", id))).toHaveLength(0);
  });

  it("solo se encola a quien dio consentimiento y tiene correo; nunca a los demás", async () => {
    await clienteA.rpc("set_marketing_consent", { p_slug: "cafe-aurora", p_value: true });
    const id = await newDraft();
    const { data: n, error } = await adminA.rpc("queue_campaign", { p_campaign: id });
    expect(error).toBeNull();

    const queued = await rows<{ customer_id: string; status: string; channel: string }>(
      adminA.from("notifications").select("customer_id, status, channel").eq("campaign_id", id));
    expect(queued).toHaveLength(n as number);
    expect(queued.length).toBeGreaterThan(0);

    const consenting = new Set((await rows<{ id: string }>(
      adminA.from("customers").select("id").eq("business_id", bizA).eq("marketing_consent", true))).map((c) => c.id));
    for (const q of queued) {
      expect(consenting.has(q.customer_id)).toBe(true);
      expect(q.status).toBe("pending"); // nada se "envía": queda en cola
      expect(q.channel).toBe("email");
    }
    const all = await rows<{ id: string; marketing_consent: boolean }>(adminA.from("customers").select("id, marketing_consent").eq("business_id", bizA));
    const queuedIds = new Set(queued.map((q) => q.customer_id));
    for (const c of all.filter((c) => !c.marketing_consent)) expect(queuedIds.has(c.id), "sin consentimiento").toBe(false);

    const camp = (await rows<{ status: string }>(adminA.from("campaigns").select("status").eq("id", id)))[0];
    expect(camp.status).toBe("scheduled");
  });

  it("no se puede poner en cola dos veces (sin duplicar mensajes)", async () => {
    const id = await newDraft();
    expect((await adminA.rpc("queue_campaign", { p_campaign: id })).error).toBeNull();
    const before = (await rows(adminA.from("notifications").select("id").eq("campaign_id", id))).length;
    const again = await adminA.rpc("queue_campaign", { p_campaign: id });
    expect(again.error?.message).toBe("La campaña ya fue puesta en cola");
    expect((await rows(adminA.from("notifications").select("id").eq("campaign_id", id))).length).toBe(before);
  });

  it("dos 'poner en cola' simultáneos: solo uno gana y no hay duplicados", async () => {
    const id = await newDraft();
    const [x, y] = await Promise.all([adminA.rpc("queue_campaign", { p_campaign: id }), adminA.rpc("queue_campaign", { p_campaign: id })]);
    expect([x, y].filter((r) => !r.error)).toHaveLength(1);
    const notif = await rows<{ customer_id: string }>(adminA.from("notifications").select("customer_id").eq("campaign_id", id));
    expect(new Set(notif.map((n) => n.customer_id)).size).toBe(notif.length);
  });

  it("quien retiró el consentimiento queda fuera de las campañas siguientes", async () => {
    await clienteA.rpc("set_marketing_consent", { p_slug: "cafe-aurora", p_value: false });
    const mineId = (await rows<{ id: string }>(clienteA.from("customers").select("id").eq("business_id", bizA)))[0].id;
    const id = await newDraft();
    await adminA.rpc("queue_campaign", { p_campaign: id });
    const hit = await rows(adminA.from("notifications").select("id").eq("campaign_id", id).eq("customer_id", mineId));
    expect(hit).toHaveLength(0);
  });

  it("cada cliente ve solo sus propias notificaciones; el otro negocio, ninguna", async () => {
    await clienteA.rpc("set_marketing_consent", { p_slug: "cafe-aurora", p_value: true });
    const id = await newDraft();
    await adminA.rpc("queue_campaign", { p_campaign: id });
    const mineId = (await rows<{ id: string }>(clienteA.from("customers").select("id").eq("business_id", bizA)))[0].id;
    const mine = await rows<{ customer_id: string }>(clienteA.from("notifications").select("customer_id").eq("campaign_id", id));
    expect(mine.length).toBeGreaterThan(0); // control positivo: sí ve la suya
    for (const n of mine) expect(n.customer_id).toBe(mineId);

    // clienteB también es cliente de A (reclamó su tarjeta) pero NO consintió: no debe ver la de clienteA.
    const theirs = await rows<{ customer_id: string }>(clienteB.from("notifications").select("customer_id").eq("campaign_id", id));
    expect(theirs.map((n) => n.customer_id)).not.toContain(mineId);

    expect(await rows(adminB.from("notifications").select("id").eq("campaign_id", id))).toHaveLength(0);
  });
});
