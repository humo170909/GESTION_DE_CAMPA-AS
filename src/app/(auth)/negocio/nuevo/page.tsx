import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { RegisterBusinessForm } from "@/modules/businesses/RegisterBusinessForm";

export const metadata = { title: "Crear mi negocio — VJC Loyalty" };

async function Form() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return <RegisterBusinessForm loggedIn={!!data.user} />;
}

export default function NuevoNegocioPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold text-brand-900">Crea tu programa de fidelidad</h1>
      <p className="mb-6 mt-1 text-sm text-slate-blue">
        14 días de prueba. Tu negocio empieza con una tarjeta de 8 sellos que podrás personalizar.
      </p>
      <Suspense fallback={null}>
        <Form />
      </Suspense>
      <p className="mt-6 text-sm text-slate-blue">
        ¿Ya tienes cuenta?{" "}
        <Link href="/login" className="font-medium text-brand-700 underline">Inicia sesión</Link>
      </p>
    </>
  );
}
