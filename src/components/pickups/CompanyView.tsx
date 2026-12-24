"use client";

import { count } from "@/features/common/text";
import { Plus, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { usePager } from "@/components/demo/Pager";
import { SendList } from "@/components/demo/SendList";
import { ShopSelect } from "@/components/demo/ShopSelect";
import { UsualNote } from "@/components/demo/Suggestions";
import { usualGroups } from "@/features/deliveries/suggest";
import { Badge, Choice, Field, inputClass, Panel, Segmented, Sheet } from "@/components/demo/ui";
import { InfoTip } from "@/components/help/InfoTip";
import { DayReport } from "@/components/demo/DayReport";
import { buttonClass } from "@/components/ui/Button";
import { destinationName } from "@/features/deliveries/logic";
import { actions, triggers } from "@/features/pickups/config";
import { attemptTitle } from "@/features/pickups/files";
import { Assignments } from "@/components/assign/Assignments";
import { dayText, daysBetween, nextAction, nowIso, openRequests, orderById, orderStatus, personName, quantities, shopById, stats, statusLabels, time, tray, visitGroup, warnings, type OrderStatus } from "@/features/pickups/logic";
import { assignedVisits, changeCrews, reorganizeVisits, moveVisits, openVisits, cancelVisit, createVisit, prepareVisits, reassignVisit, workIndex } from "@/features/pickups/planning";
import { keepGroup } from "@/features/deliveries/service";
import { approveBatch, closeIncidents, retrySend } from "@/features/pickups/service";
import { ResolveIncident } from "@/components/demo/ResolveIncident";
import { usePickups } from "@/features/pickups/store";
import type { Order, Visit } from "@/features/pickups/types";
import { ImportOrders, NewOrder } from "./NewOrder";
import { OrderDetail, PlanForm } from "./OrderDetail";
import { OrderBadge, productText, Warnings } from "./parts";
import { Requests, ReviewSection, toReview } from "./Review";

type Section = "ordenes" | "asignaciones" | "pendientes" | "permisos" | "revisar" | "visitas" | "envios" | "avisos" | "resumen";

/** `embedded`: dentro del panel de la empresa, que tiene su propia pantalla de asignaciones. */
export function CompanyView({ embedded = false, paused = false }: { embedded?: boolean; /** Funcionalidad desactivada: se consulta y se termina lo que hay, sin crear nada nuevo. */ paused?: boolean }) {
  const { server, config } = usePickups();
  const [section, setSection] = useState<Section>("ordenes");
  const [open, setOpen] = useState<string>();
  const [sheet, setSheet] = useState<"nueva" | "importar">();
  const [message, setMessage] = useState("");
  const s = stats(server);
  const permits = openRequests(server).length;
  const review = toReview(server);
  const order = open ? orderById(server, open) : undefined;
  const sections: { id: Section; label: string }[] = [
    { id: "ordenes", label: "Órdenes" }, { id: "pendientes", label: "Pendientes" }, { id: "permisos", label: `Permisos${permits ? ` (${permits})` : ""}` }, { id: "revisar", label: `Por revisar${review ? ` (${review})` : ""}` },
    { id: "visitas", label: "Visitas" }, ...(embedded ? [] : [{ id: "asignaciones" as const, label: "Asignaciones" }]), { id: "envios", label: "Envíos" }, { id: "avisos", label: "Avisos y reglas" }, ...(embedded ? [] : [{ id: "resumen" as const, label: "Resumen del día" }]),
  ];
  const finish = (text: string) => { setSheet(undefined); setMessage(text); };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight">Recogidas de la empresa</h1>
        <div className="flex flex-wrap gap-2" data-tour="alta" hidden={paused}>
          {config.shared.intro.includes("manual") && <button type="button" className={buttonClass("primary", "sm")} onClick={() => setSheet("nueva")}><Plus className="size-4" aria-hidden="true" /> Nueva orden</button>}
          {config.shared.intro.some((m) => m !== "manual") && <button type="button" className={buttonClass("soft", "sm")} onClick={() => setSheet("importar")}><Upload className="size-4" aria-hidden="true" /> Importar</button>}
        </div>
      </div>
      {message && <p role="status" className="rounded-xl bg-green-100 p-3 text-sm font-semibold text-green-900">{message}</p>}
      <dl className="grid grid-cols-2 gap-2 text-center sm:grid-cols-5" data-tour="cifras">
        {[["Órdenes abiertas", s.open], ["Visitas previstas", s.visits], ["Intentos", s.attempts], ["Recogido", s.collected.join(" · ") || "0"], ["Pendiente en tiendas", s.pending.join(" · ") || "0"]].map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse justify-end rounded-2xl bg-white p-3 shadow-card"><dt className="text-xs font-semibold text-ink-500">{k}</dt><dd className={typeof v === "number" ? "text-2xl font-extrabold" : "font-extrabold"}>{v}</dd></div>
        ))}
      </dl>
      <div data-tour="secciones"><Segmented label="Sección de recogidas" value={section} onChange={(id) => { setSection(id); setMessage(""); }} options={sections} /></div>
      {section === "ordenes" && <OrdersSection onOpen={setOpen} />}
      {section === "pendientes" && <TraySection onOpen={setOpen} />}
      {section === "permisos" && <Requests />}
      {section === "revisar" && <ReviewSection />}
      {section === "visitas" && <VisitsSection />}
      {section === "resumen" && <DayReport data={server.deliveries} config={config.shared} pickups={{ data: server, config }} both={{ entregas: config.modules.entregas || server.visits.some((v) => v.stopId), recogidas: true }} />}
      {section === "asignaciones" && <PickupAssignments />}
      {section === "envios" && <SendsSection />}
      {section === "avisos" && <AlertsSection />}
      <Sheet open={Boolean(order)} onClose={() => setOpen(undefined)} title={order ? `${order.code} · ${shopById(server, order.shopId).name}` : ""}>{order && <OrderDetail order={order} />}</Sheet>
      <Sheet open={sheet === "nueva"} onClose={() => setSheet(undefined)} title="Nueva orden de recogida"><NewOrder onDone={finish} /></Sheet>
      <Sheet open={sheet === "importar"} onClose={() => setSheet(undefined)} title="Importar órdenes (simulado)"><ImportOrders methods={config.shared.intro} onDone={finish} /></Sheet>
    </div>
  );
}

