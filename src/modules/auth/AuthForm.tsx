"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/primitives";
import type { AuthState } from "./schemas";

const input =
  "w-full rounded-lg border border-brand-300 bg-white px-3 py-2.5 text-sm text-brand-900 outline-none focus:border-brand-500";

export function AuthForm({
  action,
  withName,
  submitLabel,
  next,
}: {
  action: (prev: AuthState, fd: FormData) => Promise<AuthState>;
  withName?: boolean;
  submitLabel: string;
  next?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {withName && (
        <label className="block text-sm text-brand-800">
          Nombre completo
          <input name="fullName" required autoComplete="name" className={input} />
        </label>
      )}
      <label className="block text-sm text-brand-800">
        Correo electrónico
        <input name="email" type="email" required autoComplete="email" className={input} />
      </label>
      <label className="block text-sm text-brand-800">
        Contraseña
        <input
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete={withName ? "new-password" : "current-password"}
          className={input}
        />
      </label>
      {state.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {state.ok}
        </p>
      )}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Procesando…" : submitLabel}
      </Button>
    </form>
  );
}
