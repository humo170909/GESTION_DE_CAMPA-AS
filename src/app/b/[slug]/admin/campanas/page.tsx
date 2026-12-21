import { Badge, Button, Card, PageHeader, Table } from "@/components/ui/primitives";
import { SimpleForm } from "@/components/forms/SimpleForm";
import { createClient } from "@/lib/supabase/server";
import { getBusinessOrNotFound } from "@/modules/businesses/queries";
import { createCampaignAction, queueCampaignAction } from "@/modules/campaigns/actions";
import { sendCampaignAction } from "@/modules/campaigns/send";
import { emailConfigured } from "@/lib/email";

type Row = {
  id: string;
  name: string;
  message: string;
  status: "draft" | "scheduled" | "sent";
  created_at: string;
  notifications: { status: "pending" | "sent" | "failed" }[];
};
const count = (c: Row) => {
  const t = c.notifications.length, s = c.notifications.filter((n) => n.status === "sent").length;
  const f = c.notifications.filter((n) => n.status === "failed").length;
  return `${s}/${t} enviados` + (f ? `, ${f} fallidos` : "");
};
const label = { draft: "Borrador", scheduled: "En cola", sent: "Enviada" } as const;
const tone = { draft: "amber", scheduled: "blue", sent: "green" } as const;

export default async function CampanasPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const biz = await getBusinessOrNotFound(slug);
  const supabase = await createClient();

  const [{ data }, { count: consenting }] = await Promise.all([
    supabase
      .from("campaigns")
      .select("id, name, message, status, created_at, notifications(status)")
      .eq("business_id", biz.id)
      .order("created_at", { ascending: false }),
    supabase.from("customers").select("id", { count: "exact", head: true })
      .eq("business_id", biz.id).eq("marketing_consent", true),
  ]);
  const rows = (data ?? []) as unknown as Row[];
  const mail = emailConfigured();

  return (
    <>
      <PageHeader title="Campañas" subtitle="Comunica promociones a clientes que aceptaron recibirlas" />

      <Card className="mb-6">
        <p className="text-sm text-brand-800">
          Clientes que aceptaron promociones: <strong>{consenting ?? 0}</strong>. Solo a ellos se les encola un mensaje;
          cada cliente puede cambiarlo desde su tarjeta.
        </p>
        {!mail && (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            El correo no est� configurado (falta RESEND_API_KEY): los mensajes quedan �En cola� y no se env�an.
          </p>
        )}
      </Card>

      <SimpleForm
        title="Nueva campaña"
        action={createCampaignAction}
        hidden={{ slug }}
        submitLabel="Guardar borrador"
        fields={[
          { name: "name", label: "Nombre interno", required: true, placeholder: "Promo de diciembre" },
          { name: "message", label: "Mensaje para tus clientes", required: true, placeholder: "Esta semana, café doble por la compra de un pan." },
        ]}
      />

      {rows.length === 0 ? (
        <p className="text-sm text-slate-blue">Aún no hay campañas.</p>
      ) : (
        <Table
          head={["Campaña", "Mensaje", "Estado", "Destinatarios", ""]}
          rows={rows.map((c) => [
            c.name,
            <span key={`m-${c.id}`} className="line-clamp-2 max-w-xs">{c.message}</span>,
            <Badge key={`s-${c.id}`} tone={tone[c.status]}>{label[c.status]}</Badge>,
            c.status === "draft" ? "—" : count(c),
            c.status === "draft" ? (
              <form key={`q-${c.id}`} action={queueCampaignAction}>
                <input type="hidden" name="slug" value={slug} />
                <input type="hidden" name="id" value={c.id} />
                <Button type="submit" variant="outline" className="!px-3 !py-1.5">Poner en cola</Button>
              </form>
            ) : c.status === "scheduled" && mail ? (
              <form key={`e-${c.id}`} action={sendCampaignAction}>
                <input type="hidden" name="slug" value={slug} />
                <input type="hidden" name="id" value={c.id} />
                <Button type="submit" className="!px-3 !py-1.5">Enviar ahora</Button>
              </form>
            ) : "",
          ])}
        />
      )}
    </>
  );
}

