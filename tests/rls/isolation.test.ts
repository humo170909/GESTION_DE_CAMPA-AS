import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { anonClient, HAS_DB, loginAs, rows, uid } from "../helpers";

/**
 * Aislamiento entre negocios y límites por rol, contra el proyecto Supabase de desarrollo.
 * No modifican datos: todo intento de escritura debe ser rechazado o afectar 0 filas.
 */
describe.skipIf(!HAS_DB)("aislamiento y permisos (integración)", () => {
  let adminA: SupabaseClient, adminB: SupabaseClient, staffA: SupabaseClient;
  let clienteA: SupabaseClient, clienteB: SupabaseClient, superadmin: SupabaseClient;
  let bizA: string, bizB: string, progA: string, progB: string, cardA: string, cardB: string, brA: string, brB: string;

  beforeAll(async () => {
    [adminA, adminB, staffA, clienteA, clienteB, superadmin] = await Promise.all([
      loginAs("adminA"), loginAs("adminB"), loginAs("staffA"),
      loginAs("clienteA"), loginAs("clienteB"), loginAs("superadmin"),
    ]);
    bizA = (await rows<{ id: string }>(adminA.from("businesses").select("id").eq("slug", "cafe-aurora")))[0].id;
    bizB = (await rows<{ id: string }>(adminB.from("businesses").select("id").eq("slug", "barberia-el-corte")))[0].id;
    // Siempre filtrado por negocio: un mismo admin puede tener varios (p. ej. creados desde /negocio/nuevo).
    progA = (await rows<{ id: string }>(adminA.from("loyalty_programs").select("id").eq("business_id", bizA)))[0].id;
    progB = (await rows<{ id: string }>(adminB.from("loyalty_programs").select("id").eq("business_id", bizB)))[0].id;
    brA = (await rows<{ id: string }>(adminA.from("business_branches").select("id").eq("business_id", bizA)))[0].id;
    brB = (await rows<{ id: string }>(adminB.from("business_branches").select("id").eq("business_id", bizB)))[0].id;
    cardA = (await rows<{ id: string }>(clienteA.from("loyalty_cards").select("id").eq("business_id", bizA)))[0].id;
    cardB = (await rows<{ id: string }>(clienteB.from("loyalty_cards").select("id").eq("business_id", bizB)))[0].id;
  });

  describe("sin sesión", () => {
    it("el rol anónimo no lee ninguna tabla", async () => {
      const anon = anonClient();
      for (const t of ["businesses", "customers", "loyalty_cards", "loyalty_transactions", "qr_tokens", "audit_logs", "plans", "profiles"]) {
        const { data, error } = await anon.from(t).select("*").limit(1);
        expect(error, t).not.toBeNull();
        expect(data ?? []).toHaveLength(0);
      }
    });
    it("el rol anónimo no puede ejecutar funciones de operación", async () => {
      const anon = anonClient();
      for (const fn of ["apply_stamp", "redeem_reward", "issue_qr_token", "register_business", "add_customer", "set_business_status"]) {
        const { error } = await anon.rpc(fn, {});
        expect(error, fn).not.toBeNull();
      }
    });
    it("la info pública solo expone nombre, color y logo", async () => {
      const { data } = await anonClient().rpc("public_business_info", { p_slug: "cafe-aurora" });
      expect(Object.keys(data[0]).sort()).toEqual(["brand_color", "logo_path", "name"]);
    });
  });

  describe("lectura: cada quien ve solo lo suyo", () => {
    it("cada admin ve solo negocios donde es miembro, y nunca el del otro", async () => {
      for (const [client, own, other] of [[adminA, "cafe-aurora", "barberia-el-corte"], [adminB, "barberia-el-corte", "cafe-aurora"]] as const) {
        const visible = await rows<{ id: string; slug: string }>(client.from("businesses").select("id, slug"));
        const memberOf = (await rows<{ business_id: string }>(client.from("business_members").select("business_id"))).map((m) => m.business_id);
        expect(visible.map((b) => b.slug)).toContain(own);
        expect(visible.map((b) => b.slug)).not.toContain(other);
        // Todo lo visible debe ser un negocio donde tiene membresía (nada ajeno se cuela).
        for (const b of visible) expect(memberOf, b.slug).toContain(b.id);
      }
    });
    it("un admin no obtiene datos del otro negocio ni pidiéndolos por id", async () => {
      for (const t of ["customers", "rewards", "business_members", "business_branches", "loyalty_programs", "loyalty_transactions", "audit_logs", "subscriptions"]) {
        expect(await rows(adminA.from(t).select("id").eq("business_id", bizB)), `A→B ${t}`).toHaveLength(0);
        expect(await rows(adminB.from(t).select("id").eq("business_id", bizA)), `B→A ${t}`).toHaveLength(0);
      }
      expect(await rows(adminA.from("loyalty_cards").select("id").eq("id", cardB))).toHaveLength(0);
    });
    it("cada cliente ve solo sus tarjetas y su negocio", async () => {
      expect(await rows(clienteA.from("loyalty_cards").select("id").eq("id", cardB))).toHaveLength(0);
      const seen = (await rows<{ slug: string }>(clienteA.from("businesses").select("slug"))).map((r) => r.slug);
      expect(seen).toContain("cafe-aurora");
      expect(seen).not.toContain("barberia-el-corte");
    });
    it("un cliente no ve miembros, auditoría, suscripciones ni tokens", async () => {
      for (const t of ["business_members", "audit_logs", "subscriptions", "payment_records"]) {
        expect(await rows(clienteA.from(t).select("id")), t).toHaveLength(0);
      }
      expect((await clienteA.from("qr_tokens").select("*")).error).not.toBeNull();
    });
    it("el superadmin ve ambos negocios", async () => {
      const slugs = (await rows<{ slug: string }>(superadmin.from("businesses").select("slug"))).map((r) => r.slug);
      expect(slugs).toEqual(expect.arrayContaining(["cafe-aurora", "barberia-el-corte"]));
    });
  });

  describe("escritura cruzada rechazada", () => {
    it("un admin no crea premios ni clientes ni miembros en otro negocio", async () => {
      expect((await adminA.from("rewards").insert({ business_id: bizB, program_id: progB, name: "x", cost: 1 })).error).not.toBeNull();
      expect((await adminA.from("customers").insert({ business_id: bizB, full_name: "x" })).error).not.toBeNull();
      const me = (await rows<{ id: string }>(adminA.from("profiles").select("id")))[0].id;
      expect((await adminA.from("business_members").insert({ business_id: bizB, user_id: me, role: "admin" })).error).not.toBeNull();
    });
    it("un admin no edita ni borra datos de otro negocio (0 filas)", async () => {
      expect(await rows(adminA.from("rewards").update({ cost: 1 }).eq("business_id", bizB).select("id"))).toHaveLength(0);
      expect(await rows(adminA.from("customers").delete().eq("business_id", bizB).select("id"))).toHaveLength(0);
    });
    it("las claves foráneas compuestas impiden mezclar negocios", async () => {
      const r = await adminA.from("rewards").insert({ business_id: bizA, program_id: progB, name: "x", cost: 1 });
      expect(r.error?.code).toBe("23503");
      const me = (await rows<{ id: string }>(clienteA.from("profiles").select("id")))[0].id;
      const m = await adminA.from("business_members").insert({ business_id: bizA, user_id: me, branch_id: brB, role: "staff" });
      expect(m.error?.code).toBe("23503");
    });
  });

  describe("escalada de privilegios rechazada", () => {
    it("nadie se cambia platform_role", async () => {
      const me = (await rows<{ id: string }>(adminA.from("profiles").select("id")))[0].id;
      expect((await adminA.from("profiles").update({ platform_role: "superadmin" }).eq("id", me)).error).not.toBeNull();
    });
    it("un admin no cambia el estado de su negocio ni crea planes", async () => {
      expect((await adminA.from("businesses").update({ status: "suspended" }).eq("id", bizA)).error).not.toBeNull();
      expect((await adminA.from("plans").insert({ code: uid(), name: "x", price_cents: 0 })).error).not.toBeNull();
    });
    it("solo el superadmin cambia estado y plan (funciones)", async () => {
      expect((await adminA.rpc("set_business_status", { p_business: bizA, p_status: "suspended" })).error?.code).toBe("42501");
      expect((await adminA.rpc("set_business_plan", { p_business: bizA, p_plan_code: "pro" })).error?.code).toBe("42501");
      expect((await clienteA.rpc("set_business_status", { p_business: bizA, p_status: "suspended" })).error?.code).toBe("42501");
    });
    it("CONTROL POSITIVO: el superadmin SÍ puede cambiar estado y plan (mismo valor, sin efecto)", async () => {
      const biz = (await rows<{ status: string }>(superadmin.from("businesses").select("status").eq("id", bizA)))[0];
      expect((await superadmin.rpc("set_business_status", { p_business: bizA, p_status: biz.status })).error).toBeNull();
      const sub = (await rows<{ plans: { code: string } | { code: string }[] }>(
        superadmin.from("subscriptions").select("plans(code)").eq("business_id", bizA)))[0];
      const code = Array.isArray(sub.plans) ? sub.plans[0].code : sub.plans.code;
      expect((await superadmin.rpc("set_business_plan", { p_business: bizA, p_plan_code: code })).error).toBeNull();
    });
    it("el trabajador no crea premios, no edita el negocio y no se sube a admin", async () => {
      expect((await staffA.from("rewards").insert({ business_id: bizA, program_id: progA, name: "x", cost: 1 })).error).not.toBeNull();
      expect(await rows(staffA.from("businesses").update({ brand_color: "#000000" }).eq("id", bizA).select("id"))).toHaveLength(0);
      expect(await rows(staffA.from("business_members").update({ role: "admin" }).eq("business_id", bizA).select("id"))).toHaveLength(0);
    });
    it("el trabajador sí puede leer premios (permitido)", async () => {
      expect((await rows(staffA.from("rewards").select("id"))).length).toBeGreaterThan(0);
    });
  });

  describe("el ledger y los saldos no se tocan a mano", () => {
    it("un cliente no edita su saldo", async () => {
      expect((await clienteA.from("loyalty_cards").update({ balance: 999 }).eq("id", cardA)).error).not.toBeNull();
    });
    it("nadie inserta ni borra movimientos directamente", async () => {
      const ins = await adminA.from("loyalty_transactions").insert({
        business_id: bizA, card_id: cardA, type: "earn", amount: 999, idempotency_key: uid() + "-hack",
      });
      expect(ins.error).not.toBeNull();
      expect((await adminA.from("loyalty_transactions").delete().eq("business_id", bizA)).error).not.toBeNull();
      expect((await superadmin.from("loyalty_transactions").delete().eq("business_id", bizA)).error).not.toBeNull();
    });
  });

  describe("QR y operaciones cruzadas", () => {
    it("un cliente no puede pedir el QR de una tarjeta ajena", async () => {
      expect((await clienteA.rpc("issue_qr_token", { p_card_id: cardB })).error?.code).toBe("42501");
    });
    it("un token inventado se rechaza", async () => {
      const { error } = await adminA.rpc("apply_stamp", { p_token: "b".repeat(48), p_branch_id: brA, p_idempotency_key: uid() });
      expect(error?.message).toBe("Código inválido o vencido");
    });
    it("el QR de un negocio no sirve en otro (admin o staff ajeno)", async () => {
      const t1 = (await clienteA.rpc("issue_qr_token", { p_card_id: cardA })).data as string;
      expect((await adminB.rpc("apply_stamp", { p_token: t1, p_branch_id: brB, p_idempotency_key: uid() })).error?.code).toBe("42501");
      expect((await adminB.rpc("apply_stamp", { p_token: t1, p_branch_id: brA, p_idempotency_key: uid() })).error?.code).toBe("42501");
      const t2 = (await clienteB.rpc("issue_qr_token", { p_card_id: cardB })).data as string;
      expect((await adminA.rpc("apply_stamp", { p_token: t2, p_branch_id: brA, p_idempotency_key: uid() })).error?.code).toBe("42501");
    });
    it("un cliente no puede sumarse sellos a sí mismo", async () => {
      const t = (await clienteA.rpc("issue_qr_token", { p_card_id: cardA })).data as string;
      expect((await clienteA.rpc("apply_stamp", { p_token: t, p_branch_id: brA, p_idempotency_key: uid() })).error?.code).toBe("42501");
    });
    it("el trabajador no opera en una sucursal que no es suya", async () => {
      const t = (await clienteA.rpc("issue_qr_token", { p_card_id: cardA })).data as string;
      const { error } = await staffA.rpc("apply_stamp", { p_token: t, p_branch_id: brB, p_idempotency_key: uid() });
      expect(error?.message).toBe("Sucursal no permitida");
    });
    it("un rechazo NO consume el token (la transacción se revierte)", async () => {
      const t = (await clienteA.rpc("issue_qr_token", { p_card_id: cardA })).data as string;
      const first = await adminB.rpc("apply_stamp", { p_token: t, p_branch_id: brB, p_idempotency_key: uid() });
      const second = await adminB.rpc("apply_stamp", { p_token: t, p_branch_id: brB, p_idempotency_key: uid() });
      expect(first.error?.message).toBe("No autorizado");
      expect(second.error?.message).toBe("No autorizado"); // seguiría "inválido" si lo hubiera quemado
    });
  });

  describe("altas del panel", () => {
    it("solo miembros del propio negocio dan de alta clientes", async () => {
      for (const [who, c] of [["adminB", adminB], ["clienteA", clienteA]] as const) {
        const { error } = await c.rpc("add_customer", { p_slug: "cafe-aurora", p_full_name: "Intruso " + who });
        expect(error?.code, who).toBe("42501");
      }
      expect((await adminA.rpc("add_customer", { p_slug: "barberia-el-corte", p_full_name: "Intruso" })).error?.code).toBe("42501");
    });
    it("solo un admin agrega empleados, y solo de su negocio", async () => {
      const args = { p_slug: "cafe-aurora", p_email: "cliente1@vjcloyalty.test", p_role: "admin" };
      expect((await staffA.rpc("add_member_by_email", args)).error?.code).toBe("42501");
      expect((await adminB.rpc("add_member_by_email", args)).error?.code).toBe("42501");
      expect((await clienteA.rpc("add_member_by_email", args)).error?.code).toBe("42501");
    });
    it("no se puede asignar una sucursal de otro negocio", async () => {
      const { error } = await adminA.rpc("add_member_by_email", {
        p_slug: "cafe-aurora", p_email: "staff1@vjcloyalty.test", p_role: "staff", p_branch: brB,
      });
      expect(error?.message).toBe("Sucursal inválida");
    });
    it("un correo inexistente se informa sin crear nada", async () => {
      const { error } = await adminA.rpc("add_member_by_email", {
        p_slug: "cafe-aurora", p_email: "no-existe@vjcloyalty.test", p_role: "staff",
      });
      expect(error?.code).toBe("P0001");
    });
  });

  describe("logos (Storage)", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]);
    it("un admin no sube archivos a la carpeta de otro negocio", async () => {
      const { error } = await adminA.storage.from("logos").upload(`${bizB}/${uid()}.png`, png, { contentType: "image/png" });
      expect(error).not.toBeNull();
    });
    it("un trabajador o cliente no suben logos", async () => {
      expect((await staffA.storage.from("logos").upload(`${bizA}/${uid()}.png`, png, { contentType: "image/png" })).error).not.toBeNull();
      expect((await clienteA.storage.from("logos").upload(`${bizA}/${uid()}.png`, png, { contentType: "image/png" })).error).not.toBeNull();
    });
    it("CONTROL POSITIVO: el admin sube, el público lee y el admin borra su propio logo", async () => {
      const path = `${bizA}/${uid()}.png`;
      const up = await adminA.storage.from("logos").upload(path, png, { contentType: "image/png" });
      expect(up.error).toBeNull(); // si falla aquí, los rechazos de abajo no prueban nada
      const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/logos/${path}`);
      expect(res.status).toBe(200);
      const del = await adminA.storage.from("logos").remove([path]);
      expect(del.error).toBeNull();
      expect(del.data).toHaveLength(1); // sin política de lectura devolvería [] aunque no error
      // Se comprueba contra la LISTA, no contra la URL pública (la CDN puede cachearla).
      const names = ((await adminA.storage.from("logos").list(bizA)).data ?? []).map((f) => f.name);
      expect(names).not.toContain(path.split("/")[1]);
    });
    it("un admin no borra logos de otro negocio", async () => {
      const path = `${bizA}/${uid()}.png`;
      await adminA.storage.from("logos").upload(path, png, { contentType: "image/png" });
      try {
        const attempt = await adminB.storage.from("logos").remove([path]);
        expect(attempt.data ?? []).toHaveLength(0);
        const names = ((await adminA.storage.from("logos").list(bizA)).data ?? []).map((f) => f.name);
        expect(names).toContain(path.split("/")[1]); // sigue ahí
        expect(((await adminB.storage.from("logos").list(bizA)).data ?? [])).toHaveLength(0); // y B no lo ve
      } finally {
        await adminA.storage.from("logos").remove([path]);
      }
    });
    it("el bucket rechaza tipos que no son imagen", async () => {
      const { error } = await adminA.storage.from("logos").upload(`${bizA}/${uid()}.html`, new Blob(["<script>alert(1)</script>"]), { contentType: "text/html" });
      expect(error).not.toBeNull();
    });
  });
});
