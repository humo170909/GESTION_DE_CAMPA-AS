import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Loading } from "@/components/layout/Loading";
import { Logo } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/server";
import { logoUrl } from "@/lib/slug";
import { JoinForm } from "@/modules/customers/JoinForm";

export const metadata = { title: "Obtén tu tarjeta — VJC Loyalty" };

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();

  const [{ data: info }, { data: auth }] = await Promise.all([
    supabase.rpc("public_business_info", { p_slug: slug }),
    supabase.auth.getUser(),
  ]);
  const biz = (info as { name: string; brand_color: string; logo_path?: string | null }[] | null)?.[0];
  if (!biz) notFound();

  let fullName: string | undefined;
  if (auth.user) {
    const { data: p } = await supabase.from("profiles").select("full_name").eq("id", auth.user.id).maybeSingle();
    fullName = p?.full_name ?? undefined;
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center px-6 py-10">
      <div className="mb-8 rounded-3xl p-6 text-white shadow-xl"
           style={{ background: `linear-gradient(135deg, ${biz.brand_color}, #07122a)` }}>
        {logoUrl(biz.logo_path) && (
          // eslint-disable-next-line @next/next/no-img-element -- logo público de Storage
          <img src={logoUrl(biz.logo_path)!} alt="" className="mb-3 h-12 w-12 rounded-lg bg-white/90 object-contain p-1" />
        )}
        <p className="text-xs uppercase tracking-widest text-white/60">Tarjeta de fidelidad</p>
        <p className="mt-1 text-2xl font-semibold">{biz.name}</p>
        <p className="mt-3 text-sm text-white/70">Junta sellos en cada visita y canjéalos por premios.</p>
      </div>
      <JoinForm slug={slug} loggedIn={!!auth.user} defaultName={fullName} />
      {!auth.user && (
        <p className="mt-6 text-sm text-slate-blue">
          ¿Ya tienes cuenta?{" "}
          <Link href={`/login?next=/join/${slug}`} className="font-medium text-brand-700 underline">Inicia sesión</Link>
        </p>
      )}
      <div className="mt-10 flex justify-center opacity-70"><Logo /></div>
    </div>
  );
}

export default function JoinPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<Loading />}>
      <Content params={params} />
    </Suspense>
  );
}
