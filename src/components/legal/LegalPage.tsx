import { FileClock } from "lucide-react";
import { SiteShell } from "@/components/layout/SiteShell";
import { Eyebrow } from "@/components/ui/SectionHeading";

export type LegalSection = { id: string; title: string; content: React.ReactNode };

/** Aviso visible de contenido que falta o que debe revisar un profesional. */
export function Pending({ children }: { children: React.ReactNode }) {
  return (
    <div role="note" className="flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-[0.95rem] text-amber-950">
      <FileClock className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <p>
        <strong className="font-bold">Pendiente de revisión: </strong>
        {children}
      </p>
    </div>
  );
}

export function LegalPage({ title, sections }: { title: string; sections: LegalSection[] }) {
  return (
    <SiteShell>
      <div className="bg-mist">
        <div className="container-page py-12 lg:py-16">
          <Eyebrow>Legal</Eyebrow>
          <h1 className="mt-3 text-[clamp(2rem,8vw,3.5rem)] leading-tight font-extrabold tracking-[-0.04em]">{title}</h1>
          <p className="mt-3 text-ink-700">Borrador de diciembre de 2026, pendiente de revisión legal.</p>
        </div>
      </div>

      <div className="container-page grid gap-10 py-12 lg:grid-cols-[16rem_minmax(0,48rem)] lg:gap-16">
        <nav aria-label="Índice de la página" className="self-start lg:sticky lg:top-28">
          <ol className="rounded-2xl border border-line bg-white p-3 shadow-card">
            {sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="block rounded-lg px-3 py-2 text-[0.95rem] font-semibold text-ink-700 hover:bg-mist hover:text-brand-600">
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="space-y-12 wrap-break-word">
          {sections.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-titulo`}>
              <h2 id={`${section.id}-titulo`} className="text-2xl font-extrabold tracking-[-0.02em]">
                {section.title}
              </h2>
              <div className="mt-4 space-y-4 leading-relaxed text-ink-700 [&_a]:font-semibold [&_a]:text-brand-600 [&_a]:underline [&_a]:underline-offset-2 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
                {section.content}
              </div>
            </section>
          ))}
        </div>
      </div>
    </SiteShell>
  );
}
