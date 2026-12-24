"use client";

/** Panel de una empresa ya configurada. Lo que se ve depende de su configuración permanente y del trabajo que tiene. */
import { count } from "@/features/common/text";
import { Building2, CalendarClock, Compass, Settings2, Smartphone, TriangleAlert, Warehouse } from "lucide-react";
import { useMemo, useState } from "react";
import { DemoShell } from "@/components/demo/DemoShell";
import { Badge, Panel, Segmented, Sheet } from "@/components/demo/ui";
import { CompanyView as DeliveriesView } from "@/components/deliveries/CompanyView";
import { WarehouseView as DeliveriesWarehouse } from "@/components/deliveries/WarehouseView";
import { useHelp, useHelpScreen, type HelpScreen } from "@/components/help/HelpProvider";
import { CompanyView as PickupsView, PickupAssignments } from "@/components/pickups/CompanyView";
import { NextVisit } from "@/components/pickups/NextVisit";
import { WarehouseView as PickupsWarehouse } from "@/components/pickups/WarehouseView";
import { DayReport } from "@/components/demo/DayReport";
import { Inbox } from "@/components/inbox/Inbox";
import { buttonClass } from "@/components/ui/Button";
import { planned } from "@/features/catalog/catalog";
import type { Access } from "@/features/catalog/storage";
import type { GroupId, Module } from "@/features/catalog/types";
import { withTour } from "@/features/help/progress";
import type { Place } from "@/features/help/types";
import { stopStatus } from "@/features/deliveries/logic";
import { decisions, pendingDecisions, splitPostponed } from "@/features/inbox/inbox";
import { stats } from "@/features/pickups/logic";
import { openVisits } from "@/features/pickups/planning";
import { DeliveriesBridge, usePickups } from "@/features/pickups/store";
import { ConfigCenter, type ConfigView } from "./ConfigCenter";
import { TeamApp } from "./TeamApp";

const tabs = [
  { id: "empresa", label: "Panel", icon: Building2 },
  { id: "trabajador", label: "Trabajador", icon: Smartphone },
  { id: "almacen", label: "Almacén", icon: Warehouse },
  { id: "config", label: "Configuración", icon: Settings2 },
] as const;
type Tab = (typeof tabs)[number]["id"];
type Section = "inicio" | "asignaciones" | "resumen" | Module;
/** Pasos de los asistentes de cada demostración, en el orden de sus apartados. */
const wizard: Record<Module, GroupId[]> = {
  entregas: ["funciones", "entrada", "asignacion", "control", "pruebas", "consulta", "destino", "reglas", "seguimiento"],
  recogidas: ["funciones", "entrada", "asignacion", "condiciones", "justificantes", "seguimiento", "consulta", "destino", "reglas_recogidas"],
};
const functions = [{ id: "entregas", name: "Entregas" }, { id: "recogidas", name: "Recogidas" }] as const;
const nameOf = (m: Module) => functions.find((f) => f.id === m)!.name;

