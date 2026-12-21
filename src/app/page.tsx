import { ButtonLink, Card, Logo } from "@/components/ui/primitives";
import { LoyaltyCard } from "@/components/loyalty-card/LoyaltyCard";
import { demoPlans } from "@/lib/demo-data";

const features = [
  ["Tarjetas digitales", "Sellos y puntos con tu logo y tus colores, sin tarjetas de cartón."],
  ["QR seguro", "Códigos efímeros validados en servidor: el QR nunca otorga nada por sí solo."],
  ["Multi-sucursal", "Administra sucursales, empleados y clientes desde un solo panel."],
  ["Wallet", "Preparado para Apple Wallet y Google Wallet."],
  ["Campañas", "Comunica promociones a tus clientes más fieles."],
  ["Estadísticas", "Visitas, canjes y retención en tiempo real."],
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between bg-brand-950 px-6 py-4">
        <Logo light />
        <nav className="flex items-center gap-2">
          <ButtonLink href="/login" variant="ghost" className="!text-brand-100 hover:!bg-brand-800">
            Entrar
          </ButtonLink>
          <ButtonLink href="/negocio/nuevo" variant="light">
            Probar gratis
          </ButtonLink>
        </nav>
      </header>

      <section className="bg-brand-950 px-6 pb-20 pt-12 text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-brand-300">
              Smart Digital Loyalty Platform
            </p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight sm:text-5xl">
              Convierte cada visita en un cliente que vuelve.
            </h1>
            <p className="mt-5 max-w-lg text-brand-100/80">
              VJC Loyalty es la plataforma de fidelización para negocios: crea tu
              tarjeta digital, registra clientes y premia su lealtad desde el celular.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="/negocio/nuevo" variant="light">Crear mi programa</ButtonLink>
              <ButtonLink href="/login" variant="outline" className="!border-brand-500 !text-white hover:!bg-brand-800">
                Ya tengo cuenta
              </ButtonLink>
            </div>
          </div>
          <div className="flex justify-center">
            <LoyaltyCard businessName="Café Aurora" color="#3b6bb5" goal={8} stamps={5} holder="Lucía Fernández" />
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 py-16">
        <h2 className="text-2xl font-semibold text-brand-900">Todo lo que necesitas</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(([t, d]) => (
            <Card key={t}>
              <h3 className="font-medium text-brand-900">{t}</h3>
              <p className="mt-2 text-sm text-slate-blue">{d}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="bg-brand-100/50 px-6 py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-2xl font-semibold text-brand-900">Planes</h2>
          <p className="mt-1 text-sm text-slate-blue">Precios de ejemplo; se definirán antes del lanzamiento.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {demoPlans.map((p) => (
              <Card key={p.id}>
                <h3 className="font-semibold text-brand-900">{p.name}</h3>
                <p className="mt-1 text-2xl font-semibold text-brand-700">{p.price}</p>
                <p className="mt-3 text-sm text-slate-blue">{p.limits}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <footer className="bg-brand-950 px-6 py-6 text-center text-xs text-slate-blue">
        © VJC Tecnología — VJC Loyalty
      </footer>
    </div>
  );
}
