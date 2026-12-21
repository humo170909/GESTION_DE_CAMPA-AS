import { Suspense } from "react";
import { Button } from "@/components/ui/primitives";
import { unsubscribeAction } from "@/modules/campaigns/unsubscribe";

export const metadata = { title: "Dejar de recibir promociones — VJC Loyalty" };

type SP = Promise<{ t?: string; r?: string }>;

async function Content({ searchParams }: { searchParams: SP }) {
  const { t, r } = await searchParams;
  if (r === "ok") return <p className="text-sm text-brand-800">Listo: ya no recibirás promociones de este negocio.</p>;
  if (r === "invalid" || !t) return <p className="text-sm text-red-700">El enlace no es válido o ya no funciona.</p>;
  // Se pide confirmación con un botón (un GET no debe cambiar datos: los antivirus abren los enlaces).
  return (
    <form action={unsubscribeAction}>
      <input type="hidden" name="t" value={t} />
      <p className="mb-4 text-sm text-slate-blue">¿Quieres dejar de recibir promociones de este negocio?</p>
      <Button type="submit">Sí, dejar de recibirlas</Button>
    </form>
  );
}

export default function BajaPage({ searchParams }: { searchParams: SP }) {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold text-brand-900">Promociones</h1>
      <Suspense fallback={null}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
