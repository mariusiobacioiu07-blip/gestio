"use client";

import { ArrowRight, ChevronDown } from "lucide-react";
import { useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { useComingSoon } from "@/components/ui/ComingSoon";
import { extraFeatures, primaryFeatures, type Feature } from "@/content/features";

const gridClass = "grid gap-3 sm:grid-cols-2 sm:gap-[1.15rem] lg:grid-cols-3";

function FeatureCard({ feature }: { feature: Feature }) {
  const comingSoon = useComingSoon();
  const Icon = feature.icon;

  const className =
    "group flex min-h-20 w-full items-center gap-4 rounded-2xl bg-white px-5 py-4 text-left shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-lift xl:min-h-[6.7rem] xl:gap-5 xl:px-6";
  const content = (
    <>
      <Icon className="size-9 shrink-0 text-brand-600 xl:size-14" strokeWidth={1.6} aria-hidden="true" />
      <span className="flex-1 text-lg leading-tight font-bold tracking-[-0.02em] xl:text-[1.5rem]">{feature.name}</span>
      <ArrowRight
        className="size-6 shrink-0 text-brand-600 transition-transform duration-200 group-hover:translate-x-1 xl:size-8"
        aria-hidden="true"
      />
    </>
  );

  return (
    <li className="flex">
      {feature.href ? (
        <a href={feature.href} className={className}>
          {content}
        </a>
      ) : (
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() =>
            comingSoon({
              title: feature.name,
              message: `${feature.summary} Esta función está prevista y todavía no está disponible.`,
            })
          }
          className={className}
        >
          {content}
        </button>
      )}
    </li>
  );
}

export function Features() {
  const [expanded, setExpanded] = useState(false);

  return (
    <section id="funcionalidades" data-tour="funcionalidades" aria-labelledby="features-title" className="bg-mist">
      <div className="container-page py-10 lg:pb-12">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h2 id="features-title" className="text-3xl font-extrabold tracking-[-0.03em] sm:text-[2.75rem]">
            Funciones de Gestio
          </h2>
          <p className="rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-brand-600">
            Funciones previstas, en desarrollo
          </p>
        </div>

        <ul className={`mt-6 ${gridClass}`}>
          {primaryFeatures.map((feature) => (
            <FeatureCard key={feature.name} feature={feature} />
          ))}
        </ul>

        <div
          id="mas-funciones"
          inert={!expanded}
          className={`grid transition-[grid-template-rows,opacity] duration-500 ease-out ${
            expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
          }`}
        >
          {/* El margen negativo deja sitio a las sombras dentro del recorte. */}
          <div className="-mx-3 overflow-hidden px-3">
            <ul className={`py-3 sm:py-[1.15rem] ${gridClass}`}>
              {extraFeatures.map((feature) => (
                <FeatureCard key={feature.name} feature={feature} />
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            aria-controls="mas-funciones"
            className={buttonClass("primary", "md", "w-full sm:w-auto")}
          >
            {expanded ? "Ver menos" : `Ver las ${primaryFeatures.length + extraFeatures.length} funcionalidades`}
            <ChevronDown
              className={`size-5 transition-transform duration-300 ${expanded ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </section>
  );
}
