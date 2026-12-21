import Link from "next/link";
import { Suspense } from "react";
import { AuthForm } from "@/modules/auth/AuthForm";
import { loginAction } from "@/modules/auth/actions";

export const metadata = { title: "Iniciar sesión — VJC Loyalty" };

async function LoginForm({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <AuthForm action={loginAction} submitLabel="Entrar" next={next} />;
}

export default function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <>
      <h1 className="text-2xl font-semibold text-brand-900">Iniciar sesión</h1>
      <p className="mb-6 mt-1 text-sm text-slate-blue">Accede a tu panel de VJC Loyalty.</p>
      <Suspense fallback={null}>
        <LoginForm searchParams={searchParams} />
      </Suspense>
      <p className="mt-6 text-sm text-slate-blue">
        ¿No tienes cuenta?{" "}
        <Link href="/registro" className="font-medium text-brand-700 underline">
          Regístrate
        </Link>
      </p>
    </>
  );
}
