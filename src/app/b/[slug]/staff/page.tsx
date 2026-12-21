import { PageHeader } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/server";
import { getBusinessOrNotFound } from "@/modules/businesses/queries";
import { Scanner } from "./Scanner";

export default async function StaffHome({
  params, searchParams,
}: { params: Promise<{ slug: string }>; searchParams: Promise<{ t?: string }> }) {
  const { slug } = await params;
  const { t } = await searchParams;
  // Código que llegó en el enlace del QR (el servidor lo valida al sellar; aquí solo se precarga).
  const initialToken = typeof t === "string" && /^[0-9a-f]{32,128}$/i.test(t) ? t : "";
  const biz = await getBusinessOrNotFound(slug, ["staff", "admin"]);
  const supabase = await createClient();
  const { data } = await supabase
    .from("rewards")
    .select("id, name, cost")
    .eq("business_id", biz.id)
    .eq("active", true)
    .order("cost");

  return (
    <>
      <PageHeader title="Operación en mostrador" subtitle={biz.name} />
      <Scanner slug={slug} rewards={data ?? []} initialToken={initialToken} />
    </>
  );
}
