import { PageHeader, StatCard, Table } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/server";
import { getBusinessOrNotFound } from "@/modules/businesses/queries";

const TYPE_LABEL: Record<string, string> = {
  earn: "Sello", redeem: "Canje", adjust: "Ajuste", void: "Anulación",
};

type Tx = {
  type: string;
  amount: number;
  created_at: string;
  loyalty_cards: { customers: { full_name: string } | null } | null;
};

export default async function AdminHome({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const biz = await getBusinessOrNotFound(slug);
  const supabase = await createClient();

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const startOfMonth = new Date(startOfDay.getFullYear(), startOfDay.getMonth(), 1);

  const head = { count: "exact" as const, head: true };
  const [customers, stampsToday, redeems, recent] = await Promise.all([
    supabase.from("customers").select("id", head).eq("business_id", biz.id),
    supabase.from("loyalty_transactions").select("id", head).eq("business_id", biz.id)
      .eq("type", "earn").gte("created_at", startOfDay.toISOString()),
    supabase.from("reward_redemptions").select("id", head).eq("business_id", biz.id)
      .gte("created_at", startOfMonth.toISOString()),
    supabase.from("loyalty_transactions")
      .select("type, amount, created_at, loyalty_cards(customers(full_name))")
      .eq("business_id", biz.id).order("created_at", { ascending: false }).limit(8),
  ]);

  const rows = (recent.data ?? []) as unknown as Tx[];

  return (
    <>
      <PageHeader title={biz.name} subtitle="Resumen del negocio" />
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <StatCard label="Clientes" value={String(customers.count ?? 0)} />
        <StatCard label="Sellos hoy" value={String(stampsToday.count ?? 0)} />
        <StatCard label="Canjes del mes" value={String(redeems.count ?? 0)} />
      </div>
      <h2 className="mb-3 font-medium text-brand-900">Últimos movimientos</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-blue">Aún no hay movimientos.</p>
      ) : (
        <Table
          head={["Cliente", "Tipo", "Cantidad", "Cuándo"]}
          rows={rows.map((t) => [
            t.loyalty_cards?.customers?.full_name ?? "—",
            TYPE_LABEL[t.type] ?? t.type,
            t.amount > 0 ? `+${t.amount}` : String(t.amount),
            new Date(t.created_at).toLocaleString("es-MX"),
          ])}
        />
      )}
    </>
  );
}
