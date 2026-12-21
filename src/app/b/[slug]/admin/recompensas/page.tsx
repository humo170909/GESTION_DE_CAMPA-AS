import { Badge, Button, PageHeader, Table } from "@/components/ui/primitives";
import { SimpleForm } from "@/components/forms/SimpleForm";
import { createClient } from "@/lib/supabase/server";
import { getBusinessOrNotFound } from "@/modules/businesses/queries";
import { createRewardAction, toggleRewardAction } from "@/modules/rewards/actions";

export default async function RecompensasPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const biz = await getBusinessOrNotFound(slug);
  const supabase = await createClient();
  const { data } = await supabase
    .from("rewards")
    .select("id, name, cost, active")
    .eq("business_id", biz.id)
    .order("cost");

  return (
    <>
      <PageHeader title="Recompensas" subtitle="Premios que tus clientes pueden canjear" />
      <SimpleForm
        title="Nuevo premio"
        action={createRewardAction}
        hidden={{ slug }}
        submitLabel="Crear premio"
        fields={[
          { name: "name", label: "Nombre del premio", required: true, placeholder: "Café gratis" },
          { name: "cost", label: "Sellos requeridos", type: "number", required: true },
        ]}
      />
      <Table
        head={["Premio", "Sellos requeridos", "Estado", ""]}
        rows={(data ?? []).map((r) => [
          r.name,
          String(r.cost),
          <Badge key={r.id} tone={r.active ? "green" : "amber"}>{r.active ? "Activo" : "Pausado"}</Badge>,
          <form key={`t-${r.id}`} action={toggleRewardAction}>
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="id" value={r.id} />
            <input type="hidden" name="active" value={String(!r.active)} />
            <Button type="submit" variant="outline" className="!px-3 !py-1.5">
              {r.active ? "Pausar" : "Activar"}
            </Button>
          </form>,
        ])}
      />
    </>
  );
}
