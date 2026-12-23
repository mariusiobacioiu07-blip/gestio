import { ArrowRight, ArrowUpRight, Check, Play } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import photo from "@/assets/reparto-almacen.jpg";
import { SiteShell } from "@/components/layout/SiteShell";
import { Faq } from "@/components/sections/Faq";
import { buttonClass } from "@/components/ui/Button";
import { ComingSoonButton } from "@/components/ui/ComingSoon";
import { Eyebrow, SectionHeading } from "@/components/ui/SectionHeading";
import { automations, benefits, company, confirmationIcon as ConfirmIcon, confirmations, faqs, imports, integrations, related, steps, worker } from "@/content/modules/entregas";
import { notices } from "@/content/site";

export const metadata: Metadata = {
  title: "Entregas — Gestio",
  description: "Módulo de entregas de Gestio, en desarrollo: importación, reparto, confirmación y automatizaciones. Con demostración interactiva.",
  alternates: { canonical: "/funcionalidades/entregas" },
};

const demo = "/funcionalidades/entregas/demo";

function Actions({ center = false }: { center?: boolean }) {
  return (
    <div className={`flex flex-col gap-3 min-[26rem]:flex-row ${center ? "justify-center" : ""}`}>
      <a href={demo} className={buttonClass("primary", "lg")}>
        Ver demo <ArrowUpRight className="size-6" aria-hidden="true" />
      </a>
      <ComingSoonButton notice={notices.trial} className={buttonClass("outline", "lg")}>
        Probar gratis
      </ComingSoonButton>
    </div>
  );
}

const Checks = ({ items }: { items: string[] }) => (
  <ul className="mt-6 space-y-3">
    {items.map((item) => (
      <li key={item} className="flex gap-3 text-ink-700">
        <Check className="mt-0.5 size-5 shrink-0 text-brand-600" strokeWidth={2.5} aria-hidden="true" />
        {item}
      </li>
    ))}
  </ul>
);

