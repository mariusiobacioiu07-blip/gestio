"use client";

import { Plus, Search, Trash2, Upload, Workflow } from "lucide-react";
import { useState } from "react";
import { Badge, Field, inputClass, Panel, Sheet } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { nowIso, quantities, statusLabels, stopStatus, time, type StopStatus } from "@/features/deliveries/logic";
import { addDeliveries, autoAssign, closeIncident, invoiceExists, type Draft } from "@/features/deliveries/service";
import { useDeliveries } from "@/features/deliveries/store";
import type { Stop } from "@/features/deliveries/types";
import { assignmentOptions } from "./assignment";
import { DeliveryDetail } from "./DeliveryDetail";
import { ImportSimulator } from "./ImportSimulator";
import { StatusBadge } from "./StatusBadge";

type Quick = "todas" | StopStatus | "incidencias" | "documentos" | "devoluciones";
const sorts = { fecha: "Fecha", cliente: "Cliente", trabajador: "Trabajador", vehiculo: "Vehículo", ruta: "Ruta", estado: "Estado" } as const;

export function CompanyView() {
  const { server, config, office } = useDeliveries();
  const [quick, setQuick] = useState<Quick>("todas");
  const [filters, setFilters] = useState({ text: "", worker: "", vehicle: "", route: "", date: "" });
  const [sort, setSort] = useState<keyof typeof sorts>("fecha");
  const [open, setOpen] = useState<string>();
  const [sheet, setSheet] = useState<"new" | "import">();
  const [message, setMessage] = useState("");

  const shop = (s: Stop) => server.establishments.find((e) => e.id === s.establishmentId)!;
  const route = (s: Stop) => server.routes.find((r) => r.id === s.routeId);
  const workerName = (id?: string) => server.workers.find((w) => w.id === id)?.name ?? "—";
  const vehicleName = (id?: string) => server.vehicles.find((v) => v.id === id)?.name ?? "—";
  const hasIncident = (s: Stop) => server.incidents.some((i) => i.stopId === s.id && i.open);
  const hasReturn = (s: Stop) => server.returns.some((r) => r.stopId === s.id && r.status === "transito");
  const matchesQuick = (s: Stop, q: Quick) =>
    q === "todas" || (q === "incidencias" ? hasIncident(s) : q === "documentos" ? s.documentState === "review" : q === "devoluciones" ? hasReturn(s) : stopStatus(s, server.today) === q);

  const counters: { id: Quick; label: string; value: number }[] = [
    { id: "todas", label: "Resumen: entregas", value: server.stops.length },
    ...(Object.keys(statusLabels) as StopStatus[]).map((id) => ({ id: id as Quick, label: { pendiente: "Pendientes", reparto: "En reparto", completada: "Completadas", parcial: "Parciales", rechazada: "Rechazadas", no_realizada: "No realizadas" }[id], value: server.stops.filter((s) => matchesQuick(s, id)).length })),
    { id: "incidencias", label: "Incidencias", value: server.incidents.filter((i) => i.open).length },
    { id: "documentos", label: "Documentación pendiente", value: server.stops.filter((s) => s.documentState === "review").length },
    { id: "devoluciones", label: "Devoluciones pendientes", value: server.returns.filter((r) => r.status === "transito").length },
  ];

  const sortKey = (s: Stop) =>
    ({ fecha: `${s.date}-${String(s.order).padStart(3, "0")}`, cliente: shop(s).name, trabajador: workerName(route(s)?.driverId), vehiculo: vehicleName(route(s)?.vehicleId), ruta: route(s)?.name ?? "", estado: statusLabels[stopStatus(s, server.today)] })[sort];
  const text = filters.text.trim().toLowerCase();
  const rows = server.stops
    .filter((s) => matchesQuick(s, quick))
    .filter((s) => !text || [shop(s).name, shop(s).address, ...s.docs.flatMap((d) => [d.invoiceRef, d.orderRef, d.noteRef])].join(" ").toLowerCase().includes(text))
    .filter((s) => !filters.worker || [route(s)?.driverId, route(s)?.helperId].includes(filters.worker))
    .filter((s) => !filters.vehicle || route(s)?.vehicleId === filters.vehicle)
    .filter((s) => !filters.route || s.routeId === filters.route)
    .filter((s) => !filters.date || s.date === filters.date)
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b), "es"));
  const selected = server.stops.find((s) => s.id === open);
  const filtered = quick !== "todas" || Object.values(filters).some(Boolean);
  const select = (label: string, key: keyof typeof filters, options: { id: string; name: string }[]) => (
    <select className={inputClass} aria-label={label} value={filters[key]} onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}>
      <option value="">{label}: todos</option>
      {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );

  function create(drafts: Draft[]) {
    const result = addDeliveries(server, drafts, nowIso(server.today));
    office(() => result.data);
    setMessage(`${result.created} factura(s) añadida(s)${result.duplicated ? `, ${result.duplicated} duplicada(s) descartada(s)` : ""}.`);
    setSheet(undefined);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight">Panel de empresa</h1>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass("primary", "sm")} onClick={() => setSheet("new")}><Plus className="size-4" aria-hidden="true" /> Nueva entrega</button>
          <button type="button" className={buttonClass("soft", "sm")} onClick={() => setSheet("import")}><Upload className="size-4" aria-hidden="true" /> Importar</button>
          {config.assignment.includes("reglas") && (
            <button type="button" className={buttonClass("soft", "sm")} onClick={() => {
              const result = autoAssign(server, nowIso(server.today));
              office(() => result.data);
              setMessage(result.assigned ? `${result.assigned} entrega(s) asignada(s) por zona.` : "No hay entregas sin asignar.");
            }}><Workflow className="size-4" aria-hidden="true" /> Asignar automáticamente</button>
          )}
        </div>
      </div>
      {message && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-900">{message}</p>}

      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {counters.map((c) => (
          <li key={c.id} className="flex">
            <button type="button" aria-pressed={quick === c.id} onClick={() => setQuick(quick === c.id ? "todas" : c.id)}
              className="w-full rounded-2xl border-2 border-transparent bg-white p-3 text-left shadow-card aria-pressed:border-brand-600">
              <span className="block text-2xl font-extrabold tabular-nums">{c.value}</span>
              <span className="block text-xs leading-tight font-semibold text-ink-500">{c.label}</span>
            </button>
          </li>
        ))}
      </ul>

      <Panel>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <label className="relative lg:col-span-2">
            <span className="sr-only">Buscar cliente, dirección o factura</span>
            <Search className="pointer-events-none absolute top-3.5 left-3 size-4 text-ink-500" aria-hidden="true" />
            <input className={`${inputClass} pl-9`} placeholder="Buscar cliente o factura" value={filters.text} onChange={(e) => setFilters({ ...filters, text: e.target.value })} />
          </label>
          {select("Trabajador", "worker", server.workers)}
          {select("Vehículo", "vehicle", server.vehicles)}
          {select("Ruta", "route", server.routes)}
          <input type="date" className={inputClass} aria-label="Filtrar por fecha" value={filters.date} onChange={(e) => setFilters({ ...filters, date: e.target.value })} />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <select className={`${inputClass} w-auto!`} aria-label="Filtrar por estado" value={quick} onChange={(e) => setQuick(e.target.value as Quick)}>
            <option value="todas">Estado: todos</option>
            {counters.slice(1).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          <select className={`${inputClass} w-auto!`} aria-label="Ordenar por" value={sort} onChange={(e) => setSort(e.target.value as keyof typeof sorts)}>
            {Object.entries(sorts).map(([id, name]) => <option key={id} value={id}>Orden: {name.toLowerCase()}</option>)}
          </select>
          <span role="status" className="font-semibold">{rows.length} resultado(s)</span>
          {filtered && <button type="button" className="min-h-11 font-semibold text-brand-600 underline" onClick={() => { setQuick("todas"); setFilters({ text: "", worker: "", vehicle: "", route: "", date: "" }); }}>Quitar filtros</button>}
        </div>

        <table className="mt-3 hidden w-full text-left text-sm lg:table">
          <thead className="text-ink-500">
            <tr>{["Cliente", "Fecha", "Ruta", "Trabajador", "Vehículo", "Facturas", "Unidades", "Estado", "Documentación"].map((h) => <th key={h} className="py-2 pr-3 font-semibold">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id} className="border-t border-line">
                <td className="py-2 pr-3"><button type="button" onClick={() => setOpen(s.id)} className="min-h-10 text-left font-bold text-brand-600 underline-offset-2 hover:underline">{shop(s).name}</button></td>
                <td className="pr-3 tabular-nums">{s.date.slice(8)}/{s.date.slice(5, 7)}</td>
                <td className="pr-3">{route(s)?.name ?? "Sin asignar"}</td>
                <td className="pr-3">{workerName(route(s)?.driverId)}</td>
                <td className="pr-3">{vehicleName(route(s)?.vehicleId)}</td>
                <td className="pr-3 tabular-nums">{s.docs.length}</td>
                <td className="pr-3 tabular-nums">{quantities(s).total}</td>
                <td className="pr-3"><StatusBadge status={stopStatus(s, server.today)} /></td>
                <td>{s.documentState === "sent" ? <Badge tone="green">Enviada</Badge> : s.documentState === "review" ? <Badge tone="amber">Por revisar</Badge> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="mt-3 space-y-2 lg:hidden">
          {rows.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => setOpen(s.id)} className="w-full rounded-xl border border-line p-3 text-left">
                <span className="flex items-start justify-between gap-2"><b>{shop(s).name}</b><StatusBadge status={stopStatus(s, server.today)} /></span>
                <span className="block text-sm text-ink-500">{route(s)?.name ?? "Sin asignar"} · {s.docs.length} factura(s) · {quantities(s).total} uds.</span>
              </button>
            </li>
          ))}
        </ul>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Incidencias abiertas">
          <ul className="space-y-2 text-sm">
            {server.incidents.filter((i) => i.open).map((i) => {
              const stop = server.stops.find((s) => s.id === i.stopId)!;
              return (
                <li key={i.id} className="flex items-start justify-between gap-2 rounded-xl bg-mist p-3">
                  <span><b>{i.title}</b> · <button type="button" className="font-semibold text-brand-600 underline" onClick={() => setOpen(stop.id)}>{shop(stop).name}</button><br />{i.detail}</span>
                  <button type="button" className={buttonClass("soft", "sm")} onClick={() => office((d) => closeIncident(d, i.id))}>Resolver</button>
                </li>
              );
            })}
            {!server.incidents.some((i) => i.open) && <li className="text-ink-500">Ninguna.</li>}
          </ul>
        </Panel>
        <Panel title="Actividad y automatizaciones">
          <ul className="max-h-64 space-y-1 overflow-y-auto text-sm" tabIndex={0} aria-label="Registro de actividad">
            {server.alerts.filter((a) => a.audience !== "almacen").map((a) => <li key={a.id}><Badge tone="amber">Aviso a {a.audience === "trafico" ? "tráfico" : "responsable"}</Badge> {a.text}</li>)}
            {server.log.map((l) => <li key={l.id}><span className="text-ink-500 tabular-nums">{time(l.at)}</span> · {l.text}</li>)}
            {!server.log.length && <li className="text-ink-500">Las reglas se ejecutan al recibir operaciones del móvil.</li>}
          </ul>
        </Panel>
      </div>

      <Sheet open={Boolean(selected)} onClose={() => setOpen(undefined)} title={selected ? shop(selected).name : ""}>
        {selected && <DeliveryDetail key={selected.id} stop={selected} />}
      </Sheet>
      <Sheet open={sheet === "import"} onClose={() => setSheet(undefined)} title="Importar entregas">
        <ImportSimulator methods={config.intro} onImport={create} />
      </Sheet>
      <Sheet open={sheet === "new"} onClose={() => setSheet(undefined)} title="Nueva entrega">
        <NewDelivery onCreate={(d) => create([d])} />
      </Sheet>
    </div>
  );
}

