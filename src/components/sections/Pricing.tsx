import { Check } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";
import { ComingSoonButton } from "@/components/ui/ComingSoon";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { site } from "@/content/site";

const plans = [
  { name: "Inicial", audience: "Para equipos pequeños", items: ["Entregas y recogidas", "Incidencias y fotografías", "Aplicación para trabajadores"] },
  { name: "Profesional", audience: "Para empresas con varias rutas", items: ["Lo previsto en Inicial", "Gestión de rutas y almacén", "Informes y estadísticas"], featured: true },
  { name: "Empresa", audience: "Para operaciones a medida", items: ["Lo previsto en Profesional", "Formularios y automatizaciones", "Integraciones"] },
];

export function Pricing() {
  return (
    <section id="precios" aria-labelledby="pricing-title" className="py-20 lg:py-24">
      <div className="container-page">
        <div id="pricing-title">
          <SectionHeading eyebrow="Precios" title="Suscripciones en preparación" description="Todavía no hay precios ni pagos. Los nombres y el contenido de los planes son provisionales." />
        </div>
        <ul className="mx-auto mt-12 grid max-w-xl gap-5 lg:max-w-6xl lg:grid-cols-3">
          {plans.map((plan) => (
            <li key={plan.name} className={`reveal flex flex-col rounded-3xl bg-white p-8 ${plan.featured ? "border-2 border-brand-600 shadow-lift" : "border border-line shadow-card"}`}>
              <h3 className="text-2xl font-extrabold tracking-tight">{plan.name}</h3>
              <p className="mt-1 text-ink-500">{plan.audience}</p>
              <p className="mt-6 border-y border-line py-5 text-2xl font-bold">Precio por definir</p>
              <ul className="mt-6 flex-1 space-y-3">
                {plan.items.map((item) => (
                  <li key={item} className="flex gap-3">
                    <Check className="mt-0.5 size-5 shrink-0 text-brand-600" strokeWidth={2.5} aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <ComingSoonButton
                notice={{
                  title: `Plan ${plan.name} en preparación`,
                  message: "Aún no se puede contratar ni reservar. No hay ningún cobro asociado.",
                  link: { href: site.contactHref, label: "Contactar" },
                }}
                className={buttonClass(plan.featured ? "primary" : "soft", "md", "mt-8 w-full")}
              >
                Próximamente
                <span className="sr-only">: plan {plan.name}</span>
              </ComingSoonButton>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
