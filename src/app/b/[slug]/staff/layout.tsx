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
  // El admin también puede operar en mostrador.
  const { ctx } = await requireBusinessRole(slug, ["staff", "admin"]);
  return (
    <AppShell
      nav={[{ href: `/b/${slug}/staff`, label: "Escanear" }]}
      roleLabel="Trabajador"
      userName={ctx.fullName ?? ctx.email}
    >
      {children}
    </AppShell>
  );
}

export default function StaffLayout({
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
