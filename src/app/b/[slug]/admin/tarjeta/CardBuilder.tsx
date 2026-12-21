"use client";

import { useActionState, useState } from "react";
import { LoyaltyCard } from "@/components/loyalty-card/LoyaltyCard";
import { Button, Card } from "@/components/ui/primitives";
import { saveCardDesignAction } from "@/modules/businesses/actions";

const input =
  "mt-1 w-full rounded-lg border border-brand-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500";

/** Constructor visual: edita con vista previa en vivo y guarda en la base de datos. */
export function CardBuilder({
  slug,
  initialName,
  initialColor,
  initialGoal,
  initialLogo,
}: {
  slug: string;
  initialName: string;
  initialColor: string;
  initialGoal: number;
  initialLogo: string | null;
}) {
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState(initialColor);
  const [goal, setGoal] = useState(initialGoal);
  const [logo, setLogo] = useState<string | null>(initialLogo);
  const [state, action, pending] = useActionState(saveCardDesignAction, {});

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <form action={action} className="space-y-4">
          <input type="hidden" name="slug" value={slug} />
          <label className="block text-sm text-brand-800">
            Nombre del negocio
            <input name="name" className={input} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block text-sm text-brand-800">
            Color corporativo
            <input name="color" type="color" className="mt-1 h-10 w-full rounded-lg" value={color} onChange={(e) => setColor(e.target.value)} />
          </label>
          <label className="block text-sm text-brand-800">
            Sellos para el premio: {goal}
            <input name="goal" type="range" min={4} max={12} value={goal} onChange={(e) => setGoal(Number(e.target.value))} className="mt-2 w-full" />
          </label>
          <label className="block text-sm text-brand-800">
            Logo (PNG, JPG o WEBP, máx. 1 MB)
            <input
              name="logo"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className={input}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setLogo(URL.createObjectURL(f));
              }}
            />
          </label>
          {state.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
          {state.ok && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.ok}</p>}
          <Button type="submit" disabled={pending}>{pending ? "Guardando…" : "Guardar diseño"}</Button>
        </form>
      </Card>
      <div className="flex items-start justify-center">
        <LoyaltyCard businessName={name || "Tu negocio"} color={color} goal={goal} stamps={Math.min(3, goal)} holder="Vista previa" logo={logo} />
      </div>
    </div>
  );
}
