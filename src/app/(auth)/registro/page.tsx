import Link from "next/link";
import { AuthForm } from "@/modules/auth/AuthForm";
import { registerAction } from "@/modules/auth/actions";

export const metadata = { title: "Crear cuenta — VJC Loyalty" };

export default function RegistroPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-brand-900">Crear cuenta</h1>
      <p className="mb-6 mt-1 text-sm text-slate-blue">
        Empieza a fidelizar en minutos.
      </p>
      <AuthForm action={registerAction} withName submitLabel="Crear cuenta" />
      <p className="mt-6 text-sm text-slate-blue">
        ¿Ya tienes cuenta?{" "}
        <Link href="/login" className="font-medium text-brand-700 underline">
          Inicia sesión
        </Link>
      </p>
    </>
  );
}
