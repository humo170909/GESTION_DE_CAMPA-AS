import { PageHeader, StatCard } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/server";
import { requireSuperadmin } from "@/modules/auth/guards";

export default async function SuperadminHome() {
  await requireSuperadmin();
  const supabase = await createClient();
  const count = (q: PromiseLike<{ count: number | null }>) => q.then((r) => r.count ?? 0);

  const [total, active, customers, tx] = await Promise.all([
    count(supabase.from("businesses").select("id", { count: "exact", head: true })),
    count(supabase.from("businesses").select("id", { count: "exact", head: true }).eq("status", "active")),
    count(supabase.from("customers").select("id", { count: "exact", head: true })),
    count(supabase.from("loyalty_transactions").select("id", { count: "exact", head: true })),
  ]);

  return (
    <>
      <PageHeader title="Resumen de la plataforma" subtitle="Vista global de VJC Loyalty" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Negocios" value={String(total)} />
        <StatCard label="Activos" value={String(active)} />
        <StatCard label="Clientes totales" value={customers.toLocaleString("es-MX")} />
        <StatCard label="Movimientos" value={tx.toLocaleString("es-MX")} />
      </div>
    </>
  );
}
