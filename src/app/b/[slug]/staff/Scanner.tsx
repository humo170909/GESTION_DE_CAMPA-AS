"use client";

import dynamic from "next/dynamic";
import { useRef, useState, useTransition } from "react";
import { Button, Card, cn } from "@/components/ui/primitives";
import { redeemAction, stampAction, type OpResult } from "@/modules/transactions/actions";

// La cámara solo existe en el navegador.
const QrReader = dynamic(() => import("@yudiel/react-qr-scanner").then((m) => m.Scanner), {
  ssr: false,
});

type Reward = { id: string; name: string; cost: number };

/**
 * Pantalla del mostrador. El servidor decide todo; aquí solo se envía el código leído.
 * La clave de idempotencia se conserva entre reintentos del MISMO código para no duplicar.
 */
/** El QR puede traer el código solo o dentro de un enlace (?t=código): se acepta cualquiera de los dos. */
function extractToken(raw: string): string {
  const s = raw.trim();
  try {
    const t = new URL(s).searchParams.get("t");
    if (t) return t;
  } catch { /* no era un enlace: se usa tal cual */ }
  return s;
}

export function Scanner({ slug, rewards, initialToken = "" }: { slug: string; rewards: Reward[]; initialToken?: string }) {
  const [mode, setMode] = useState<"stamp" | "redeem">("stamp");
  const [rewardId, setRewardId] = useState(rewards[0]?.id ?? "");
  const [camera, setCamera] = useState(!initialToken);
  const [manual, setManual] = useState(initialToken);
  const [result, setResult] = useState<OpResult | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const busy = useRef(false);
  const keys = useRef(new Map<string, string>());

  function submit(raw: string) {
    const token = extractToken(raw);
    if (!token || busy.current) return;
    busy.current = true;
    if (!keys.current.has(token)) keys.current.set(token, crypto.randomUUID());
    const key = keys.current.get(token)!;

    start(async () => {
      const res =
        mode === "stamp"
          ? await stampAction({ slug, token, key })
          : await redeemAction({ slug, token, key, rewardId });
      setResult(res);
      if (res.ok) {
        keys.current.delete(token);
        setManual("");
      }
      busy.current = false;
    });
  }

  const paused = pending || !!result; // la cámara espera hasta pulsar "Escanear otro"

  return (
    <Card className="mx-auto max-w-md space-y-4">
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-brand-100 p-1">
        {(["stamp", "redeem"] as const).map((m) => (
          <button
            key={m}
            onClick={() => { setMode(m); setResult(null); }}
            className={cn(
              "rounded-lg py-2 text-sm font-medium",
              mode === m ? "bg-white text-brand-900 shadow-sm" : "text-brand-700",
            )}
          >
            {m === "stamp" ? "Sumar sello" : "Canjear premio"}
          </button>
        ))}
      </div>

      {mode === "redeem" && (
        rewards.length === 0 ? (
          <p className="text-sm text-slate-blue">No hay premios activos.</p>
        ) : (
          <label className="block text-sm text-brand-800">
            Premio
            <select
              value={rewardId}
              onChange={(e) => setRewardId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-brand-300 bg-white px-3 py-2.5 text-sm"
            >
              {rewards.map((r) => (
                <option key={r.id} value={r.id}>{r.name} ({r.cost} sellos)</option>
              ))}
            </select>
          </label>
        )
      )}

      {camera ? (
        <div className="overflow-hidden rounded-xl bg-brand-950">
          <QrReader
            paused={paused}
            constraints={{ facingMode: "environment" }}
            formats={["qr_code"]}
            onScan={(codes) => codes[0] && submit(codes[0].rawValue)}
            onError={() => setCameraError("No se pudo abrir la cámara. Revisa el permiso del navegador o pega el código.")}
          />
        </div>
      ) : null}
      {cameraError && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{cameraError}</p>}
      <button onClick={() => setCamera((c) => !c)} className="text-xs text-brand-700 underline">
        {camera ? "Apagar cámara" : "Encender cámara"}
      </button>

      {initialToken && manual === initialToken && !result && (
        <p className="rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-800">
          Código recibido desde el QR del cliente. Elige «Sumar sello» o «Canjear premio» y pulsa Enviar.
        </p>
      )}
      <div className="flex gap-2">
        <input
          value={manual}
          onChange={(e) => setManual(e.target.value)}
          placeholder="…o pega el código"
          autoComplete="off"
          className="min-w-0 flex-1 rounded-lg border border-brand-300 px-3 py-2.5 text-sm outline-none focus:border-brand-500"
        />
        <Button disabled={pending || manual.trim().length < 10} onClick={() => submit(manual)}>
          {pending ? "…" : "Enviar"}
        </Button>
      </div>

      {result?.ok && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{result.ok}</p>}
      {result?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{result.error}</p>}
      {result && (
        <Button variant="outline" className="w-full" onClick={() => setResult(null)}>
          Escanear otro
        </Button>
      )}
    </Card>
  );
}