function OrdersSection({ onOpen }: { onOpen: (id: string) => void }) {
  const { server, config } = usePickups();
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"" | OrderStatus>("");
  const list = server.orders.filter((o) => {
    const shop = shopById(server, o.shopId);
    const all = `${o.code} ${o.externalRef} ${shop.name} ${shop.address} ${o.lines.map((l) => `${l.product} ${l.model}`).join(" ")} ${o.units.map((u) => `${u.serial ?? ""} ${u.seen ?? ""}`).join(" ")}`.toLowerCase();
    return all.includes(text.trim().toLowerCase()) && (!status || orderStatus(server, o) === status);
  });
  const { shown, pager } = usePager(list, 20);
  return (
    <Panel title={`${list.length} ${list.length === 1 ? "orden" : "órdenes"}`}>
      <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_16rem]">
        <input className={inputClass} type="search" aria-label="Buscar orden" placeholder="Orden, tienda, producto o serie" value={text} onChange={(e) => setText(e.target.value)} />
        <select className={inputClass} aria-label="Estado" value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)}><option value="">Todos los estados</option>{Object.entries(statusLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
      </div>
      <ul className="grid gap-2 lg:grid-cols-2" data-tour="lista-ordenes">
        {shown.map((o) => (
          <li key={o.id}>
            <button type="button" onClick={() => onOpen(o.id)} className="h-full w-full space-y-1 rounded-xl border border-line bg-white p-3 text-left">
              <span className="flex flex-wrap items-center justify-between gap-2"><b>{o.code}</b><OrderBadge data={server} order={o} /></span>
              <span className="block font-semibold">{productText(o)}</span>
              <span className="block text-sm text-ink-500">{shopById(server, o.shopId).name} · {count(o.attempts.length, "intento")}</span>
              <span className="block text-sm">{o.closedAt ? `Cerrada el ${dayText(o.closedAt)}` : nextAction(server, config, o)}</span>
            </button>
          </li>
        ))}
      </ul>
      {pager}
      {!list.length && <p className="text-sm text-ink-500">Ninguna orden coincide.</p>}
    </Panel>
  );
}

