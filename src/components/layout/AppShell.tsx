import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui/primitives";
import { logoutAction } from "@/modules/auth/actions";

export type NavItem = { href: string; label: string };

/** Marco de los paneles: barra lateral en escritorio, barra inferior en móvil. */
export function AppShell({
  nav,
  roleLabel,
  userName,
  children,
}: {
  nav: NavItem[];
  roleLabel: string;
  userName?: string | null;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="hidden w-60 shrink-0 flex-col bg-brand-950 p-5 md:flex">
        <Logo light />
        <p className="mt-1 text-[11px] uppercase tracking-widest text-brand-300">
          {roleLabel}
        </p>
        <nav className="mt-8 flex flex-col gap-1">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="rounded-lg px-3 py-2 text-sm text-brand-100 hover:bg-brand-800"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto">
          {userName && <p className="mb-2 truncate text-xs text-brand-300">{userName}</p>}
          <form action={logoutAction}>
            <button className="text-xs text-brand-300 hover:text-white">← Cerrar sesión</button>
          </form>
        </div>
      </aside>

      <header className="flex items-center justify-between bg-brand-950 px-4 py-3 md:hidden">
        <Logo light />
        <form action={logoutAction}>
          <button className="text-[11px] uppercase tracking-widest text-brand-300">
            {roleLabel} · Salir
          </button>
        </form>
      </header>

      <main className="flex-1 p-4 pb-24 md:p-8 md:pb-8">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-10 flex overflow-x-auto border-t border-brand-100 bg-white md:hidden">
        {nav.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className="flex-1 whitespace-nowrap px-3 py-3 text-center text-xs text-brand-800"
          >
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