export function CompanyPanel({ access, save, onRestart }: { access: Access; save: (next: Access) => void; onRestart: () => void }) {
  const { server, config, setConfig, pending, reset } = usePickups();
  const { setActive, progress, updateProgress } = useHelp();
  const [tab, setTab] = useState<Tab>("empresa");
  const [section, setSection] = useState<Section>("inicio");
  const [depot, setDepot] = useState<Module>("entregas");
  const [group, setGroup] = useState<GroupId>("funciones");
  const [configView, setConfigView] = useState<ConfigView>("apartados");
  const [confirming, setConfirming] = useState(false);
  const [round, setRound] = useState(0);
  const show = (next: Tab) => { setTab(next); window.scrollTo({ top: 0, behavior: "instant" }); };

  /** Hay trabajo o historial, aunque la funcionalidad esté desactivada. */
  const exists: Record<Module, boolean> = { entregas: server.deliveries.stops.length > 0, recogidas: server.orders.length > 0 };
  const shown = functions.map((f): Module => f.id).filter((m) => config.modules[m] || exists[m]);
  const label = (m: Module) => (config.modules[m] ? nameOf(m) : `${nameOf(m)} (desactivada)`);
  const loose = openVisits(server, config).length;
  const undecided = useMemo(() => pendingDecisions(splitPostponed(server, decisions(server, config)).now), [server, config]);
  const startOver = () => { setRound(round + 1); setSection("inicio"); show("empresa"); setConfirming(false); };
  const openGroup = (id: GroupId) => { setGroup(id); setConfigView("apartados"); show("config"); };

  const visit = (place: Partial<Place>) => {
    const module = place.href?.startsWith("/funcionalidades/entregas/demo") ? "entregas" : place.href?.startsWith("/funcionalidades/recogidas/demo") ? "recogidas" : undefined;
    if (module && !shown.includes(module)) return false;
    if (!module && !place.href?.startsWith("/primer-acceso")) return false;
    const next = (place.tab ?? "empresa") as Tab;
    // Los momentos del primer acceso tienen su equivalente dentro de Configuración.
    if (next === "config") setConfigView(place.phase === "preguntas" ? "preguntas" : place.phase === "propuesta" ? "guardadas" : place.phase === "resumen" ? "activas" : "apartados");
    if (next === "config") { const id = place.group ?? (module && place.step !== undefined ? wizard[module][place.step] : undefined); if (id) setGroup(id); }
    if (module && next === "empresa") setSection(module);
    if (module && next === "almacen") setDepot(module);
    if (!module && next === "empresa") setSection(place.anchor === "resumen-dia" ? "resumen" : place.anchor === "jornadas" || place.anchor === "preparar-dia" || place.anchor?.startsWith("ayuda-comun.asignaciones") ? "asignaciones" : "inicio");
    if (next !== tab) show(next);
    return true;
  };
  const here: HelpScreen["module"] = tab === "empresa" && (section === "entregas" || section === "recogidas") ? section : tab === "trabajador" ? (config.modules.recogidas ? "recogidas" : "entregas") : tab === "almacen" ? (shown.includes(depot) ? depot : shown[0]) : "configuracion";
  useHelpScreen({ module: here, tab, phase: "panel", goTo: (id) => show(id as Tab), config, answers: access.answers, visit });

  const tourDone = progress?.tours["configuracion.panel"];
  return (
    <DemoShell name="Tu empresa" backHref="/" tabs={[...tabs]} tab={tab} onTab={show} onReset={() => setConfirming(true)} welcome={false}
      note="Datos ficticios. Este navegador recuerda tu configuración y tus asignaciones habituales; las operaciones de ejemplo se pierden al recargar. No se envía nada.">
      {pending > 0 && (tab === "empresa" || tab === "almacen") && <p role="status" className="mb-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">Los móviles tienen {count(pending, "operación", "operaciones")} sin sincronizar: todavía no aparecen aquí.</p>}
      <div key={round} className="space-y-4">
        {tab === "empresa" && (
          <>
            <div data-tour="apartados"><Segmented label="Apartado del panel" value={section} onChange={setSection} options={[{ id: "inicio", label: `Inicio${undecided ? ` (${undecided} por decidir)` : ""}` }, ...shown.map((m) => ({ id: m, label: label(m) })), { id: "asignaciones", label: `Asignaciones${loose ? ` (${loose} sin asignar)` : ""}` }, { id: "resumen", label: "Resumen del día" }]} /></div>
            {loose > 0 && section !== "asignaciones" && section !== "inicio" && (
              <p className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900"><TriangleAlert className="size-5 shrink-0" aria-hidden="true" /> {loose === 1 ? "1 visita sin asignar: nadie la tiene en su móvil." : `${loose} visitas sin asignar: nadie las tiene en su móvil.`}
                <button type="button" className="min-h-11 underline" onClick={() => setSection("asignaciones")}>Asignar{loose === 1 ? "la" : "las"}</button></p>
            )}
            {section === "inicio" && <Home shown={shown} label={label} onOpen={setSection} onConfig={() => show("config")} onTour={() => setActive({ kind: "tour", id: "configuracion.panel", step: 0 })}
              invite={Boolean(progress) && !tourDone} onDismiss={() => updateProgress((p) => withTour(p, "configuracion.panel", { step: 0, state: "saltado" }))} />}
            {(section === "entregas" || section === "recogidas") && !config.modules[section] && (
              <p className="rounded-xl bg-white p-3 text-sm shadow-card"><b>{nameOf(section)} está desactivada.</b> No se crean operaciones nuevas, pero aquí sigue todo lo que había: puedes terminarlo y consultar su historial. <button type="button" className="min-h-11 font-semibold text-brand-600 underline" onClick={() => openGroup("funciones")}>Volver a activarla</button></p>
            )}
            {section === "entregas" && <DeliveriesBridge><DeliveriesView embedded paused={!config.modules.entregas} /></DeliveriesBridge>}
            {section === "recogidas" && <><NextVisit /><PickupsView embedded paused={!config.modules.recogidas} /></>}
            {section === "resumen" && <DayReport data={server.deliveries} config={config.shared} pickups={{ data: server, config }} both={{ entregas: shown.includes("entregas"), recogidas: shown.includes("recogidas") }} />}
            {section === "asignaciones" && <><h1 className="text-2xl font-extrabold tracking-tight">Asignaciones</h1><PickupAssignments /></>}
          </>
        )}
        {tab === "almacen" && (
          <>
            {shown.length > 1 && <Segmented label="Qué llega al almacén" value={shown.includes(depot) ? depot : shown[0]} onChange={setDepot} options={shown.map((m) => ({ id: m, label: m === "entregas" ? "Vuelve del reparto" : "Llega de recogidas" }))} />}
            {(shown.includes(depot) ? depot : shown[0]) === "entregas" ? <DeliveriesBridge><DeliveriesWarehouse /></DeliveriesBridge> : <PickupsWarehouse />}
          </>
        )}
        {/* Sigue montada para no perder el borrador al mirar otra pantalla. */}
        <div hidden={tab !== "config"}><ConfigCenter visible={tab === "config"} view={configView} setView={setConfigView} access={access} current={config} group={group} setGroup={setGroup} onForget={onRestart} onToday={() => { setSection("asignaciones"); show("empresa"); }}
          onSave={(next) => save({ ...access, ...next })} onApply={(next, saved) => { setConfig(next); save({ ...access, config: next, saved, done: true }); }} /></div>
        {/* El móvil se mantiene montado para conservar la pantalla al cambiar de perspectiva. */}
        <div hidden={tab !== "trabajador"}><TeamApp /></div>
      </div>
      <Sheet open={confirming} onClose={() => setConfirming(false)} title="¿Qué quieres reiniciar?">
        <div className="space-y-3">
          <button type="button" className={buttonClass("primary", "md", "w-full")} onClick={() => { reset(); startOver(); }}>Los datos de ejemplo</button>
          <p className="text-sm text-ink-500">Tu configuración y tus asignaciones habituales se quedan como están.</p>
          <button type="button" className={buttonClass("soft", "md", "w-full max-sm:whitespace-normal")} onClick={() => { void import("@/features/scale/company").then(({ bigCompany }) => { reset(bigCompany); startOver(); }); }}>Probar con una empresa grande</button>
          <p className="text-sm text-ink-500">100 trabajadores, 100 vehículos, 1.000 facturas y 200 recogidas inventadas, con tu configuración. Así ves cómo se trabaja con mucho volumen.</p>
          <button type="button" className={buttonClass("outline", "md", "w-full")} onClick={onRestart}>Todo: volver al primer acceso</button>
          <p className="text-sm text-ink-500">Borra también la configuración y las asignaciones habituales guardadas en este navegador.</p>
        </div>
      </Sheet>
    </DemoShell>
  );
}