function NewDelivery({ onCreate }: { onCreate: (draft: Draft) => void }) {
  const { server, config } = useDeliveries();
  const [shopId, setShopId] = useState(server.establishments[0].id);
  const [fresh, setFresh] = useState({ client: "", address: "" });
  const [invoice, setInvoice] = useState("");
  const [lines, setLines] = useState([{ name: "", qty: 1, price: 0 }]);
  const [date, setDate] = useState(server.today);
  const [routeId, setRouteId] = useState("");
  const { label, options } = assignmentOptions(server, config);
  const known = server.establishments.find((e) => e.id === shopId);
  const client = known?.name ?? fresh.client;
  const address = known?.address ?? fresh.address;
  const repeated = Boolean(invoice.trim()) && invoiceExists(server, invoice);
  const change = (i: number, patch: Partial<(typeof lines)[number]>) => setLines(lines.map((l, n) => (n === i ? { ...l, ...patch } : l)));

  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!repeated) onCreate({ client, address, invoiceRef: invoice, lines, date, routeId: routeId || undefined }); }}>
      <Field label="Cliente">
        <select className={inputClass} value={shopId} onChange={(e) => setShopId(e.target.value)}>
          {server.establishments.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.address.split(",")[0]}</option>)}
          <option value="">Cliente nuevo…</option>
        </select>
      </Field>
      {!known && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Field label="Nombre"><input required className={inputClass} value={fresh.client} onChange={(e) => setFresh({ ...fresh, client: e.target.value })} /></Field>
          <Field label="Dirección"><input required className={inputClass} value={fresh.address} onChange={(e) => setFresh({ ...fresh, address: e.target.value })} /></Field>
        </div>
      )}
      <Field label="Número de factura"><input required className={inputClass} placeholder="F-5001" value={invoice} onChange={(e) => setInvoice(e.target.value)} /></Field>
      {repeated && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900">Esa factura ya existe.</p>}
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-ink-700">Productos</legend>
        {lines.map((line, i) => (
          <div key={i} className="grid grid-cols-[1fr_4.5rem_auto] gap-2">
            <input required className={inputClass} aria-label={`Producto ${i + 1}`} placeholder="Producto" value={line.name} onChange={(e) => change(i, { name: e.target.value })} />
            <input required type="number" min="1" className={inputClass} aria-label={`Cantidad ${i + 1}`} value={line.qty} onChange={(e) => change(i, { qty: Math.max(1, Math.floor(Number(e.target.value))) })} />
            <button type="button" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, n) => n !== i))} aria-label={`Quitar producto ${i + 1}`} className="grid size-11 place-items-center disabled:opacity-30"><Trash2 className="size-4" aria-hidden="true" /></button>
          </div>
        ))}
        <button type="button" className={buttonClass("soft", "sm")} onClick={() => setLines([...lines, { name: "", qty: 1, price: 0 }])}>Añadir producto</button>
      </fieldset>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Fecha"><input type="date" required className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label={label}>
          <select className={inputClass} value={routeId} onChange={(e) => setRouteId(e.target.value)}>
            <option value="">Sin asignar</option>
            {options.map((o) => <option key={o.id} value={o.id}>{o.text}</option>)}
          </select>
        </Field>
      </div>
      <button type="submit" disabled={repeated} className={buttonClass("primary", "md", "w-full disabled:opacity-50")}>Crear entrega</button>
    </form>
  );
}
