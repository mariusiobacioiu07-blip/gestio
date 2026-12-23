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
            Gestio está en desarrollo. El formulario de contacto todavía no está operativo.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <a href={site.contactHref} className={buttonClass("primary", "md")}>
              Ver contacto
              <ArrowRight className="size-5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
