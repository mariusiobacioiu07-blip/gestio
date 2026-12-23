import { ArrowUpRight, Check, Clock3, Play } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import photo from "@/assets/reparto-almacen.jpg";
import { Badge } from "@/components/demo/ui";
import { SiteShell } from "@/components/layout/SiteShell";
import { Faq } from "@/components/sections/Faq";
import { buttonClass } from "@/components/ui/Button";
import { ComingSoonButton } from "@/components/ui/ComingSoon";
import { Eyebrow, SectionHeading } from "@/components/ui/SectionHeading";
import { benefits, company, doneIcon as DoneIcon, example, faqs, inDemo, planned, related, sectors, warehouse, worker } from "@/content/modules/recogidas";
import { notices } from "@/content/site";

export const metadata: Metadata = {
  title: "Recogidas — Gestio",
  description: "Módulo de recogidas de Gestio, en desarrollo: visitas, intentos, reprogramación, justificantes y recepción. Con demostración interactiva.",
  alternates: { canonical: "/funcionalidades/recogidas" },
};

const demo = "/funcionalidades/recogidas/demo";

function Actions({ center = false }: { center?: boolean }) {
  return (
    <div className={`flex flex-col gap-3 min-[26rem]:flex-row ${center ? "justify-center" : ""}`}>
      <a href={demo} className={buttonClass("primary", "lg")}>Ver demo <ArrowUpRight className="size-6" aria-hidden="true" /></a>
      <ComingSoonButton notice={notices.trial} className={buttonClass("outline", "lg")}>Probar gratis</ComingSoonButton>
    </div>
  );
}

