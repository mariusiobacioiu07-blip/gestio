import { ArrowUpRight, Check } from "lucide-react";
import Image from "next/image";
import heroPhoto from "@/assets/reparto-almacen.jpg";
import { buttonClass } from "@/components/ui/Button";
import { ComingSoonButton } from "@/components/ui/ComingSoon";
import { notices } from "@/content/site";

export function Hero() {
  return (
    <section id="inicio" aria-labelledby="hero-title" className="scroll-mt-24">
      <div className="container-page grid items-start gap-9 pt-8 pb-10 lg:items-center min-[90rem]:items-start lg:grid-cols-[minmax(0,1fr)_minmax(0,55.4%)] lg:gap-7 lg:pt-9 lg:pb-9">
        <div className="enter lg:pt-6">
          <p className="text-sm font-bold tracking-[0.08em] text-brand-600 uppercase sm:text-base nav:text-xl">
            Transporte y logística
          </p>
          <h1
            id="hero-title"
            className="mt-4 text-[clamp(2.2rem,10vw,3.5rem)] leading-[1.05] font-extrabold tracking-[-0.045em] lg:text-[clamp(2.6rem,4.2vw,4rem)]"
          >
            <span className="block text-balance">La gestión diaria de tu empresa de transporte,</span>{" "}
            <span className="block text-brand-600">en un solo lugar.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-pretty text-ink-700 lg:text-balance xl:text-[1.4rem] xl:leading-normal">
            Conductores, almacén y oficina conectados. Menos papeleo y todas tus operaciones de transporte en digital.
          </p>
          <div className="mt-7 flex flex-col gap-3 min-[26rem]:flex-row min-[26rem]:gap-5">
            <a href="/funcionalidades/entregas/demo" className={buttonClass("primary", "lg")}>
              Ver demo
              <ArrowUpRight className="size-6" aria-hidden="true" />
            </a>
            <ComingSoonButton notice={notices.trial} className={buttonClass("outline", "lg")}>
              Probar gratis
            </ComingSoonButton>
          </div>
          <a href="/primer-acceso" className="mt-3 inline-flex min-h-11 items-center gap-1 font-semibold text-brand-600 underline underline-offset-4">
            Configura una empresa de ejemplo
          </a>
          <p className="mt-1 text-sm text-ink-500">
            Plataforma en desarrollo: todavía no está disponible para contratar.
          </p>
        </div>

        <figure className="relative">
          <Image
            src={heroPhoto}
            alt="Repartidor consultando su móvil junto a una furgoneta abierta en un almacén"
            preload
            placeholder="blur"
            sizes="(min-width: 96rem) 50rem, (min-width: 64rem) 55vw, 100vw"
            className="aspect-[4/3] w-full rounded-[1.4rem] object-cover object-[62%_50%] sm:aspect-[797/491] sm:object-center"
          />
          {/* Ejemplo ilustrativo del aviso que verá la oficina. */}
          <div className="float-in absolute bottom-3 left-3 flex items-center gap-3 rounded-xl bg-white py-2.5 pr-4 pl-3 shadow-float sm:bottom-7 sm:left-6 sm:gap-4 sm:py-3 sm:pr-4 sm:pl-4 min-[90rem]:min-w-[22.5rem]">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ok text-white sm:size-8">
              <Check className="size-4 sm:size-5" strokeWidth={3.5} aria-hidden="true" />
            </span>
            <span className="text-[0.95rem] font-bold sm:text-lg xl:text-xl">Entrega confirmada</span>
            <span className="ml-auto pl-2 text-sm text-ink-500 sm:pl-5">Ahora</span>
          </div>
        </figure>
      </div>
    </section>
  );
}
