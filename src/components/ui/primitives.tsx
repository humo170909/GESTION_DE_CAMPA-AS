import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500 text-sm text-white">
        V
      </span>
      <span className={light ? "text-white" : "text-brand-900"}>
        VJC <span className="text-brand-500">LOYALTY</span>
      </span>
    </span>
  );
}

const variants = {
  primary: "bg-brand-700 text-white hover:bg-brand-800",
  light: "bg-white text-brand-900 hover:bg-brand-100",
  outline:
    "border border-brand-300 text-brand-800 hover:bg-brand-100 bg-transparent",
  ghost: "text-brand-700 hover:bg-brand-100",
};
type Variant = keyof typeof variants;
const base =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-50";

export function Button({
  variant = "primary",
  className,
  ...p
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={cn(base, variants[variant], className)} {...p} />;
}

export function ButtonLink({
  variant = "primary",
  className,
  ...p
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cn(base, variants[variant], className)} {...p} />;
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-brand-100 bg-white p-5 shadow-sm",
        className,
      )}
    >
      {children}
    </div>
  );
}

const tones = {
  green: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  red: "bg-red-50 text-red-700",
  blue: "bg-brand-100 text-brand-700",
};
export function Badge({
  tone = "blue",
  children,
}: {
  tone?: keyof typeof tones;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-0.5 text-xs font-medium",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card>
      <p className="text-sm text-slate-blue">{label}</p>
      <p className="mt-1 text-3xl font-semibold text-brand-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-blue">{hint}</p>}
    </Card>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold text-brand-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-blue">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function DemoNotice() {
  return (
    <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">
      Modo demostración: datos de ejemplo, sin base de datos conectada.
    </div>
  );
}

export function Table({
  head,
  rows,
}: {
  head: string[];
  rows: ReactNode[][];
}) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-brand-100 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-brand-100/60 text-xs uppercase text-slate-blue">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-4 py-3 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-brand-100">
              {r.map((c, j) => (
                <td key={j} className="px-4 py-3 text-brand-900">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
