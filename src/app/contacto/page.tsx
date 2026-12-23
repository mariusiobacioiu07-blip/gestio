import { Building2, ListChecks, Users } from "lucide-react";
import type { Metadata } from "next";
import { ContactForm } from "@/components/contact/ContactForm";
import { SiteShell } from "@/components/layout/SiteShell";
import { Eyebrow } from "@/components/ui/SectionHeading";

export const metadata: Metadata = {
  title: "Contacto — Gestio",
  description: "Página de contacto de Gestio. El formulario todavía no está operativo.",
  alternates: { canonical: "/contacto" },
};

const hints = [
  { icon: Building2, title: "Tu actividad", text: "Qué transportas y para quién." },
  { icon: Users, title: "Tu equipo", text: "Conductores, almacén, vehículos propios y subcontratados." },
  { icon: ListChecks, title: "Tus necesidades", text: "Qué tareas quieres dejar de hacer en papel." },
];

export default function Page() {
  return (
    <SiteShell>
      <div className="min-h-full bg-mist">
        <div className="container-page grid gap-10 py-12 lg:grid-cols-[1fr_1.15fr] lg:gap-16 lg:py-20">
          <div>
            <Eyebrow>Contacto</Eyebrow>
            <h1 className="mt-4 text-[clamp(2.4rem,9vw,4rem)] leading-[1.05] font-extrabold tracking-[-0.045em]">
              <span className="block">Cuéntanos cómo</span>{" "}
              <span className="block text-brand-600">trabaja tu equipo.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-700">
              Gestio está en desarrollo. Desde aquí podrás contarnos qué necesita tu empresa de transporte.
            </p>
            <ul className="mt-9 space-y-5">
              {hints.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-4">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white text-brand-600 shadow-card">
                    <Icon className="size-6" strokeWidth={1.7} aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="font-bold">{title}</h2>
                    <p className="text-ink-500">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="self-start rounded-3xl bg-white p-6 shadow-card sm:p-9">
            <ContactForm />
          </div>
        </div>
      </div>
    </SiteShell>
  );
}
