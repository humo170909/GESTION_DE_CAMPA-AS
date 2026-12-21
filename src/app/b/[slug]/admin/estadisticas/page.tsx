import { Card, PageHeader, StatCard, Table } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/server";
import { getBusinessOrNotFound } from "@/modules/businesses/queries";

type Tx = { type: string; amount: number; created_at: string; card_id: string };

const DAY = 86_400_000;
const dayKey = (d: Date) => d.toISOString().slice(0, 10);
/** Hora actual. Aislada aquí: la página es de servidor y dinámica (lee la sesión), así que "ahora" es intencional. */
const nowMs = () => Date.now();

export default async function EstadisticasPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const biz = await getBusinessOrNotFound(slug);
  const supabase = await createClient();

  const now = nowMs();
  const since30 = new Date(now - 30 * DAY);
  const [customers, withAccount, txs, top, redemptions] = await Promise.all([
    supabase.from("customers").select("id", { count: "exact", head: true }).eq("business_id", biz.id),
    supabase.from("customers").select("id", { count: "exact", head: true }).eq("business_id", biz.id).not("user_id", "is", null),
    supabase.from("loyalty_transactions").select("type, amount, created_at, card_id")
      .eq("business_id", biz.id).gte("created_at", since30.toISOString()).limit(5000),
    supabase.from("loyalty_cards").select("lifetime_earned, balance, customers(full_name)")
      .eq("business_id", biz.id).order("lifetime_earned", { ascending: false }).limit(5),
    supabase.from("reward_redemptions").select("id", { count: "exact", head: true })
      .eq("business_id", biz.id).gte("created_at", since30.toISOString()),
  ]);

  const rows = (txs.data ?? []) as Tx[];
  const earns = rows.filter((t) => t.type === "earn");

  // Sellos por día, últimos 14 días (incluye días en cero).
  const days = Array.from({ length: 14 }, (_, i) => dayKey(new Date(now - (13 - i) * DAY)));
  const perDay = new Map(days.map((d) => [d, 0]));
  for (const t of earns) {
    const k = dayKey(new Date(t.created_at));
    if (perDay.has(k)) perDay.set(k, (perDay.get(k) ?? 0) + t.amount);
  }
  const max = Math.max(1, ...perDay.values());

  // Clientes activos (≥1 sello en 30 días) y que regresaron (≥2 días distintos).
  const visitsByCard = new Map<string, Set<string>>();
  for (const t of earns) {
    if (!visitsByCard.has(t.card_id)) visitsByCard.set(t.card_id, new Set());
    visitsByCard.get(t.card_id)!.add(dayKey(new Date(t.created_at)));
  }
  const active = visitsByCard.size;
  const returning = [...visitsByCard.values()].filter((s) => s.size >= 2).length;
  const total = customers.count ?? 0;

  type TopRow = { lifetime_earned: number; balance: number; customers: { full_name: string } | { full_name: string }[] | null };
  const topRows = (top.data ?? []) as unknown as TopRow[];
  const nameOf = (r: TopRow) => (Array.isArray(r.customers) ? r.customers[0]?.full_name : r.customers?.full_name) ?? "—";

  return (
    <>
      <PageHeader title="Estadísticas" subtitle="Últimos 30 días" />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Clientes" value={String(total)} hint={`${withAccount.count ?? 0} con cuenta`} />
        <StatCard label="Sellos (30 d)" value={String(earns.reduce((s, t) => s + t.amount, 0))} />
        <StatCard label="Canjes (30 d)" value={String(redemptions.count ?? 0)} />
        <StatCard
          label="Clientes que regresan"
          value={active ? `${Math.round((returning / active) * 100)}%` : "—"}
          hint={`${returning} de ${active} activos`}
        />
      </div>

      <Card className="mb-8">
        <h2 className="mb-4 font-medium text-brand-900">Sellos por día (14 días)</h2>
        <div className="flex h-40 items-end gap-1.5" role="img" aria-label="Sellos por día en los últimos 14 días">
          {days.map((d) => {
            const v = perDay.get(d) ?? 0;
            return (
              <div key={d} className="flex flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[10px] text-slate-blue">{v || ""}</span>
                <div className="w-full rounded-t bg-brand-500" style={{ height: `${(v / max) * 100}%`, minHeight: v ? 4 : 0 }} />
                <span className="text-[10px] text-slate-blue">{d.slice(8)}</span>
              </div>
            );
          })}
        </div>
      </Card>

      <h2 className="mb-3 font-medium text-brand-900">Clientes más fieles</h2>
      {topRows.length === 0 ? (
        <p className="text-sm text-slate-blue">Aún no hay datos.</p>
      ) : (
        <Table
          head={["Cliente", "Sellos acumulados", "Saldo actual"]}
          rows={topRows.map((r) => [nameOf(r), String(r.lifetime_earned), String(r.balance)])}
        />
      )}
      {rows.length >= 5000 && (
        <p className="mt-3 text-xs text-amber-700">Se muestran los primeros 5 000 movimientos del periodo.</p>
      )}
    </>
  );
}
