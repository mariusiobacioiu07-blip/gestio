import { ChartColumn, LayoutDashboard, Route, TriangleAlert, Truck, Users, Warehouse } from "lucide-react";
import { LogoMark } from "@/components/ui/Logo";
import { SectionHeading } from "@/components/ui/SectionHeading";

const capabilities = [
  { icon: Route, title: "Rutas y reparto", text: "Preparar el día y asignar trabajo desde el ordenador." },
  { icon: TriangleAlert, title: "Incidencias", text: "Revisarlas y darles seguimiento desde la oficina." },
  { icon: Users, title: "Equipo y flota", text: "Organizar trabajadores, permisos y vehículos." },
  { icon: ChartColumn, title: "Informes", text: "Consultar la actividad y exportar resúmenes." },
];

const menu = [
  { icon: LayoutDashboard, label: "Resumen", active: true },
  { icon: Truck, label: "Entregas" },
  { icon: Route, label: "Rutas" },
  { icon: Warehouse, label: "Almacén" },
  { icon: Users, label: "Equipo" },
];

const counters = [
  { label: "Entregas del día", value: "24" },
  { label: "Completadas", value: "15" },
  { label: "Incidencias abiertas", value: "2" },
];

const rows = [
  { ref: "DEMO-001", route: "Ruta A", worker: "Trabajador 1", status: "Entregada", tone: "bg-emerald-50 text-emerald-700" },
  { ref: "DEMO-002", route: "Ruta A", worker: "Trabajador 1", status: "En reparto", tone: "bg-brand-50 text-brand-600" },
  { ref: "DEMO-003", route: "Ruta B", worker: "Trabajador 2", status: "Incidencia", tone: "bg-amber-50 text-amber-800" },
  { ref: "DEMO-004", route: "Ruta B", worker: "Trabajador 2", status: "Pendiente", tone: "bg-slate-100 text-slate-600" },
];

export function BusinessPanel() {
  return (
    <section id="panel" aria-labelledby="panel-title" className="bg-mist py-20 lg:py-24">
      <div className="container-page">
        <div id="panel-title">
          <SectionHeading eyebrow="Panel empresarial · Previsto" title="La oficina, con todo a la vista" description="El panel de gestión para ordenador aún no está desarrollado. Esta maqueta muestra la idea." />
        </div>

        <figure className="reveal mx-auto mt-12 max-w-6xl">
          <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-float">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2 font-extrabold">
                <LogoMark className="h-6 w-auto" />
                Panel de empresa
              </div>
              <p className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold tracking-wide text-amber-900 uppercase">
                Demostración · datos ficticios
              </p>
            </div>

            <div className="flex">
              <ul aria-hidden="true" className="hidden w-52 shrink-0 space-y-1 border-r border-line p-3 md:block">
                {menu.map(({ icon: Icon, label, active }) => (
                  <li key={label} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${active ? "bg-brand-50 text-brand-600" : "text-ink-500"}`}>
                    <Icon className="size-4.5" />
                    {label}
                  </li>
                ))}
              </ul>

              <div className="min-w-0 flex-1 p-3 min-[26rem]:p-4 sm:p-6">
                <dl className="grid grid-cols-3 gap-1.5 min-[26rem]:gap-2 sm:gap-4">
                  {counters.map((counter) => (
                    <div key={counter.label} className="flex flex-col-reverse justify-end min-w-0 rounded-2xl border border-line p-1.5 min-[26rem]:p-3 sm:p-4">
                      <dt className="text-[0.65rem] leading-tight text-ink-500 min-[26rem]:text-xs sm:text-sm">{counter.label}</dt>
                      <dd className="text-2xl font-extrabold tracking-tight sm:text-4xl">{counter.value}</dd>
                    </div>
                  ))}
                </dl>

                <table className="mt-5 w-full text-left text-sm">
                  <caption className="sr-only">Entregas ficticias de demostración</caption>
                  <thead>
                    <tr className="border-b border-line text-ink-500">
                      <th scope="col" className="py-2.5 font-semibold">Referencia</th>
                      <th scope="col" className="py-2.5 font-semibold">Ruta</th>
                      <th scope="col" className="hidden py-2.5 font-semibold sm:table-cell">Asignado a</th>
                      <th scope="col" className="py-2.5 text-right font-semibold">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.ref} className="border-b border-line last:border-0">
                        <th scope="row" className="py-3 font-bold whitespace-nowrap">{row.ref}</th>
                        <td className="py-3 whitespace-nowrap">{row.route}</td>
                        <td className="hidden py-3 sm:table-cell">{row.worker}</td>
                        <td className="py-3 text-right">
                          <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${row.tone}`}>{row.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          <figcaption className="mt-4 text-center text-sm text-ink-500">
            Cifras y nombres inventados solo para ilustrar el diseño.
          </figcaption>
        </figure>

        <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {capabilities.map(({ icon: Icon, title, text }) => (
            <li key={title} className="reveal flex gap-4">
              <Icon className="size-8 shrink-0 text-brand-600" strokeWidth={1.7} aria-hidden="true" />
              <div>
                <h3 className="font-bold">{title}</h3>
                <p className="mt-1 text-[0.95rem] leading-relaxed text-ink-500">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