function TraySection({ onOpen }: { onOpen: (id: string) => void }) {
  const { server, config } = usePickups();
  const [only, setOnly] = useState<"todas" | "decidir" | "avisos">("todas");
  // Lo que ya ha fallado va primero; después, lo más antiguo.
  const all = tray(server).filter((o) => o.attempts.length > 0 || !o.task).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const needs = (o: Order) => !o.task && o.wait.mode === "oficina";
  const list = all.filter((o) => (only === "decidir" ? needs(o) : only === "avisos" ? warnings(server, config, o).length > 0 : true));
  const { shown, pager } = usePager(list, 10);
  return (
    <Panel title="Pendientes de volver a recoger" action={<InfoTip id="recogidas.reprogramar" />}>
      <p className="mb-3 text-sm text-ink-500">Cada orden conserva su número. {config.reprogram === "oficina" ? "Tú eliges cuándo se vuelve." : "Se añaden solas a la próxima visita; puedes cambiarlo."}</p>
      <Segmented label="Filtrar pendientes" value={only} onChange={setOnly} options={[{ id: "todas", label: `Todas (${all.length})` }, { id: "decidir", label: `Por decidir (${all.filter(needs).length})` }, { id: "avisos", label: "Con avisos" }]} />
      <ul className="mt-3 grid gap-3 lg:grid-cols-2" data-tour="pendientes">
        {shown.map((o) => {
          const shop = shopById(server, o.shopId);
          const last = o.attempts.at(-1);
          return (
            <li key={o.id} className="space-y-2 rounded-2xl border border-line p-3" aria-label={`Pendiente ${o.code}`}>
              <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-lg">{o.code}</b><OrderBadge data={server} order={o} /></div>
              <p className="text-sm"><b>{shop.name}</b><br />{shop.address}</p>
              <p className="font-semibold">{productText(o)}</p>
              <dl className="grid grid-cols-3 gap-2 text-center text-sm">
                {[["Por recoger", quantities(o).shop], ["Días abierta", daysBetween(o.createdAt, server.today)], ["Intentos", o.attempts.length]].map(([k, v]) => <div key={k} className="flex flex-col-reverse rounded-xl bg-mist p-2"><dt className="text-xs">{k}</dt><dd className="text-lg font-extrabold">{v}</dd></div>)}
              </dl>
              {last && <p className="text-sm">Último: {attemptTitle(last)} ({dayText(last.at)}).</p>}
              <p className="text-sm"><b>Próxima acción:</b> {nextAction(server, config, o)}</p>
              <Warnings data={server} config={config} order={o} />
              {needs(o) || o.wait.mode === "confirmacion" ? <PlanForm order={o} /> : <details><summary className="min-h-10 cursor-pointer py-2 text-sm font-semibold text-brand-600">Cambiar</summary><PlanForm order={o} /></details>}
              <button type="button" className="min-h-11 text-sm font-semibold text-brand-600 underline" onClick={() => onOpen(o.id)}>Ver expediente<span className="sr-only"> de {o.code}</span></button>
            </li>
          );
        })}
      </ul>
      {pager}
      {!list.length && <p className="mt-3 text-sm text-ink-500">No hay nada pendiente.</p>}
    </Panel>
  );
}

/** Las asignaciones de toda la empresa: sirven a la vez a entregas y recogidas. */
export function PickupAssignments() {
  const { server, config, office } = usePickups();
  const agenda = useMemo(() => {
    const busy = workIndex(server);
    const names = new Map(server.deliveries.establishments.map((e) => [e.id, e.name]));
    return server.visits.filter((v) => v.status !== "cancelada").map((v) => ({ id: v.id, name: names.get(v.shopId) ?? "—", shopId: v.shopId, date: v.date, order: v.order, assigned: v.assigned, org: v.org, open: busy(v) }));
  }, [server]);
  return (
    <Assignments data={server.deliveries} config={config.shared} word="visita" office={(change) => office((d) => changeCrews(d, change))}
      work={(id, date) => openVisits(server, config, id, date).map((v) => ({ id: v.id, name: shopById(server, v.shopId).name, date: v.date, shopId: v.shopId }))} past={server.visits}
      onMove={(from, to, date, only) => office((d) => moveVisits(d, config, from, to, nowIso(d.today), date, only))} onPlace={(id, to) => office((d) => reassignVisit(d, config, id, to, nowIso(d.today)))}
      assigned={assignedVisits(server, config).map((v) => ({ id: v.id, name: shopById(server, v.shopId).name, date: v.date, zone: shopById(server, v.shopId).zone, assigned: v.assigned, org: v.org }))}
      agenda={agenda} onPrepare={(plan) => office((d) => prepareVisits(d, config, plan, nowIso(d.today)))}
      onReorganize={(moves) => office((d) => reorganizeVisits(d, config, moves, nowIso(d.today)))} />
  );
}

