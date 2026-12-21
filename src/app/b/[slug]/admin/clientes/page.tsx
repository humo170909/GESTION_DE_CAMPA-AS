import { Card, PageHeader, Table } from "@/components/ui/primitives";
import { SimpleForm } from "@/components/forms/SimpleForm";
import { createClient } from "@/lib/supabase/server";
import { getBusinessOrNotFound } from "@/modules/businesses/queries";
import { addCustomerAction } from "@/modules/customers/actions";

type Row = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  user_id: string | null;
  created_at: string;
  loyalty_cards: { balance: number }[];
};

export default async function ClientesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const biz = await getBusinessOrNotFound(slug);
  const supabase = await createClient();
  const { data } = await supabase
    .from("customers")
    .select("id, full_name, phone, email, user_id, created_at, loyalty_cards(balance)")
    .eq("business_id", biz.id)
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as unknown as Row[];

  return (
    <>
      <PageHeader title="Clientes" subtitle="Personas inscritas en tu programa" />

      <Card className="mb-6">
        <h2 className="mb-1 font-medium text-brand-900">Enlace de inscripción</h2>
        <p className="text-sm text-slate-blue">
          Comparte este enlace (o ponlo en un QR en tu mostrador) para que tus clientes se inscriban solos:
        </p>
        <p className="mt-2 break-all rounded-lg bg-brand-100 px-3 py-2 font-mono text-sm text-brand-800">
          /join/{biz.slug}
        </p>
      </Card>

      <SimpleForm
        title="Agregar cliente"
        action={addCustomerAction}
        hidden={{ slug }}
        submitLabel="Agregar"
        fields={[
          { name: "fullName", label: "Nombre completo", required: true },
          { name: "phone", label: "Teléfono (opcional)", type: "tel" },
          { name: "email", label: "Correo (opcional)", type: "email", placeholder: "Para que reclame su tarjeta" },
        ]}
      />

      {rows.length === 0 ? (
        <p className="text-sm text-slate-blue">Aún no hay clientes inscritos.</p>
      ) : (
        <Table
          head={["Cliente", "Contacto", "Cuenta", "Saldo", "Alta"]}
          rows={rows.map((c) => [
            c.full_name,
            c.phone ?? c.email ?? "—",
            c.user_id ? "Con cuenta" : "Sin cuenta",
            String(c.loyalty_cards[0]?.balance ?? 0),
            new Date(c.created_at).toLocaleDateString("es-MX"),
          ])}
        />
      )}
      <p className="mt-3 text-xs text-slate-blue">
        Un cliente «sin cuenta» aún no puede mostrar su QR: debe registrarse con el mismo correo (confirmado) para reclamar su tarjeta.
      </p>
    </>
  );
}
