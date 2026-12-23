import {
  BatteryFull,
  Check,
  CloudOff,
  Download,
  Link2,
  RefreshCw,
  Route,
  Signal,
  SlidersHorizontal,
  Smartphone,
  TriangleAlert,
  UserRound,
  Wifi,
} from "lucide-react";
import { SectionHeading } from "@/components/ui/SectionHeading";

const benefits = [
  { icon: Smartphone, title: "Compatible con Android y iPhone", text: "Una misma aplicación web para los dos sistemas." },
  { icon: Link2, title: "Acceso desde un enlace", text: "Bastará con abrirlo en el navegador del móvil." },
  { icon: Download, title: "Instalación sin tiendas de aplicaciones", text: "Se añadirá a la pantalla de inicio." },
  { icon: CloudOff, title: "Trabajo sin conexión", text: "Para registrar actividad aunque no haya cobertura." },
  { icon: RefreshCw, title: "Sincronización de datos", text: "Los cambios se enviarán al recuperar la conexión." },
  { icon: SlidersHorizontal, title: "Funcionalidades personalizadas", text: "Cada trabajador verá lo que su empresa active." },
];

const stops = [
  { name: "Parada 1", detail: "Calle de ejemplo, 12", status: "Entregada", tone: "ok" },
  { name: "Parada 2", detail: "Avenida ficticia, 4", status: "En curso", tone: "brand" },
  { name: "Parada 3", detail: "Plaza de muestra, 7", status: "Pendiente", tone: "idle" },
] as const;

const tabs = [
  { icon: Route, label: "Ruta", active: true },
  { icon: TriangleAlert, label: "Incidencias" },
  { icon: UserRound, label: "Perfil" },
];

const tones = {
  ok: "bg-emerald-50 text-emerald-700",
  brand: "bg-brand-50 text-brand-600",
  idle: "bg-slate-100 text-slate-600",
};

export function MobileApp() {
  return (
    <section id="aplicacion" aria-labelledby="app-title" className="py-20 lg:py-24">
      <div className="container-page grid items-center gap-14 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <div id="app-title">
            <SectionHeading align="left" eyebrow="Aplicación móvil · Prevista" title="La jornada de tus conductores, en su móvil" description="Una aplicación web instalable (PWA) que todavía no está desarrollada. Estas son las ventajas que se quieren ofrecer." />
          </div>
          <ul className="mt-10 grid gap-x-8 gap-y-7 sm:grid-cols-2">
            {benefits.map(({ icon: Icon, title, text }) => (
              <li key={title} className="reveal flex gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon className="size-6" strokeWidth={1.7} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="leading-snug font-bold">{title}</h3>
                  <p className="mt-1 text-[0.95rem] leading-relaxed text-ink-500">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <figure className="reveal mx-auto w-full max-w-[19rem]">
          {/* Proporciones de un iPhone actual (aprox. 9:19). */}
          <div aria-hidden="true" className="relative aspect-[9/19] rounded-[3.25rem] bg-ink-900 p-2.5 shadow-float">
            {/* Botones laterales: silencio, volumen y encendido. */}
            <span className="absolute top-[15%] -left-[3px] h-7 w-[3px] rounded-l bg-ink-700" />
            <span className="absolute top-[22%] -left-[3px] h-12 w-[3px] rounded-l bg-ink-700" />
            <span className="absolute top-[31%] -left-[3px] h-12 w-[3px] rounded-l bg-ink-700" />
            <span className="absolute top-[25%] -right-[3px] h-20 w-[3px] rounded-r bg-ink-700" />

            <div className="flex h-full flex-col overflow-hidden rounded-[2.65rem] bg-mist">
              <div className="bg-brand-600 pb-7 text-white">
                <div className="relative flex h-12 items-center justify-between px-6 text-xs font-bold">
                  <span>9:41</span>
                  <span className="absolute top-2.5 left-1/2 h-6 w-[5.25rem] -translate-x-1/2 rounded-full bg-ink-900" />
                  <span className="flex items-center gap-1">
                    <Signal className="size-3.5" strokeWidth={3} />
                    <Wifi className="size-3.5" strokeWidth={3} />
                    <BatteryFull className="size-5" strokeWidth={2} />
                  </span>
                </div>
                <div className="px-5 pt-2">
                  <p className="text-[0.65rem] font-bold tracking-widest uppercase opacity-80">Demostración</p>
                  <p className="mt-0.5 text-2xl font-extrabold tracking-tight">Ruta de ejemplo</p>
                  <p className="text-sm opacity-80">3 paradas ficticias</p>
                </div>
              </div>

              <div className="-mt-3 flex min-h-0 flex-1 flex-col gap-2 px-3">
                {stops.map((stop) => (
                  <div key={stop.name} className="flex items-center justify-between gap-2 rounded-2xl bg-white p-3 shadow-card">
                    <div className="min-w-0">
                      <p className="text-sm font-bold">{stop.name}</p>
                      <p className="truncate text-xs text-ink-500">{stop.detail}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-1 text-[0.7rem] font-semibold ${tones[stop.tone]}`}>{stop.status}</span>
                  </div>
                ))}
                <div className="mt-auto flex items-center justify-center gap-2 rounded-2xl bg-brand-600 py-3 text-sm font-bold text-white">
                  <Check className="size-4" strokeWidth={3} />
                  Confirmar entrega
                </div>
                <div className="flex items-center justify-center gap-2 rounded-2xl border-2 border-line bg-white py-2.5 text-sm font-bold">
                  <TriangleAlert className="size-4 text-brand-600" />
                  Registrar incidencia
                </div>
              </div>

              <div className="mt-3 border-t border-line bg-white">
                <div className="grid grid-cols-3 pt-2 text-[0.65rem] font-semibold text-ink-500">
                  {tabs.map(({ icon: Icon, label, active }) => (
                    <span key={label} className={`flex flex-col items-center gap-0.5 ${active ? "text-brand-600" : ""}`}>
                      <Icon className="size-5" />
                      {label}
                    </span>
                  ))}
                </div>
                <span className="mx-auto mt-2 mb-1.5 block h-1 w-28 rounded-full bg-ink-900" />
              </div>
            </div>
          </div>
          <figcaption className="mt-4 text-center text-sm text-ink-500">
            Maqueta ilustrativa con datos ficticios. No es una aplicación funcional.
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
