/* eslint-disable @next/next/no-img-element -- el logo viene de Storage o de una vista previa local (blob:) */

/** Representación visual de una tarjeta de sellos. Reutilizada por cliente, inscripción y constructor. */
export function LoyaltyCard({
  businessName,
  color,
  goal,
  stamps,
  holder,
  logo,
}: {
  businessName: string;
  color: string;
  goal: number;
  stamps: number;
  holder?: string;
  logo?: string | null;
}) {
  return (
    <div
      className="w-full max-w-sm rounded-3xl p-6 text-white shadow-xl"
      style={{ background: `linear-gradient(135deg, ${color}, #07122a)` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {logo && (
            <img src={logo} alt="" className="h-10 w-10 rounded-lg bg-white/90 object-contain p-1" />
          )}
          <div>
            <p className="text-lg font-semibold leading-tight">{businessName}</p>
            <p className="text-xs uppercase tracking-widest text-white/60">Tarjeta de fidelidad</p>
          </div>
        </div>
        <p className="text-sm text-white/70">
          {stamps}/{goal}
        </p>
      </div>
      <div className="mt-6 grid grid-cols-4 gap-3">
        {Array.from({ length: goal }).map((_, i) => (
          <span
            key={i}
            className={
              "grid aspect-square place-items-center rounded-full border text-sm " +
              (i < stamps
                ? "border-white bg-white text-brand-900"
                : "border-white/30 text-white/30")
            }
          >
            {i < stamps ? "★" : i + 1}
          </span>
        ))}
      </div>
      {holder && <p className="mt-6 text-sm text-white/70">{holder}</p>}
    </div>
  );
}
