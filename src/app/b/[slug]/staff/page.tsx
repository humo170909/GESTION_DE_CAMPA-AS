import { PageHeader } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/server";
import { getBusinessOrNotFound } from "@/modules/businesses/queries";
import { Scanner } from "./Scanner";

export default async function StaffHome({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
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
      <Scanner slug={slug} rewards={data ?? []} />
    </>
  );
}
