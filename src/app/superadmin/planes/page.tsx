import { Card, PageHeader } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/server";
import { requireSuperadmin } from "@/modules/auth/guards";

export default async function PlanesPage() {
  await requireSuperadmin();
  const supabase = await createClient();
  const { data: plans } = await supabase
    .from("plans")
    .select("id, name, price_cents, max_branches, max_customers, max_staff")
    .order("price_cents");

  return (
    <>
      <PageHeader title="Planes y suscripciones" subtitle="Límites por plan" />
      <div className="grid gap-4 md:grid-cols-3">
        {(plans ?? []).map((p) => (
          <Card key={p.id}>
            <h3 className="font-semibold text-brand-900">{p.name}</h3>
            <p className="mt-1 text-xl font-semibold text-brand-700">
              ${(p.price_cents / 100).toFixed(0)} / mes
            </p>
            <p className="mt-3 text-sm text-slate-blue">
              {p.max_branches ?? "∞"} sucursales · {p.max_customers ?? "∞"} clientes ·{" "}
              {p.max_staff ?? "∞"} empleados
            </p>
          </Card>
        ))}
      </div>
    </>
  );
}
