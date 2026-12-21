import { Badge, Button, PageHeader, Table } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/server";
import { requireSuperadmin } from "@/modules/auth/guards";
import { setBusinessPlanAction, setBusinessStatusAction } from "@/modules/superadmin/actions";

const tone = { active: "green", trial: "amber", suspended: "red" } as const;
const label = { active: "Activo", trial: "Prueba", suspended: "Suspendido" } as const;

type Plan = { name: string; code: string };
type Row = {
  id: string;
  name: string;
  slug: string;
  status: keyof typeof tone;
  created_at: string;
  subscriptions: { plans: Plan | Plan[] | null }[];
};

export default async function NegociosPage() {
  await requireSuperadmin();
  const supabase = await createClient();
  const [{ data }, { data: plans }] = await Promise.all([
    supabase
      .from("businesses")
      .select("id, name, slug, status, created_at, subscriptions(plans(name, code))")
      .order("created_at", { ascending: false }),
    supabase.from("plans").select("code, name").eq("active", true).order("price_cents"),
  ]);

  const rows = (data ?? []) as unknown as Row[];
  const planOf = (r: Row): Plan | undefined => {
    const p = r.subscriptions[0]?.plans;
    return Array.isArray(p) ? p[0] : (p ?? undefined);
  };

  return (
    <>
      <PageHeader title="Negocios" subtitle="Empresas registradas en la plataforma" />
      <Table
        head={["Negocio", "Slug", "Plan", "Estado", "Acciones"]}
        rows={rows.map((b) => [
          b.name,
          b.slug,
          <form key={`p-${b.id}`} action={setBusinessPlanAction} className="flex items-center gap-2">
            <input type="hidden" name="id" value={b.id} />
            <select name="plan" defaultValue={planOf(b)?.code} className="rounded-lg border border-brand-300 bg-white px-2 py-1 text-sm">
              {(plans ?? []).map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
            </select>
            <Button type="submit" variant="outline" className="!px-3 !py-1">Cambiar</Button>
          </form>,
          <Badge key={b.id} tone={tone[b.status]}>{label[b.status]}</Badge>,
          <form key={`s-${b.id}`} action={setBusinessStatusAction}>
            <input type="hidden" name="id" value={b.id} />
            <input type="hidden" name="status" value={b.status === "suspended" ? "active" : "suspended"} />
            <Button type="submit" variant="outline" className="!px-3 !py-1">
              {b.status === "suspended" ? "Reactivar" : "Suspender"}
            </Button>
          </form>,
        ])}
      />
    </>
  );
}
