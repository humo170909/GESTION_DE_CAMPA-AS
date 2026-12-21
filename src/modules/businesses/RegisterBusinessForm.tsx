"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/primitives";
import { slugify } from "@/lib/slug";
import { registerBusinessAction } from "./register";

const input =
  "mt-1 w-full rounded-lg border border-brand-300 bg-white px-3 py-2.5 text-sm text-brand-900 outline-none focus:border-brand-500";

export function RegisterBusinessForm({ loggedIn }: { loggedIn: boolean }) {
  const [state, action, pending] = useActionState(registerBusinessAction, {});
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);

  return (
    <form action={action} className="space-y-4">
      <label className="block text-sm text-brand-800">
        Nombre de tu negocio
        <input
          name="businessName"
          required
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (!slugTouched) setSlug(slugify(e.target.value));
          }}
          className={input}
        />
      </label>
      <label className="block text-sm text-brand-800">
        Enlace público
        <div className="mt-1 flex items-center rounded-lg border border-brand-300 bg-white focus-within:border-brand-500">
          <span className="pl-3 text-sm text-slate-blue">/join/</span>
          <input
            name="slug"
            required
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(slugify(e.target.value));
            }}
            className="w-full rounded-lg bg-transparent px-1 py-2.5 text-sm outline-none"
          />
        </div>
      </label>
      {!loggedIn && (
        <>
          <label className="block text-sm text-brand-800">
            Tu nombre
            <input name="fullName" required autoComplete="name" className={input} />
          </label>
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
      {state.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state.ok && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.ok}</p>}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Creando tu negocio…" : "Crear mi negocio"}
      </Button>
    </form>
  );
}