const visitStatus: Record<Visit["status"], string> = { prevista: "Prevista", terminada: "Terminada", cancelada: "Cancelada", no_atendida: "Nadie acudió" };
function VisitsSection() {
  const { server, config, office } = usePickups();
  const unit = config.shared.assignBy;
  const groups = server.deliveries.groups[unit];
  const [form, setForm] = useState({ shopId: "e1", date: server.today, groupId: null as string | null });
  const usual = useMemo(() => (config.shared.solo || config.shared.autoAssign ? undefined : usualGroups(server.deliveries, config.shared, server.visits)), [server, config]);
  const proposed = usual?.(form.shopId);
  const groupId = form.groupId ?? proposed?.groupId ?? "";
  const [text, setText] = useState("");
  const all = server.visits.filter((v) => v.date >= server.today).sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
  const words = text.trim().toLowerCase();
  const list = words ? all.filter((v) => `${shopById(server, v.shopId).name} ${visitGroup(server, config, v)?.name ?? "sin asignar"} ${dayText(v.date)}`.toLowerCase().includes(words)) : all;
  const { shown, pager } = usePager(list, 20);
  return (
    <div className="space-y-4">
      <Panel title="Añadir visita">
        <p className="mb-3 text-sm text-ink-500">Las órdenes que esperan la próxima visita a esa tienda se añaden solas. Si ya hay una visita ese día, se usa la misma.</p>
        <form className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_10rem_auto]" onSubmit={(e) => { e.preventDefault(); office((d) => createVisit(d, config, { ...form, groupId: groupId || undefined }, nowIso(d.today))); }}>
          <ShopSelect label="Tienda de la visita" shops={server.deliveries.establishments} value={form.shopId} onChange={(shopId) => setForm({ ...form, shopId })} />
          {!config.shared.solo && <div><Field label="Quién va"><select className={inputClass} value={groupId} onChange={(e) => setForm({ ...form, groupId: e.target.value })}><option value="">{config.shared.autoAssign ? "Según la zona" : "Sin asignar"}</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>{proposed && groupId === proposed.groupId && <UsualNote why={proposed.why} />}</div>}
          <Field label="Día de la visita"><input type="date" min={server.today} required className={inputClass} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
          <button type="submit" className={buttonClass("primary", "md")}>Añadir</button>
        </form>
      </Panel>
      <Panel title="Visitas de hoy en adelante">
        {all.length > 20 && <input type="search" className={`${inputClass} mb-3`} aria-label="Buscar visita" placeholder="Tienda, jornada o día" value={text} onChange={(e) => setText(e.target.value)} />}
        <ul className="grid gap-2 lg:grid-cols-2" data-tour="visitas">
          {shown.map((v) => {
            const shop = shopById(server, v.shopId);
            const tasks = server.orders.filter((o) => o.task?.visitId === v.id);
            const name = `${shop.name}, ${dayText(v.date)}`;
            return (
              <li key={v.id} className="space-y-2 rounded-xl border border-line p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2"><b>{shop.name}</b><Badge tone={v.status === "prevista" ? "blue" : "neutral"}>{visitStatus[v.status]}</Badge></div>
                <p>{dayText(v.date)} {(config.modules.entregas || v.stopId) && (v.stopId ? " · con entrega" : " · sin entrega")} · {tasks.length ? `recoger ${tasks.map((o) => o.code).join(", ")}` : "nada por recoger"}</p>
                {v.status === "prevista" ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <select className={`${inputClass} min-w-0 flex-1`} aria-label={`Quién va a ${name}`} value={v.org ? keepGroup : (v.assigned[unit] ?? "")} onChange={(e) => e.target.value !== keepGroup && office((d) => reassignVisit(d, config, v.id, e.target.value || undefined, nowIso(d.today)))}>{v.org && <option value={keepGroup}>{visitGroup(server, config, v)?.name} (como estaba)</option>}<option value="">Sin asignar</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
                    <button type="button" className={buttonClass("outline", "sm")} onClick={() => office((d) => cancelVisit(d, config, v.id, nowIso(d.today)))}>Cancelar<span className="sr-only"> la visita a {name}</span></button>
                  </div>
                ) : <p className="text-ink-500">{visitGroup(server, config, v)?.name ?? "Sin asignar"}</p>}
              </li>
            );
          })}
        </ul>
        {pager}
      </Panel>
    </div>
  );
}

