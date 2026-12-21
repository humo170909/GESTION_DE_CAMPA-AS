"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button, Card } from "@/components/ui/primitives";
import type { Field, FormState } from "./types";

const input =
  "mt-1 w-full rounded-lg border border-brand-300 bg-white px-3 py-2 text-sm text-brand-900 outline-none focus:border-brand-500";

/** Formulario genérico para altas del panel. Valida el servidor; aquí solo se muestra el resultado. */
export function SimpleForm({
  title,
  action,
  fields,
  hidden,
  submitLabel,
}: {
  title: string;
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  fields: Field[];
  hidden: Record<string, string>;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);

  return (
    <Card className="mb-6">
      <h2 className="mb-3 font-medium text-brand-900">{title}</h2>
      <form ref={ref} action={formAction} className="grid gap-3 sm:grid-cols-2">
        {Object.entries(hidden).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        {fields.map((f) => (
          <label key={f.name} className="block text-sm text-brand-800">
            {f.label}
            {f.type === "select" ? (
              <select name={f.name} required={f.required} className={input}>
                {f.options?.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            ) : (
              <input
                name={f.name}
                type={f.type ?? "text"}
                required={f.required}
                placeholder={f.placeholder}
                min={f.type === "number" ? 1 : undefined}
                className={input}
              />
            )}
          </label>
        ))}
        <div className="flex items-end">
          <Button type="submit" disabled={pending} className="w-full sm:w-auto">
            {pending ? "Guardando…" : submitLabel}
          </Button>
        </div>
        {state.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">{state.error}</p>}
        {state.ok && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 sm:col-span-2">{state.ok}</p>}
      </form>
    </Card>
  );
}
