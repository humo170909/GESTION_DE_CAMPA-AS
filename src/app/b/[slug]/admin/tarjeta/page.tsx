import { PageHeader } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/server";
import { logoUrl } from "@/lib/slug";
import { getBusinessOrNotFound } from "@/modules/businesses/queries";
import { CardBuilder } from "./CardBuilder";

export default async function TarjetaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const biz = await getBusinessOrNotFound(slug);
  const supabase = await createClient();
  const [{ data: prog }, { data: full }] = await Promise.all([
    supabase.from("loyalty_programs").select("goal").eq("business_id", biz.id).eq("active", true).limit(1).maybeSingle(),
    supabase.from("businesses").select("logo_path").eq("id", biz.id).maybeSingle(),
  ]);

  return (
    <>
      <PageHeader title="Constructor de tarjeta" subtitle="Diseña la tarjeta que verán tus clientes" />
      <CardBuilder
        slug={slug}
        initialName={biz.name}
        initialColor={biz.brand_color}
        initialGoal={prog?.goal ?? 8}
        initialLogo={logoUrl(full?.logo_path)}
      />
    </>
  );
}