function Home({ shown, label, onOpen, onConfig, onTour, invite, onDismiss }: { shown: Module[]; label: (m: Module) => string; onOpen: (s: Section) => void; onConfig: () => void; onTour: () => void; invite: boolean; onDismiss: () => void }) {
  const { server, config } = usePickups();
  const today = server.deliveries.stops.filter((s) => s.date === server.today);
  const done = today.filter((s) => !["pendiente", "reparto"].includes(stopStatus(s, server.today, config.shared.assignBy))).length;
  const orders = stats(server);
  const figures: Record<Module, [string, string]> = { entregas: [`${today.length - done}`, `entregas por hacer hoy de ${today.length}`], recogidas: [`${orders.open}`, "órdenes de recogida abiertas"] };
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold tracking-tight">Tu empresa, hoy</h1>
      <DeliveriesBridge><Inbox /></DeliveriesBridge>
      {invite && (
        <section aria-labelledby="conoce" className="rounded-2xl bg-ink-900 p-4 text-white">
          <h2 id="conoce" className="flex items-center gap-2 text-lg font-extrabold"><Compass className="size-6 shrink-0" aria-hidden="true" /> Conoce tu panel</h2>
          <p className="mt-1 mb-3 text-slate-300">Un recorrido corto, solo por lo que has activado.</p>
          <button type="button" className={buttonClass("soft", "sm")} onClick={onTour}>Empezar</button>
          <button type="button" onClick={onDismiss} className="min-h-11 px-3 text-sm font-semibold underline">Ahora no</button>
        </section>
      )}
      <ul className="grid gap-3 sm:grid-cols-2" data-tour="funciones-activas">
        {shown.map((m) => (
          <li key={m} className="rounded-2xl bg-white p-4 shadow-card">
            <h2 className="text-lg font-extrabold">{label(m)}</h2>
            <p className="my-2"><span className="text-3xl font-extrabold tabular-nums">{figures[m][0]}</span> {figures[m][1]}</p>
            <button type="button" className={buttonClass("soft", "sm")} onClick={() => onOpen(m)}>Abrir {m}</button>
          </li>
        ))}
        <li className="rounded-2xl bg-white p-4 shadow-card">
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><CalendarClock className="size-5 text-brand-600" aria-hidden="true" /> Asignaciones de cada día</h2>
          <p className="my-2 text-ink-700">Quién trabaja, con qué vehículo y dónde. Es lo único que cambia a diario.</p>
          <button type="button" className={buttonClass("soft", "sm")} onClick={() => onOpen("asignaciones")}>Abrir asignaciones</button>
        </li>
        <li className="rounded-2xl bg-white p-4 shadow-card">
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><Settings2 className="size-5 text-brand-600" aria-hidden="true" /> Configuración permanente</h2>
          <p className="my-2 text-ink-700">Cómo trabaja tu empresa. Se mantiene hasta que la cambies.</p>
          <button type="button" className={buttonClass("soft", "sm")} onClick={onConfig}>Abrir configuración</button>
        </li>
      </ul>
      <Panel title="Previstas" action={<Badge>Todavía no existen</Badge>}>
        <p className="mb-2 text-sm text-ink-500">Se podrán activar aquí cuando estén hechas. No hay fechas anunciadas.</p>
        <ul className="flex flex-wrap gap-2">{planned.map((p) => <li key={p.id} className="rounded-full bg-mist px-3 py-1 text-sm">{p.name}</li>)}</ul>
      </Panel>
    </div>
  );
}
