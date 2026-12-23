import { ArrowRight } from "lucide-react";
import { buttonClass } from "@/components/ui/Button";
import { site } from "@/content/site";

export function Contact() {
  return (
    <section id="contacto" aria-labelledby="contact-title" className="py-20">
      <div className="container-page">
        <div className="reveal rounded-[2rem] bg-ink-900 px-6 py-14 text-center text-white sm:px-12">
          <h2 id="contact-title" className="text-3xl font-extrabold tracking-[-0.03em] text-balance sm:text-[2.75rem]">
            Cuéntanos cómo trabaja tu equipo
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-slate-300">
            Gestio está en desarrollo. Si quieres saber más o explicarnos qué necesita tu empresa, escríbenos.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <a href={site.contactHref} className={buttonClass("primary", "md")}>
              Contactar
              <ArrowRight className="size-5" aria-hidden="true" />
            </a>
            <a href={site.freeToolsHref} className={buttonClass("soft", "md")}>
              Herramientas gratuitas actuales
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