export default function Page() {
  return (
    <SiteShell>
      <section aria-labelledby="entregas-title">
        <div className="container-page grid items-center gap-9 pt-8 pb-12 lg:grid-cols-2 lg:gap-10 lg:py-14">
          <div className="enter">
            <Eyebrow>Funcionalidades · Entregas</Eyebrow>
            <h1 id="entregas-title" className="mt-4 text-[clamp(2.4rem,10vw,3.75rem)] leading-[1.05] font-extrabold tracking-[-0.045em]">
              <span className="block">Cada entrega,</span>{" "}
              <span className="block text-brand-600">bajo control.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-700">
              Desde que entra el pedido hasta la prueba de entrega. Tu empresa decide cómo se trabaja.
            </p>
            <div className="mt-7"><Actions /></div>
            <p className="mt-4 text-sm text-ink-500">Módulo en desarrollo: todavía no está disponible para contratar.</p>
          </div>
          <figure className="relative">
            <Image src={photo} alt="Repartidor consultando su móvil junto a una furgoneta en un almacén" preload placeholder="blur"
              sizes="(min-width: 64rem) 50vw, 100vw" className="aspect-[4/3] w-full rounded-[1.4rem] object-cover object-[62%_50%]" />
            <div className="float-in absolute bottom-3 left-3 flex items-center gap-3 rounded-xl bg-white py-3 pr-5 pl-3 shadow-float sm:bottom-6 sm:left-6">
              <span className="grid size-8 place-items-center rounded-full bg-ok text-white"><Check className="size-5" strokeWidth={3.5} aria-hidden="true" /></span>
              <span className="font-bold">Entrega confirmada</span>
            </div>
          </figure>
        </div>
      </section>

      <section aria-label="Ventajas" className="bg-mist py-16">
        <div className="container-page">
          <SectionHeading eyebrow="Ventajas" title="Menos llamadas, menos papeles" />
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {benefits.map(({ icon: Icon, title, text }) => (
              <li key={title} className="reveal rounded-2xl bg-white p-6 shadow-card">
                <Icon className="size-10 text-brand-600" strokeWidth={1.6} aria-hidden="true" />
                <h3 className="mt-4 text-lg font-bold">{title}</h3>
                <p className="mt-2 text-ink-500">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-label="Cómo funciona" className="py-16">
        <div className="container-page">
          <SectionHeading eyebrow="Cómo funciona" title="Cuatro momentos de una entrega" />
          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, i) => (
              <li key={step.title} className="reveal rounded-2xl border border-line bg-white p-6 shadow-card">
                <span className="text-4xl font-extrabold text-brand-600">{i + 1}</span>
                <h3 className="mt-3 text-lg font-bold">{step.title}</h3>
                <p className="mt-2 text-ink-500">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-label="Importación" className="bg-mist py-16">
        <div className="container-page">
          <SectionHeading eyebrow="Importación" title="Las entregas entran como tú trabajes" description="Métodos previstos, con revisión de datos dudosos y detección de duplicados." />
          <ul className="mx-auto mt-10 grid max-w-4xl grid-cols-1 gap-3 min-[23rem]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            {imports.map(({ icon: Icon, label }) => (
              <li key={label} className="reveal flex items-center gap-3 rounded-2xl bg-white p-4 text-[0.95rem] font-semibold shadow-card">
                <Icon className="size-6 shrink-0 text-brand-600" strokeWidth={1.7} aria-hidden="true" /> {label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-label="Empresa y trabajador" className="py-16">
        <div className="container-page grid gap-6 lg:grid-cols-2">
          {[
            { eyebrow: "Desde la empresa", title: "Un panel con todo el día", items: company },
            { eyebrow: "Aplicación del trabajador", title: "Mi jornada, en el móvil", items: worker },
          ].map((block) => (
            <div key={block.title} className="reveal rounded-3xl border border-line bg-white p-7 shadow-card sm:p-10">
              <Eyebrow>{block.eyebrow}</Eyebrow>
              <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.03em]">{block.title}</h2>
              <Checks items={block.items} />
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Confirmación y automatizaciones" className="bg-mist py-16">
        <div className="container-page grid gap-12 lg:grid-cols-2">
          <div>
            <SectionHeading align="left" eyebrow="Confirmación de entregas" title="Pide solo lo que necesitas" description="Cada requisito puede ser obligatorio, opcional o no pedirse, según el resultado." />
            <ul className="mt-6 flex flex-wrap gap-2">
              {confirmations.map((item) => (
                <li key={item} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[0.95rem] font-semibold shadow-card">
                  <ConfirmIcon className="size-4 text-brand-600" aria-hidden="true" /> {item}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <SectionHeading align="left" eyebrow="Automatizaciones" title="Cuando pase esto, haz aquello" />
            <ul className="mt-6 space-y-2">
              {automations.map(([when, then]) => (
                <li key={when} className="reveal flex flex-col gap-1 rounded-2xl bg-white p-4 shadow-card sm:flex-row sm:items-center sm:gap-3">
                  <span className="font-bold">{when}</span>
                  <ArrowRight className="size-5 shrink-0 rotate-90 text-brand-600 sm:rotate-0" aria-hidden="true" />
                  <span className="text-ink-700">{then}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section aria-label="Integraciones" className="py-16">
        <div className="container-page">
          <SectionHeading eyebrow="Integraciones previstas" title="La documentación, donde tú quieras" description="Todavía no están conectadas. En la demostración se simulan." />
          <ul className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-3">
            {integrations.map((item) => <li key={item} className="rounded-full border border-line bg-white px-5 py-2.5 font-semibold shadow-card">{item}</li>)}
          </ul>
        </div>
      </section>

      <section aria-label="Demostración" className="container-page pb-4">
        <div className="reveal rounded-[2rem] bg-ink-900 px-6 py-14 text-center text-white sm:px-12">
          <h2 className="text-3xl font-extrabold tracking-[-0.03em] text-balance sm:text-[2.75rem]">Pruébalo como empresa, trabajador y almacén</h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-slate-300">
            Configura el módulo, confirma una entrega en el móvil y mira cómo llega al panel. Todo con datos ficticios.
          </p>
          <a href={demo} className={buttonClass("primary", "lg", "mt-8")}>
            <Play className="size-5" aria-hidden="true" /> Abrir la demostración
          </a>
        </div>
      </section>

      <Faq items={faqs} title="Dudas sobre Entregas" />

      <section aria-label="Funcionalidades relacionadas" className="py-16">
        <div className="container-page">
          <SectionHeading eyebrow="Relacionadas" title="Funcionalidades que acompañan a Entregas" />
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map(({ icon: Icon, title, text, href }) => (
              <li key={title} className="flex gap-4 rounded-2xl bg-white p-5 shadow-card">
                <Icon className="size-9 shrink-0 text-brand-600" strokeWidth={1.6} aria-hidden="true" />
                <div>
                  <h3 className="font-bold">{title}</h3>
                  <p className="text-ink-500">{text}</p>
                  {href ? <a href={href} className="inline-flex min-h-11 items-center font-semibold text-brand-600 underline">Ver {title}</a> : <p className="mt-1 text-sm font-semibold text-brand-600">En preparación</p>}
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-8 text-center">
            <a href="/#funcionalidades" className={buttonClass("soft", "md")}>Ver las 18 funcionalidades</a>
          </div>
          <div className="mt-10"><Actions center /></div>
        </div>
      </section>
    </SiteShell>
  );
}
