import { Building2, LayoutDashboard, SlidersHorizontal, UserPlus } from "lucide-react";
import { SectionHeading } from "@/components/ui/SectionHeading";

const steps = [
  { icon: Building2, title: "Registra tu empresa", text: "Crearás el espacio de tu empresa con sus datos básicos." },
  { icon: SlidersHorizontal, title: "Configura tus funcionalidades", text: "Activarás solo lo que necesiten tus conductores, tu almacén y tu oficina." },
  { icon: UserPlus, title: "Invita a tus conductores", text: "Cada persona accederá desde un enlace con sus permisos." },
  { icon: LayoutDashboard, title: "Gestiona toda tu actividad desde un único lugar", text: "La oficina verá lo que ocurre en ruta según se registra." },
];

export function HowItWorks() {
  return (
    <section id="como-funciona" aria-labelledby="how-title" className="py-20 lg:py-24">
      <div className="container-page">
        <div id="how-title">
          <SectionHeading eyebrow="Cómo funciona" title="Cuatro pasos para empezar" description="Así está planteada la puesta en marcha. El registro todavía no está abierto." />
        </div>
        <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ icon: Icon, title, text }, index) => (
            <li key={title} className="reveal relative rounded-3xl border border-line bg-white p-7 shadow-card">
              <div className="flex items-center justify-between">
                <span className="grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                  <Icon className="size-7" strokeWidth={1.7} aria-hidden="true" />
                </span>
                <span className="text-5xl font-extrabold tracking-tight text-brand-100" aria-hidden="true">
                  {index + 1}
                </span>
              </div>
              <h3 className="mt-6 text-xl leading-snug font-bold tracking-[-0.02em]">{title}</h3>
              <p className="mt-2.5 leading-relaxed text-ink-500">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
