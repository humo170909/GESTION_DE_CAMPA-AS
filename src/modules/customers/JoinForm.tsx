"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/primitives";
import { joinAction, type JoinState } from "./actions";

const input =
  "mt-1 w-full rounded-lg border border-brand-300 bg-white px-3 py-2.5 text-sm text-brand-900 outline-none focus:border-brand-500";

export function JoinForm({
  slug,
  loggedIn,
  defaultName,
}: {
  slug: string;
  loggedIn: boolean;
  defaultName?: string;
}) {
  const [state, action, pending] = useActionState<JoinState, FormData>(joinAction, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="slug" value={slug} />
      <label className="block text-sm text-brand-800">
        Nombre completo
        <input name="fullName" required defaultValue={defaultName} autoComplete="name" className={input} />
      </label>
      <label className="block text-sm text-brand-800">
        Teléfono (opcional)
        <input name="phone" type="tel" autoComplete="tel" className={input} />
      </label>
      {!loggedIn && (
        <>
          <label className="block text-sm text-brand-800">
            Correo electrónico
            <input name="email" type="email" required autoComplete="email" className={input} />
          </label>
          <label className="block text-sm text-brand-800">
            Contraseña
            <input name="password" type="password" required minLength={8} autoComplete="new-password" className={input} />
          </label>
        </>
      )}
      <label className="flex items-start gap-2 text-sm text-brand-800">
        <input name="marketing" type="checkbox" className="mt-1" />
        <span>Quiero recibir promociones de este negocio (puedes cambiarlo cuando quieras).</span>
      </label>
      {state.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state.ok && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.ok}</p>}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Creando tu tarjeta…" : "Obtener mi tarjeta"}
      </Button>
    </form>
  );
}
