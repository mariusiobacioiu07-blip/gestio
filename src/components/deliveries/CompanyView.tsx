"use client";

import { count } from "@/features/common/text";
import { FolderOpen, Mail, Plug, Plus, Search, Server, Trash2, Upload, Workflow } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, Field, inputClass, Panel, Segmented, Sheet } from "@/components/demo/ui";
import { Autosaved, Recovered } from "@/components/demo/Autosave";
import { DayReport } from "@/components/demo/DayReport";
import { PasteLines } from "@/components/demo/PasteLines";
import { useDraft } from "@/features/common/drafts";
import { usePager } from "@/components/demo/Pager";
import { ShopSelect } from "@/components/demo/ShopSelect";
import { UsualNote } from "@/components/demo/Suggestions";
import { buttonClass } from "@/components/ui/Button";
import { Assignments } from "@/components/assign/Assignments";
import { crewOf, isDue, isUnassigned, moveWork, placeWork, reorganize, shifts, uses } from "@/features/deliveries/assign";
import { prepareDay } from "@/features/deliveries/prepare";
import { usualGroups } from "@/features/deliveries/suggest";
import { destinations, fileKeys, unitName, type IntroMethod } from "@/features/deliveries/config";
import { actionLabel, docStatus, filePath, hasQuickDoc, nowIso, quantities, ruleGroup, shopOf, statusLabels, stopFiles, stopStatus, time, triggerLabel, workerName, zones, type StopStatus } from "@/features/deliveries/logic";
import { addDeliveries, autoAssign, closeIncidents, invoiceExists, sampleImport, type Draft } from "@/features/deliveries/service";
import { useDeliveries } from "@/features/deliveries/store";
import type { Stop } from "@/features/deliveries/types";
import { isDisputed, openDiscrepancies } from "@/features/deliveries/discrepancies";
import { DeliveryDetail } from "./DeliveryDetail";
import { DiscrepanciesSection, DiscrepancyBanner } from "./Discrepancies";
import { autoMethods, fileMethods, ImportSimulator, methodNames } from "./ImportSimulator";
import { SendGroups } from "./Sends";
import { ResolveIncident } from "@/components/demo/ResolveIncident";
import { DocBadge, StatusBadge } from "./StatusBadge";

type Quick = "todas" | StopStatus | "incidencias" | "documentos" | "devoluciones";
type Section = "entregas" | "asignaciones" | "discrepancias" | "envios" | "archivos" | "automatizaciones" | "resumen";
type Sort = "fecha" | "cliente" | "trabajador" | "vehiculo" | "grupo" | "estado";
const noFilters = { text: "", worker: "", vehicle: "", group: "", date: "", shift: "", warehouse: "", branch: "", carrier: "", zone: "" };

