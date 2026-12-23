import { SectionHeading } from "@/components/ui/SectionHeading";
import { sectors } from "@/content/sectors";

export function Sectors() {
  return (
    <section id="sectores" aria-labelledby="sectors-title" className="bg-mist py-20 lg:py-24">
      <div className="container-page">
        <div id="sectors-title">
          <SectionHeading eyebrow="Sectores" title="Para quien mueve mercancías" description="Gestio se está diseñando para transporte, distribución y logística: desde un autónomo con su furgoneta hasta una flota de cientos de vehículos." />
        </div>
        <ul className="mt-12 grid grid-cols-1 gap-3 min-[22.5rem]:grid-cols-2 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {sectors.map(({ name, icon: Icon }) => (
            <li key={name} className="reveal flex items-center gap-3 rounded-2xl bg-white p-3 shadow-card min-[22.5rem]:flex-col min-[22.5rem]:items-start min-[26rem]:p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5 md:flex-col md:items-start xl:flex-row xl:items-center">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <Icon className="size-6" strokeWidth={1.7} aria-hidden="true" />
              </span>
              <span className="max-w-full min-w-0 text-[0.85rem] leading-snug font-semibold text-balance wrap-anywhere hyphens-none min-[26rem]:text-[0.95rem] sm:text-base">{name}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