function SendsSection() {
  const { server, config, office, failSend, setFailSend } = usePickups();
  const [box, setBox] = useState<"internos" | "tienda" | "entregas">("internos");
  const sends = box === "internos" ? server.sends : box === "tienda" ? server.receipts : server.deliveries.sends;
  const { shown: batches, pager } = usePager([...new Set(sends.map((s) => `${s.stopId}-${s.batch}`))], 10);
  const visible = new Set(batches);
  return (
    <Panel title="Envíos (simulados)" action={<InfoTip id="recogidas.envios" />}>
      <Segmented label="Tipo de envío" value={box} onChange={setBox} options={[{ id: "internos", label: `Expediente interno (${server.sends.length})` }, { id: "tienda", label: `Copias para la tienda (${server.receipts.length})` }, ...(config.modules.entregas || server.deliveries.sends.length ? [{ id: "entregas" as const, label: `Entregas (${server.deliveries.sends.length})` }] : [])]} />
      <div className="my-3"><Choice checked={failSend} onChange={setFailSend} label="Simular que falla el próximo envío" hint="Quedará en error y podrás reintentarlo sin duplicarlo." /></div>
      {sends.length ? <SendList sends={sends.filter((s) => visible.has(`${s.stopId}-${s.batch}`))} nameOf={destinationName} onRetry={(id) => office((d) => retrySend(d, id, nowIso(d.today)))} onApprove={(first) => office((d) => approveBatch(d, first.batch, nowIso(d.today)))} /> : <p className="text-sm text-ink-500">{box === "tienda" ? "Ninguna. Se activan en Configurar, al elegir correo o WhatsApp de la tienda." : "Todavía no hay envíos."}</p>}
      {pager}
    </Panel>
  );
}

function AlertsSection() {
  const { server, config, office } = usePickups();
  const alerts = server.alerts.filter((a) => !a.closed);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Avisos">
        {alerts.length ? <ul className="space-y-2 text-sm">{alerts.map((a) => <li key={a.id}><Badge>{{ almacen: "Almacén", trafico: "Tráfico", responsable: "Responsable", administracion: "Administración" }[a.audience]}</Badge> {a.text}</li>)}</ul> : <p className="text-sm text-ink-500">Ninguno.</p>}
      </Panel>
      <Panel title="Incidencias">
        {server.incidents.length ? <ul className="space-y-2 text-sm">{server.incidents.map((i) => <li key={i.id} className="flex flex-wrap items-center justify-between gap-2"><span className="min-w-0 flex-1"><b>{i.title}</b>: {i.detail} <span className="text-ink-500">· {personName(server, i.by)}</span></span>{i.open ? <ResolveIncident title={i.title} onClose={(solution) => office((d) => closeIncidents(d, { ids: [i.id], by: "La oficina", solution }, nowIso(d.today)))} /> : <Badge>Cerrada</Badge>}{i.solution && <span className="w-full text-ink-700">Resuelta por {i.closedBy}: {i.solution}</span>}</li>)}</ul> : <p className="text-sm text-ink-500">Ninguna.</p>}
      </Panel>
      <Panel title="Reglas activas" action={<InfoTip id="recogidas.reglas" />}>
        <ul className="space-y-1 text-sm">{config.rules.filter((r) => r.active).map((r) => <li key={r.id}>{triggers.find((t) => t.id === r.trigger)!.label} → {actions.find((a) => a.id === r.action)!.label} <span className="text-ink-500">({server.runs.filter((x) => x.ruleId === r.id).length} vez/veces)</span></li>)}</ul>
        {!config.rules.some((r) => r.active) && <p className="text-sm text-ink-500">Ninguna. Añádelas en Configurar.</p>}
      </Panel>
      <Panel title="Actividad">
        {[...server.reports.map((r) => ({ at: r.at, text: `${r.title}: ${r.lines.join(". ")}` })), ...server.log].length ? <ol className="max-h-80 space-y-1 overflow-y-auto text-sm" tabIndex={0} aria-label="Actividad">{[...server.reports.filter((r) => !r.closed).map((r) => ({ at: r.at, text: `${r.title}: ${r.lines.join(". ")}` })), ...server.log].map((l, i) => <li key={i}><span className="text-ink-500">{time(l.at)}</span> · {l.text}</li>)}</ol> : <p className="text-sm text-ink-500">Sin actividad todavía.</p>}
      </Panel>
    </div>
  );
}
