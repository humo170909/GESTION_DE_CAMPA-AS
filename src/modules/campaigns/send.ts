"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { escapeHtml, emailConfigured, sendEmail } from "@/lib/email";
import { allowed } from "@/lib/rate-limit";
import { SLUG_RE } from "@/lib/slug";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { makeUnsubToken } from "@/lib/unsubscribe";
import { requireBusinessRole } from "@/modules/auth/guards";

const schema = z.object({ slug: z.string().regex(SLUG_RE), id: z.uuid() });
const BATCH = 50;

/**
 * Envía los mensajes en cola de UNA campaña. Solo admin del negocio.
 * Cada notificación se "reclama" con un UPDATE condicionado (pending→sent) antes de enviar,
 * así un doble clic o dos pestañas no mandan el mismo correo dos veces.
 */
export async function sendCampaignAction(fd: FormData): Promise<void> {
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return;
  const { slug, id } = parsed.data;

  await requireBusinessRole(slug, ["admin"]);
  if (!emailConfigured() || !process.env.SUPABASE_SECRET_KEY) return;
  if (!(await allowed([{ key: `send:${id}`, max: 20, windowSeconds: 3600 }]))) return;

  // La campaña debe ser de ESTE negocio (la lectura pasa por RLS con la sesión del admin).
  const supabase = await createClient();
  const { data: camp } = await supabase
    .from("campaigns").select("id, name, message, business_id, businesses(name, status)")
    .eq("id", id).maybeSingle();
  const biz = camp?.businesses as unknown as { name: string; status: string } | undefined;
  if (!camp || !biz || biz.status === "suspended") return;

  const admin = createAdminClient();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  const { data: pending } = await admin
    .from("notifications")
    .select("id, customer_id, customers(email, user_id, marketing_consent)")
    .eq("campaign_id", camp.id).eq("business_id", camp.business_id)
    .eq("channel", "email").eq("status", "pending").limit(BATCH);

  for (const n of pending ?? []) {
    const cu = n.customers as unknown as { email: string | null; user_id: string | null; marketing_consent: boolean } | null;

    // Reclamo atómico: si otro proceso ya lo tomó, no devuelve fila y se omite.
    const { data: claimed } = await admin
      .from("notifications").update({ status: "sent", sent_at: new Date().toISOString() })
      .eq("id", n.id).eq("status", "pending").select("id");
    if (!claimed?.length) continue;

    const fail = () => admin.from("notifications").update({ status: "failed", sent_at: null }).eq("id", n.id);

    // El consentimiento pudo retirarse después de encolar: se respeta.
    if (!cu?.marketing_consent) { await fail(); continue; }

    let to = cu.email;
    if (!to && cu.user_id) {
      const { data: u } = await admin.auth.admin.getUserById(cu.user_id);
      to = u.user?.email ?? null;
    }
    if (!to) { await fail(); continue; }

    const unsub = `${site}/baja?t=${encodeURIComponent(makeUnsubToken(n.customer_id))}`;
    const r = await sendEmail({
      to,
      subject: `${biz.name}: ${camp.name}`,
      text: `${camp.message}\n\n— ${biz.name}\nPara dejar de recibir promociones: ${unsub}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto">
        <h2>${escapeHtml(biz.name)}</h2>
        <p style="white-space:pre-line">${escapeHtml(camp.message)}</p>
        <hr><p style="font-size:12px;color:#666">Recibes este correo porque aceptaste promociones de ${escapeHtml(biz.name)}.
        <a href="${unsub}">Dejar de recibirlas</a></p></div>`,
      unsubscribeUrl: unsub,
    });
    if (!r.ok) await fail();
  }

  const { count } = await admin.from("notifications").select("id", { count: "exact", head: true })
    .eq("campaign_id", camp.id).eq("status", "pending");
  if (!count) await admin.from("campaigns").update({ status: "sent" }).eq("id", camp.id);

  revalidatePath(`/b/${slug}/admin/campanas`);
}
