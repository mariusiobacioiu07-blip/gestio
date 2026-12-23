import { ChevronDown } from "lucide-react";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { faqs } from "@/content/faq";

export function Faq({ items = faqs, title = "Antes de que preguntes" }: { items?: typeof faqs; title?: string }) {
  return (
    <section id="preguntas" aria-labelledby="faq-title" className="bg-mist py-20 lg:py-24">
      <div className="container-page">
        <div id="faq-title">
          <SectionHeading eyebrow="Preguntas frecuentes" title={title} />
        </div>
        <div className="mx-auto mt-10 max-w-3xl space-y-3">
          {items.map((faq) => (
            <details key={faq.question} className="group rounded-2xl bg-white shadow-card">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-6 py-5 text-lg font-bold [&::-webkit-details-marker]:hidden">
                {faq.question}
                <ChevronDown className="size-5 shrink-0 text-brand-600 transition-transform duration-300 group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="px-6 pb-6 leading-relaxed text-ink-500">{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
