import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Loading } from "@/components/layout/Loading";
import { requireSuperadmin } from "@/modules/auth/guards";

const nav = [
  { href: "/superadmin", label: "Resumen" },
  { href: "/superadmin/negocios", label: "Negocios" },
  { href: "/superadmin/planes", label: "Planes" },
];

async function Shell({ children }: { children: ReactNode }) {
  const ctx = await requireSuperadmin();
  return (
    <AppShell nav={nav} roleLabel="Superadmin" userName={ctx.fullName ?? ctx.email}>
      {children}
    </AppShell>
  );
}

export default function SuperadminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Loading />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