export default function Page() {
  return (
    <SiteShell>
      <section aria-labelledby="recogidas-title">
        <div className="container-page grid items-center gap-9 pt-8 pb-12 lg:grid-cols-2 lg:gap-10 lg:py-14">
          <div className="enter">
            <Eyebrow>Funcionalidades · Recogidas</Eyebrow>
            <h1 id="recogidas-title" className="mt-4 text-[clamp(2.4rem,10vw,3.75rem)] leading-[1.05] font-extrabold tracking-[-0.045em]">
              <span className="block">Si hoy no se puede,</span>{" "}
              <span className="block text-brand-600">no se olvida.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-700">
              Cada recogida, seguida desde la tienda hasta que llega a su destino. Con todos los intentos que hagan falta.
            </p>
            <div className="mt-7"><Actions /></div>
            <p className="mt-4 text-sm text-ink-500">Módulo en desarrollo: todavía no está disponible para contratar.</p>
          </div>
          <figure className="relative">
            <Image src={photo} alt="Repartidor consultando su móvil junto a una furgoneta en un almacén" preload placeholder="blur"
              sizes="(min-width: 64rem) 50vw, 100vw" className="aspect-[4/3] w-full rounded-[1.4rem] object-cover object-[62%_50%]" />
            <div className="float-in absolute bottom-3 left-3 flex items-center gap-3 rounded-xl bg-white py-3 pr-5 pl-3 shadow-float sm:bottom-6 sm:left-6">
              <span className="grid size-8 place-items-center rounded-full bg-amber-500 text-white"><Clock3 className="size-5" strokeWidth={3} aria-hidden="true" /></span>
              <span className="font-bold">Pendiente: próxima visita</span>
            </div>
          </figure>
        </div>
      </section>

      <section aria-label="Ejemplo" className="bg-mist py-16">
        <div className="container-page">
          <SectionHeading eyebrow="Un ejemplo" title="Una orden, dos visitas" description="Caso ficticio. La orden R-1042 conserva su número de principio a fin." />
          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {example.map((step) => (
              <li key={step.day} className="reveal flex flex-col rounded-2xl bg-white p-6 shadow-card">
                <p className="font-bold text-brand-600">{step.day}</p>
                <h3 className="mt-2 text-lg leading-snug font-bold">{step.title}</h3>
                <p className="mt-2 mb-4 flex-1 text-ink-500">{step.text}</p>
                <p><Badge tone={step.tone}>{step.state}</Badge></p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-label="Ventajas" className="py-16">
        <div className="container-page">
          <SectionHeading eyebrow="Ventajas" title="La oficina sabe qué pasó" />
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {benefits.map(({ icon: Icon, title, text }) => (
              <li key={title} className="reveal rounded-2xl border border-line bg-white p-6 shadow-card">
                <Icon className="size-10 text-brand-600" strokeWidth={1.6} aria-hidden="true" />
                <h3 className="mt-4 text-lg font-bold">{title}</h3>
                <p className="mt-2 text-ink-500">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-label="Empresa, trabajador y almacén" className="bg-mist py-16">
        <div className="container-page grid gap-6 lg:grid-cols-3">
          {[
            { eyebrow: "Oficina", title: "Decidir cuándo se vuelve", items: company },
            { eyebrow: "Trabajador", title: "Registrar en la tienda", items: worker },
            { eyebrow: "Almacén", title: "Comprobar lo que llega", items: warehouse },
          ].map((block) => (
            <div key={block.title} className="reveal rounded-3xl bg-white p-7 shadow-card">
              <Eyebrow>{block.eyebrow}</Eyebrow>
              <h2 className="mt-3 text-2xl font-extrabold tracking-[-0.03em]">{block.title}</h2>
              <ul className="mt-5 space-y-3">
                {block.items.map((item) => <li key={item} className="flex gap-3 text-ink-700"><Check className="mt-0.5 size-5 shrink-0 text-brand-600" strokeWidth={2.5} aria-hidden="true" /> {item}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Tipos de mercancía" className="py-16">
        <div className="container-page">
          <SectionHeading eyebrow="Según lo que recojas" title="Cada mercancía se comprueba de una forma" />
          <ul className="mx-auto mt-10 grid max-w-4xl gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sectors.map(([name, text]) => <li key={name} className="reveal rounded-2xl border border-line bg-white p-4 shadow-card"><b className="block">{name}</b><span className="text-ink-500">{text}</span></li>)}
          </ul>
          <p className="mt-6 text-center text-sm text-ink-500">Los residuos regulados no están incluidos.</p>
        </div>
      </section>

      <section aria-label="Demostración" className="container-page pb-16">
        <div className="reveal rounded-[2rem] bg-ink-900 px-6 py-14 text-white sm:px-12">
          <h2 className="text-center text-3xl font-extrabold tracking-[-0.03em] text-balance sm:text-[2.75rem]">Pruébalo sin esperar al jueves</h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg leading-relaxed text-slate-300">La demostración usa datos ficticios y te deja saltar a la próxima visita.</p>
          <div className="mx-auto mt-8 grid max-w-4xl gap-6 sm:grid-cols-2">
            {[{ title: "Ya se puede probar", items: inDemo, Icon: DoneIcon }, { title: "Previsto, aún no existe", items: planned, Icon: Clock3 }].map(({ title, items, Icon }) => (
              <div key={title}>
                <h3 className="text-lg font-bold">{title}</h3>
                <ul className="mt-3 space-y-2 text-slate-300">{items.map((item) => <li key={item} className="flex gap-3"><Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" /> {item}</li>)}</ul>
              </div>
            ))}
          </div>
          <p className="mt-9 text-center"><a href={demo} className={buttonClass("primary", "lg")}><Play className="size-5" aria-hidden="true" /> Abrir la demostración</a></p>
        </div>
      </section>

      <Faq items={faqs} title="Dudas sobre Recogidas" />

      <section aria-label="Funcionalidades relacionadas" className="py-16">
        <div className="container-page">
          <SectionHeading eyebrow="Relacionadas" title="Funcionalidades que acompañan a Recogidas" />
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
          <div className="mt-10"><Actions center /></div>
        </div>
      </section>
    </SiteShell>
  );
}