/** `embedded`: dentro del panel de la empresa, que tiene su propia pantalla de asignaciones. */
export function CompanyView({ embedded = false, paused = false }: { embedded?: boolean; /** Funcionalidad desactivada: se consulta y se termina lo que hay, sin crear nada nuevo. */ paused?: boolean }) {
  const { server, config, office } = useDeliveries();
  const [section, setSection] = useState<Section>("entregas");
  const [quick, setQuick] = useState<Quick>("todas");
  const [filters, setFilters] = useState(noFilters);
  const [sort, setSort] = useState<Sort>("fecha");
  const [open, setOpen] = useState<string>();
  const [sheet, setSheet] = useState<"new" | "import">();
  const [message, setMessage] = useState("");

  const unit = config.assignBy;
  const groups = server.groups[unit];
  const hasVehicles = uses(config, "vehiculo");
  // Repartiendo por vehículo, la columna del grupo ya es la del vehículo.
  const vehicleColumn = hasVehicles && unit !== "vehiculo";
  const shop = (s: Stop) => shopOf(server, s);
  const crews = new Map(server.stops.map((s) => [s.id, crewOf(server, config, s)]));
  const group = (s: Stop) => crews.get(s.id);
  const groupName = (s: Stop) => group(s)?.name ?? "Sin asignar";
  const people = (s: Stop) => group(s)?.members.map((m) => workerName(server, m)).join(", ") || "—";
  const vehicleName = (s: Stop) => server.vehicles.find((v) => v.id === group(s)?.vehicleId)?.name ?? "—";
  const status = (s: Stop) => stopStatus(s, server.today, unit);
  const pendingDocs = (s: Stop) => ["revision", "error", "bloqueada"].includes(docStatus(server, s.id));
  // Una devolución en discrepancia todavía no es un movimiento confirmado.
  const pendingReturns = server.returns.filter((r) => r.status === "transito" && !r.past && !isDisputed(server.stops.find((s) => s.id === r.stopId)!, r.docId));
  const hasReturn = (s: Stop) => pendingReturns.some((r) => r.stopId === s.id);
  const disputes = server.stops.reduce((n, s) => n + openDiscrepancies(s).length, 0);
  const hasIncident = (s: Stop) => server.incidents.some((i) => i.stopId === s.id && i.open);
  const matchesQuick = (s: Stop, q: Quick) =>
    q === "todas" || (q === "incidencias" ? hasIncident(s) : q === "documentos" ? pendingDocs(s) : q === "devoluciones" ? hasReturn(s) : status(s) === q);

  const counters: { id: Quick; label: string; value: number }[] = [
    { id: "todas", label: "Resumen: entregas", value: server.stops.length },
    ...(Object.keys(statusLabels) as StopStatus[]).map((id) => ({ id: id as Quick, label: { pendiente: "Pendientes", reparto: "En reparto", completada: "Completadas", parcial: "Parciales", rechazada: "Rechazadas", no_realizada: "No realizadas", discrepancia: "En discrepancia" }[id], value: server.stops.filter((s) => status(s) === id).length })),
    { id: "incidencias", label: "Incidencias", value: server.incidents.filter((i) => i.open).length },
    { id: "documentos", label: "Documentación pendiente", value: server.stops.filter(pendingDocs).length },
    { id: "devoluciones", label: "Devoluciones pendientes", value: pendingReturns.length },
  ];

  const sortKey = (s: Stop) =>
    ({ fecha: `${s.date}-${String(s.order).padStart(3, "0")}`, cliente: shop(s).name, trabajador: people(s), vehiculo: vehicleName(s), grupo: groupName(s), estado: statusLabels[status(s)] })[sort];
  const sorts: [Sort, string][] = [["fecha", "fecha"], ["cliente", "cliente"], ["trabajador", "trabajador"], ...(vehicleColumn ? [["vehiculo", "vehículo"] as [Sort, string]] : []), ...(unit === "trabajador" ? [] : [["grupo", unitName[unit].toLowerCase()] as [Sort, string]]), ["estado", "estado"]];
  const text = filters.text.trim().toLowerCase();
  const rows = server.stops
    .filter((s) => matchesQuick(s, quick))
    .filter((s) => !text || [shop(s).name, shop(s).address, ...s.docs.flatMap((d) => [d.invoiceRef, d.orderRef, d.noteRef])].join(" ").toLowerCase().includes(text))
    .filter((s) => !filters.worker || group(s)?.members.includes(filters.worker))
    .filter((s) => !filters.vehicle || group(s)?.vehicleId === filters.vehicle)
    .filter((s) => !filters.group || (isUnassigned(server, config, s) ? "ninguno" : s.org ? "anterior" : s.assigned[unit]) === filters.group)
    .filter((s) => !filters.date || s.date === filters.date)
    .filter((s) => !filters.shift || group(s)?.shift === filters.shift)
    .filter((s) => !filters.warehouse || group(s)?.warehouseId === filters.warehouse)
    .filter((s) => !filters.branch || group(s)?.branchId === filters.branch)
    .filter((s) => !filters.carrier || (group(s)?.carrierId ?? "propio") === filters.carrier)
    .filter((s) => !filters.zone || shop(s).zone === filters.zone)
    // En el envío rápido, lo recién recibido va primero.
    .sort((a, b) => (config.quickOnly ? Number(hasQuickDoc(b)) - Number(hasQuickDoc(a)) : 0) || sortKey(a).localeCompare(sortKey(b), "es"));
  const page = usePager(rows, 25);
  const incidents = usePager(server.incidents.filter((i) => i.open), 10);
  const selected = server.stops.find((s) => s.id === open);
  const filtered = quick !== "todas" || Object.values(filters).some(Boolean);
  const select = (label: string, key: keyof typeof filters, options: { id: string; name: string }[]) => (
    <select className={inputClass} aria-label={label} value={filters[key]} onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}>
      <option value="">{label}: todos</option>
      {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
  );

  function create(drafts: Draft[], origin = "Creada en la oficina") {
    const result = addDeliveries(server, config, drafts, nowIso(server.today), origin);
    office(() => result.data);
    setMessage(`${count(result.created, "factura añadida", "facturas añadidas")}${result.duplicated ? `, ${count(result.duplicated, "duplicada descartada", "duplicadas descartadas")}` : ""}.`);
    setSheet(undefined);
  }

  function receive(method: IntroMethod) {
    const { file, rows: incoming } = sampleImport(server, method);
    create(incoming.map((r) => ({ client: r.client, address: r.address, invoiceRef: r.invoiceRef, lines: r.lines, date: server.today })), `Entrada automática por ${methodNames[method]} (${file})`);
  }

  const canCreate = !config.quickOnly && config.intro.includes("manual");
  const canImport = !config.quickOnly && fileMethods.some((m) => config.intro.includes(m));
  const automatic = config.quickOnly ? [] : autoMethods.filter((m) => config.intro.includes(m));
  const autoLabels: Partial<Record<IntroMethod, [string, typeof Mail]>> = { correo: ["Simular correo entrante", Mail], erp: ["Sincronizar ERP", Server], api: ["Simular petición API", Plug] };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold tracking-tight">Panel de empresa</h1>
        <div className="flex flex-wrap gap-2" data-tour="alta" hidden={paused}>
          {canCreate && <button type="button" className={buttonClass("primary", "sm")} onClick={() => setSheet("new")}><Plus className="size-4" aria-hidden="true" /> Nueva entrega</button>}
          {canImport && <button type="button" className={buttonClass("soft", "sm")} onClick={() => setSheet("import")}><Upload className="size-4" aria-hidden="true" /> Importar</button>}
          {config.autoAssign && (
            <button type="button" className={buttonClass("soft", "sm")} onClick={() => {
              const result = autoAssign(server, unit, nowIso(server.today));
              office(() => result.data);
              setMessage(result.assigned ? `${count(result.assigned, "entrega asignada", "entregas asignadas")} por zona.` : "No hay entregas sin asignar.");
            }}><Workflow className="size-4" aria-hidden="true" /> Asignar pendientes por zona</button>
          )}
        </div>
      </div>
      {section !== "discrepancias" && <DiscrepancyBanner total={disputes} onOpen={() => setSection("discrepancias")} />}
      {message && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-900">{message}</p>}
      {config.quickOnly && <p className="rounded-xl bg-brand-50 p-3 text-sm font-semibold">Modalidad de envío rápido: las entregas nacen en el móvil al fotografiar el documento. No se preparan ni asignan desde la oficina.</p>}
      {!config.quickOnly && !canCreate && !canImport && !automatic.length && <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">Ningún método de entrada desde la oficina está activado. Actívalo en Configurar.</p>}

      {automatic.length > 0 && (
        <Panel title="Entradas automáticas (simuladas)">
          <div className="flex flex-wrap gap-2">
            {automatic.map((m) => {
              const [label, Icon] = autoLabels[m]!;
              return <button key={m} type="button" className={buttonClass("soft", "sm")} onClick={() => receive(m)}><Icon className="size-4" aria-hidden="true" /> {label}</button>;
            })}
          </div>
          {config.intro.includes("api") && (
            <details className="mt-2 text-sm">
              <summary className="min-h-10 cursor-pointer py-2 font-semibold text-brand-600">Ejemplo de petición API</summary>
              <pre className="overflow-x-auto rounded-xl bg-ink-900 p-3 text-xs text-white">{`POST /v1/entregas\n${JSON.stringify(sampleImport(server, "api").rows, null, 2)}`}</pre>
            </details>
          )}
        </Panel>
      )}
      {config.autoAssign && (
        <Panel title="Reglas de asignación por zona">
          <ul className="grid gap-1 text-sm sm:grid-cols-2">
            {zones.map((z) => <li key={z}>Zona {z} → <b>{ruleGroup(server, unit, z).name}</b></li>)}
          </ul>
        </Panel>
      )}

      <div data-tour="secciones"><Segmented label="Sección del panel" value={section} onChange={setSection} options={[
        { id: "entregas", label: "Entregas" },
        ...(embedded ? [] : [{ id: "asignaciones" as const, label: "Asignaciones" }]),
        { id: "discrepancias", label: disputes ? `Discrepancias (${disputes})` : "Discrepancias" },
        { id: "envios", label: "Envíos" },
        { id: "archivos", label: "Archivos" },
        { id: "automatizaciones", label: "Reglas" },
        ...(embedded ? [] : [{ id: "resumen" as const, label: "Resumen del día" }]),
      ]} /></div>

      {section === "resumen" && <DayReport data={server} config={config} both={{ entregas: true, recogidas: false }} />}
      {section === "asignaciones" && <Assignments data={server} config={config} office={office} word="entrega"
        work={(id, date) => server.stops.filter((s) => (id ? !s.org && s.assigned[unit] === id : isUnassigned(server, config, s)) && s.docs.some((d) => !s.resolutions[d.id]) && (!date || isDue(server.today, date, s.date, true))).map((s) => ({ id: s.id, name: shop(s).name, date: s.date, shopId: s.establishmentId }))}
        onMove={(from, to, date, only) => office((d) => moveWork(d, config, from, to, nowIso(d.today), date, only))} onPlace={(id, to) => office((d) => placeWork(d, config, id, to, nowIso(d.today)))}
        assigned={server.stops.filter((s) => !isUnassigned(server, config, s) && s.docs.some((d) => !s.resolutions[d.id])).map((s) => ({ id: s.id, name: shop(s).name, date: s.date, zone: shop(s).zone, assigned: s.assigned, org: s.org }))}
        agenda={server.stops.map((s) => ({ id: s.id, name: shop(s).name, shopId: s.establishmentId, date: s.date, order: s.order, assigned: s.assigned, org: s.org, open: s.docs.some((d) => !s.resolutions[d.id]) }))} onPrepare={(plan) => office((d) => prepareDay(d, config, plan, nowIso(d.today)))}
        onReorganize={(moves) => office((d) => reorganize(d, config, moves, nowIso(d.today)))} />}
      {section === "entregas" && (
        <>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5" data-tour="cifras">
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
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6" data-tour="filtros">
              <label className="relative lg:col-span-2">
                <span className="sr-only">Buscar cliente, dirección o factura</span>
                <Search className="pointer-events-none absolute top-3.5 left-3 size-4 text-ink-500" aria-hidden="true" />
                <input className={`${inputClass} pl-9`} placeholder="Buscar cliente o factura" value={filters.text} onChange={(e) => setFilters({ ...filters, text: e.target.value })} />
              </label>
              {!config.solo && select("Trabajador", "worker", server.workers)}
              {hasVehicles && select("Vehículo", "vehicle", server.vehicles)}
              {unit !== "trabajador" && unit !== "vehiculo" && select(unitName[unit], "group", [...groups, { id: "ninguno", name: "Sin asignar" }, ...(server.stops.some((s) => s.org) ? [{ id: "anterior", name: "Organización anterior" }] : [])])}
              {uses(config, "zona") && unit !== "zona" && select("Zona", "zone", zones.map((z) => ({ id: z, name: z })))}
              {uses(config, "turno") && select("Turno", "shift", shifts)}
              {uses(config, "almacen") && select("Almacén", "warehouse", server.warehouses)}
              {uses(config, "delegacion") && select("Delegación", "branch", server.branches)}
              {uses(config, "transportista") && select("Transportista", "carrier", [{ id: "propio", name: "Equipo propio" }, ...server.carriers])}
              <input type="date" className={inputClass} aria-label="Filtrar por fecha" value={filters.date} onChange={(e) => setFilters({ ...filters, date: e.target.value })} />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <select className={`${inputClass} w-auto!`} aria-label="Filtrar por estado" value={quick} onChange={(e) => setQuick(e.target.value as Quick)}>
                <option value="todas">Estado: todos</option>
                {counters.slice(1).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
              <select className={`${inputClass} w-auto!`} aria-label="Ordenar por" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                {sorts.map(([id, name]) => <option key={id} value={id}>Orden: {name}</option>)}
              </select>
              <span role="status" className="font-semibold">{count(rows.length, "resultado")}</span>
              {filtered && <button type="button" className="min-h-11 font-semibold text-brand-600 underline" onClick={() => { setQuick("todas"); setFilters(noFilters); }}>Quitar filtros</button>}
            </div>

            <table className="mt-3 hidden w-full text-left text-sm lg:table">
              <thead className="text-ink-500">
                <tr>{["Cliente", "Fecha", unitName[unit], ...(unit === "trabajador" ? [] : ["Personas"]), ...(vehicleColumn ? ["Vehículo"] : []), "Facturas", "Unidades", "Estado", "Documentación"].map((h) => <th key={h} className="py-2 pr-3 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody>
                {page.shown.map((s) => (
                  <tr key={s.id} className="border-t border-line">
                    <td className="py-2 pr-3"><button type="button" onClick={() => setOpen(s.id)} className="min-h-10 text-left font-bold text-brand-600 underline-offset-2 hover:underline">{shop(s).name}</button></td>
                    <td className="pr-3 tabular-nums">{s.date.slice(8)}/{s.date.slice(5, 7)}</td>
                    <td className="pr-3">{groupName(s)}</td>
                    {unit !== "trabajador" && <td className="pr-3">{people(s)}</td>}
                    {vehicleColumn && <td className="pr-3">{vehicleName(s)}</td>}
                    <td className="pr-3 tabular-nums">{s.docs.length}</td>
                    <td className="pr-3 tabular-nums">{quantities(s).total}</td>
                    <td className="pr-3"><StatusBadge status={status(s)} /></td>
                    <td><DocBadge status={docStatus(server, s.id)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="mt-3 space-y-2 lg:hidden">
              {page.shown.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => setOpen(s.id)} className="w-full rounded-xl border border-line p-3 text-left">
                    <span className="flex items-start justify-between gap-2"><b>{shop(s).name}</b><StatusBadge status={status(s)} /></span>
                    <span className="block text-sm text-ink-500">{groupName(s)} · {count(s.docs.length, "factura")} · {count(quantities(s).total, "unidad", "unidades")}</span>
                  </button>
                </li>
              ))}
            </ul>
            {page.pager}
          </Panel>

          <Panel title="Incidencias abiertas">
            <ul className="space-y-2 text-sm">
              {incidents.shown.map((i) => {
                const stop = server.stops.find((s) => s.id === i.stopId)!;
                return (
                  <li key={i.id} className="flex flex-wrap items-start justify-between gap-2 rounded-xl bg-mist p-3">
                    <span><b>{i.title}</b> · <button type="button" className="min-h-11 text-left font-semibold text-brand-600 underline" onClick={() => setOpen(stop.id)}>{shop(stop).name}</button><br />{i.detail}</span>
                    <ResolveIncident title={i.title} onClose={(solution) => office((d) => closeIncidents(d, { ids: [i.id], by: "La oficina", solution }, nowIso(d.today)))} />
                  </li>
                );
              })}
              {!server.incidents.some((i) => i.open) && <li className="text-ink-500">Ninguna.</li>}
            </ul>
            {incidents.pager}
          </Panel>
        </>
      )}

      {section === "discrepancias" && <div data-tour="discrepancias"><DiscrepanciesSection /></div>}
      {section === "envios" && <div data-tour="envios"><SendsSection /></div>}
      {section === "archivos" && <FilesSection />}
      {section === "automatizaciones" && <RulesSection />}

      <Sheet open={Boolean(selected)} onClose={() => setOpen(undefined)} title={selected ? shop(selected).name : ""}>
        {selected && <DeliveryDetail key={`${selected.id}-${unit}`} stop={selected} />}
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

function SendsSection() {
  const { server, config, failSend, setFailSend } = useDeliveries();
  const [destination, setDestination] = useState("");
  const [limit, setLimit] = useState(5);
  const sends = server.sends.filter((s) => !destination || s.destination === destination);
  const batches = [...new Set(sends.map((s) => `${s.stopId}-${s.batch}`))];
  const visible = new Set(batches.slice(0, limit));
  const shown = sends.filter((s) => visible.has(`${s.stopId}-${s.batch}`));
  return (
    <div className="space-y-3">
      <p className="rounded-xl bg-brand-50 p-3 text-sm">
        <b>Envíos simulados: no sale nada de tu navegador.</b> Destinos activos: {config.destinations.map((d) => destinations.find((x) => x.id === d)!.label).join(", ") || "ninguno"}.
        {config.review && !config.quickOnly ? (config.auto.on ? " Lo que cumple tus condiciones sale solo; el resto espera revisión." : " La oficina revisa antes de enviar.") : " Se envía directamente."}
      </p>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <select className={`${inputClass} w-auto!`} aria-label="Filtrar por destino" value={destination} onChange={(e) => { setDestination(e.target.value); setLimit(5); }}>
          <option value="">Destino: todos</option>
          {destinations.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
        </select>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" className="size-5 accent-brand-600" checked={failSend} onChange={(e) => setFailSend(e.target.checked)} /> Simular un fallo en el próximo envío
        </label>
        <span role="status" className="font-semibold">{count(sends.length, "envío")}</span>
      </div>
      <SendGroups sends={shown} />
      {!sends.length && <p className="rounded-xl bg-white p-3 text-sm shadow-card">No hay envíos.</p>}
      {batches.length > limit && <button type="button" className={buttonClass("soft", "md", "w-full")} onClick={() => setLimit(limit + 10)}>Ver más ({batches.length - limit})</button>}
    </div>
  );
}

type Folder = { folders: Map<string, Folder>; files: { name: string; archived: boolean }[] };

function FolderView({ folder, depth, eager }: { folder: Folder; depth: number; /** Con muchos archivos, cada carpeta se rellena al abrirla. */ eager: boolean }) {
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  return (
    <ul className={depth ? "ml-3 border-l border-line pl-2" : ""}>
      {[...folder.folders].map(([name, child]) => (
        <li key={name}>
          <details open={depth === 0 && eager} onToggle={(e) => { if (e.currentTarget.open && !opened[name]) setOpened({ ...opened, [name]: true }); }}>
            <summary className="min-h-10 cursor-pointer py-2 font-semibold"><FolderOpen className="mr-1 inline size-4 text-brand-600" aria-hidden="true" />{name}</summary>
            {(eager || opened[name]) && <FolderView folder={child} depth={depth + 1} eager={eager} />}
          </details>
        </li>
      ))}
      {folder.files.map((f, i) => (
        <li key={`${f.name}-${i}`} className="py-0.5 text-xs break-all">{f.name}{f.archived && <> <Badge tone="green">Archivado</Badge></>}</li>
      ))}
    </ul>
  );
}

function FilesSection() {
  const { server, config } = useDeliveries();
  const [text, setText] = useState("");
  const words = text.trim().toLowerCase();
  const root: Folder = { folders: new Map(), files: [] };
  let total = 0;
  for (const stop of server.stops)
    for (const file of stopFiles(server, config, stop)) {
      const path = filePath(server, config, stop, file);
      if (words && !path.toLowerCase().includes(words)) continue;
      const parts = path.split(" / ");
      let node = root;
      for (const part of parts.slice(0, -1)) {
        if (!node.folders.has(part)) node.folders.set(part, { folders: new Map(), files: [] });
        node = node.folders.get(part)!;
      }
      node.files.push({ name: parts[parts.length - 1], archived: Boolean(stop.archivedAt) });
      total += 1;
    }
  const order = config.fileBy.map((k) => fileKeys.find((x) => x.id === k)!.label).join(" / ") || "sin carpetas";
  return (
    <Panel title="Archivo documental">
      <p className="mb-2 text-sm text-ink-500">{count(total, "archivo")}. Organizado por: <b>{order}</b>. Se cambia en Configurar, paso 6.</p>
      <input type="search" className={`${inputClass} mb-2`} aria-label="Buscar en el archivo" placeholder="Cliente, factura o fecha" value={text} onChange={(e) => setText(e.target.value)} />
      {total ? <div className="text-sm"><FolderView key={words} folder={root} depth={0} eager={total <= 200} /></div> : <p className="text-sm text-ink-500">Ningún archivo coincide.</p>}
    </Panel>
  );
}

function RulesSection() {
  const { server, config } = useDeliveries();
  return (
    <div className="space-y-4">
      <Panel title="Reglas activas y sus ejecuciones">
        <ul className="space-y-2 text-sm">
          {config.rules.filter((r) => r.active).map((rule) => {
            const runs = server.runs.filter((r) => r.ruleId === rule.id && !r.closed);
            return (
              <li key={rule.id} className="rounded-xl border border-line p-3">
                <p className="font-bold">{triggerLabel(rule)} → {actionLabel(rule)}</p>
                <p><Badge tone={runs.length ? "green" : "neutral"}>{count(runs.length, "ejecución", "ejecuciones")}</Badge></p>
                {runs[0] && <p className="text-ink-700">Última ({time(runs[0].at)}): {runs[0].text.split(": ").slice(1).join(": ")}</p>}
              </li>
            );
          })}
          {!config.rules.some((r) => r.active) && <li className="text-ink-500">No hay reglas activas.</li>}
        </ul>
        <p className="mt-2 text-sm text-ink-500">Las reglas se ejecutan cuando la empresa recibe un registro del móvil. Los datos de ejemplo previos no cuentan.</p>
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Avisos a la oficina">
          <ul className="space-y-1 text-sm">
            {server.alerts.filter((a) => a.audience !== "almacen").map((a) => <li key={a.id}><Badge tone={a.closed ? "neutral" : "amber"}>{{ trafico: "Tráfico", responsable: "Responsable", administracion: "Administración", almacen: "Almacén" }[a.audience]}</Badge> {a.text}{a.closed && <b> {a.closed}.</b>}</li>)}
            {!server.alerts.some((a) => a.audience !== "almacen") && <li className="text-ink-500">Ninguno.</li>}
          </ul>
        </Panel>
        <Panel title="Informes generados">
          <ul className="space-y-1 text-sm">
            {server.reports.map((r) => (
              <li key={r.id}>
                <details>
                  <summary className="min-h-10 cursor-pointer py-2 font-semibold">{r.title} · {time(r.at)}</summary>
                  <ul className="rounded-xl bg-mist p-2">{r.closed && <li><b>{r.closed}.</b></li>}{r.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
                </details>
              </li>
            ))}
            {!server.reports.length && <li className="text-ink-500">Ninguno.</li>}
          </ul>
        </Panel>
      </div>
      <Panel title="Registro de actividad">
        <ul className="max-h-64 space-y-1 overflow-y-auto text-sm" tabIndex={0} aria-label="Registro de actividad">
          {server.log.map((l) => <li key={l.id}><span className="text-ink-500 tabular-nums">{time(l.at)}</span> · {l.text}</li>)}
          {!server.log.length && <li className="text-ink-500">Sin actividad todavía.</li>}
        </ul>
      </Panel>
    </div>
  );
}

function NewDelivery({ onCreate }: { onCreate: (draft: Draft) => void }) {
  const { server, config } = useDeliveries();
  const draft = useDraft(`alta-entrega|${server.today}`, () => ({ shopId: server.establishments[0].id, fresh: { client: "", address: "" }, invoice: "", lines: [{ name: "", qty: 1, price: 0 }], date: server.today, groupId: null as string | null }));
  const { shopId, fresh, invoice, lines, date } = draft.value;
  const set = (next: Partial<typeof draft.value>) => draft.set((d) => ({ ...d, ...next }));
  const setLines = (next: typeof lines) => set({ lines: next });
  const unit = config.assignBy;
  const known = server.establishments.find((e) => e.id === shopId);
  // Quién suele ir viene ya elegido y a la vista. Lo que elija la persona, aunque sea «Sin asignar», manda.
  const usual = useMemo(() => (config.solo || config.autoAssign ? undefined : usualGroups(server, config)), [server, config]);
  const proposed = known && usual?.(shopId);
  const groupId = draft.value.groupId ?? proposed?.groupId ?? "";
  // Primero lo que ya se ha llevado a ese cliente.
  const products = [...new Set([...server.stops.filter((s) => s.establishmentId === shopId), ...server.stops.slice(0, 60)].flatMap((s) => s.docs.flatMap((d) => d.lines.map((l) => l.name))))].slice(0, 40);
  const client = known?.name ?? fresh.client;
  const address = known?.address ?? fresh.address;
  const repeated = Boolean(invoice.trim()) && invoiceExists(server, invoice);
  const change = (i: number, patch: Partial<(typeof lines)[number]>) => setLines(lines.map((l, n) => (n === i ? { ...l, ...patch } : l)));

  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (repeated) return; draft.clear(); onCreate({ client, address, invoiceRef: invoice, lines, date, groupId: groupId || undefined }); }}>
      <Recovered draft={draft} />
      <ShopSelect label="Cliente" shops={server.establishments} value={shopId} onChange={(shopId) => set({ shopId })} fresh="Cliente nuevo…" />
      {!known && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Field label="Nombre"><input required className={inputClass} value={fresh.client} onChange={(e) => set({ fresh: { ...fresh, client: e.target.value } })} /></Field>
          <Field label="Dirección"><input required className={inputClass} value={fresh.address} onChange={(e) => set({ fresh: { ...fresh, address: e.target.value } })} /></Field>
        </div>
      )}
      <Field label="Número de factura"><input required className={inputClass} placeholder="F-5001" value={invoice} onChange={(e) => set({ invoice: e.target.value })} /></Field>
      {repeated && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900">Esa factura ya existe.</p>}
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-ink-700">Productos</legend>
        <datalist id="productos-conocidos">{products.map((p) => <option key={p} value={p} />)}</datalist>
        {lines.map((line, i) => (
          <div key={i} className="grid grid-cols-[1fr_4.5rem_auto] gap-2">
            <input required className={inputClass} aria-label={`Producto ${i + 1}`} placeholder="Producto" list="productos-conocidos" value={line.name} onChange={(e) => change(i, { name: e.target.value })} />
            <input required type="number" min="1" className={inputClass} aria-label={`Cantidad ${i + 1}`} value={line.qty} onChange={(e) => change(i, { qty: Math.max(1, Math.floor(Number(e.target.value))) })} />
            <button type="button" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, n) => n !== i))} aria-label={`Quitar producto ${i + 1}`} className="grid size-11 place-items-center disabled:opacity-30"><Trash2 className="size-4" aria-hidden="true" /></button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass("soft", "sm")} onClick={() => setLines([...lines, { name: "", qty: 1, price: 0 }])}>Añadir producto</button>
          <PasteLines known={products} onAdd={(pasted) => setLines([...lines.filter((l) => l.name.trim()), ...pasted.map((l) => ({ name: l.name, qty: l.qty, price: l.price ?? 0 }))])} />
        </div>
      </fieldset>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Fecha"><input type="date" required className={inputClass} value={date} onChange={(e) => set({ date: e.target.value })} /></Field>
        {!config.solo && <div><Field label={`Asignar a (${unitName[unit].toLowerCase()})`}>
          <select className={inputClass} value={groupId} onChange={(e) => set({ groupId: e.target.value })}>
            <option value="">{config.autoAssign ? "Según las reglas de zona" : "Sin asignar"}</option>
            {server.groups[unit].map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </Field>{proposed && groupId === proposed.groupId && <UsualNote why={proposed.why} />}</div>}
      </div>
      <Autosaved draft={draft} pending="Hasta que la crees, no existe para nadie más." />
      <button type="submit" disabled={repeated} className={buttonClass("primary", "md", "w-full disabled:opacity-50")}>Crear entrega</button>
    </form>
  );
}
