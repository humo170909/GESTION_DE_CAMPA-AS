import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Loading } from "@/components/layout/Loading";
import { requireBusinessRole } from "@/modules/auth/guards";

async function Shell({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { ctx } = await requireBusinessRole(slug, ["admin"]);
  const base = `/b/${slug}/admin`;
  const nav = [
    { href: base, label: "Resumen" },
    { href: `${base}/clientes`, label: "Clientes" },
    { href: `${base}/tarjeta`, label: "Tarjeta" },
    { href: `${base}/recompensas`, label: "Premios" },
    { href: `${base}/campanas`, label: "Campañas" },
    { href: `${base}/estadisticas`, label: "Estadísticas" },
    { href: `${base}/equipo`, label: "Equipo" },
  ];
  return (
    <AppShell nav={nav} roleLabel="Administrador" userName={ctx.fullName ?? ctx.email}>
      {children}
    </AppShell>
  );
}

export default function AdminLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <Shell params={params}>{children}</Shell>
    </Suspense>
  );
}
