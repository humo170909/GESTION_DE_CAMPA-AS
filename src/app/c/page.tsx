import { LoyaltyCard } from "@/components/loyalty-card/LoyaltyCard";
import { QrCode } from "@/components/qr/QrCode";
import { Card, Logo } from "@/components/ui/primitives";
import { createClient } from "@/lib/supabase/server";
import { logoUrl } from "@/lib/slug";
import { logoutAction } from "@/modules/auth/actions";
import { requireUser } from "@/modules/auth/guards";
import { setMarketingConsentAction } from "@/modules/customers/consent";

export const metadata = { title: "Mi tarjeta — VJC Loyalty" };

type CardRow = {
  id: string;
  business_id: string;
  balance: number;
  loyalty_programs: { goal: number } | null;
};

export default async function CustomerHome() {
  const ctx = await requireUser();
  const supabase = await createClient();

  const { data } = await supabase
    .from("loyalty_cards")
    .select("id, business_id, balance, loyalty_programs(goal)")
    .eq("status", "active");
  const cards = (data ?? []) as unknown as CardRow[];

  const ids = [...new Set(cards.map((c) => c.business_id))];
  const { data: businesses } = ids.length
    ? await supabase.from("businesses").select("id, slug, name, brand_color, logo_path").in("id", ids)
    : { data: [] };
  const biz = new Map((businesses ?? []).map((b) => [b.id, b]));

  // Consentimiento de promociones por negocio (solo lee SU propio registro de cliente).
  const { data: mine } = await supabase
    .from("customers").select("business_id, marketing_consent").eq("user_id", ctx.userId);
  const consent = new Map((mine ?? []).map((c) => [c.business_id, c.marketing_consent as boolean]));

  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");

  // Un token QR efímero (90 s, un solo uso) por tarjeta.
  const tokens = await Promise.all(
    cards.map(async (c) => {
      const { data: t } = await supabase.rpc("issue_qr_token", { p_card_id: c.id });
      return typeof t === "string" ? t : null;
    }),
  );

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col gap-5 px-4 py-6">
      <div className="flex items-center justify-between">
        <Logo />
        <form action={logoutAction}>
          <button className="text-xs text-slate-blue">Salir</button>
        </form>
      </div>
      <p className="text-sm text-slate-blue">Hola, {ctx.fullName ?? ctx.email}</p>

      {cards.length === 0 && (
        <Card>
          <p className="text-sm text-brand-800">
            Aún no tienes tarjetas. Pide en un negocio participante el enlace para inscribirte.
          </p>
        </Card>
      )}

      {cards.map((c, i) => {
        const b = biz.get(c.business_id);
        return (
          <div key={c.id} className="flex flex-col items-center gap-4">
            <LoyaltyCard
              businessName={b?.name ?? "Negocio"}
              color={b?.brand_color ?? "#1b3a6b"}
              goal={c.loyalty_programs?.goal ?? 8}
              stamps={c.balance}
              holder={ctx.fullName ?? undefined}
              logo={logoUrl(b?.logo_path)}
            />
            {tokens[i] && (
              <Card className="w-full max-w-sm text-center">
                <p className="mb-3 text-sm text-slate-blue">Muestra este código al pagar</p>
                {/* El QR lleva un enlace al mostrador con el código: la cámara del celular lo abre directamente.
                    El enlace solo sirve a un empleado con sesión, y el código sigue siendo de 90 s y un solo uso. */}
                <QrCode value={b ? `${site}/b/${b.slug}/staff?t=${tokens[i]}` : tokens[i]!} />
                <p className="mt-2 break-all text-[10px] text-slate-blue">{tokens[i]}</p>
                <p className="mt-1 text-xs text-slate-blue">Válido 90 segundos. Recarga para renovarlo.</p>
              </Card>
            )}
            {b && (
              <form action={setMarketingConsentAction} className="w-full max-w-sm text-center">
                <input type="hidden" name="slug" value={b.slug} />
                <input type="hidden" name="value" value={String(!consent.get(c.business_id))} />
                <p className="mb-1 text-xs text-slate-blue">
                  {consent.get(c.business_id)
                    ? `Recibes promociones de ${b.name}.`
                    : `No recibes promociones de ${b.name}.`}
                </p>
                <button className="text-xs font-medium text-brand-700 underline">
                  {consent.get(c.business_id) ? "Dejar de recibirlas" : "Quiero recibirlas"}
                </button>
              </form>
            )}
          </div>
        );
      })}

      <p className="text-center text-xs text-slate-blue">
        Apple Wallet y Google Wallet: disponibles en una fase posterior.
      </p>
    </div>
  );
}
