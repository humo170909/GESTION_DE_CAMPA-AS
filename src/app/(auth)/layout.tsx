import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui/primitives";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-brand-950 p-10 text-white lg:flex">
        <Logo light />
        <div>
          <h2 className="text-3xl font-semibold leading-tight">
            Fideliza a tus clientes con tarjetas digitales que sí usan.
          </h2>
          <p className="mt-3 text-brand-300">
            Sellos, puntos, QR y Wallet en una sola plataforma.
          </p>
        </div>
        <p className="text-xs text-slate-blue">© VJC Tecnología</p>
      </div>
      <div className="flex flex-col justify-center px-6 py-10 sm:px-16">
        <Link href="/" className="mb-8 lg:hidden">
          <Logo />
        </Link>
        <div className="mx-auto w-full max-w-sm">{children}</div>
      </div>
    </div>
  );
}
