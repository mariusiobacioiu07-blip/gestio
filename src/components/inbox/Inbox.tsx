"use client";

/** Bandeja «Necesita tu decisión»: filtra, resuelve uno a uno o varios a la vez si la decisión vale para todos. */
import { AlarmClock, ArrowRight, CircleCheckBig } from "lucide-react";
import { useMemo, useState } from "react";
import { AssignMany } from "@/components/assign/AssignMany";
import { usePager } from "@/components/demo/Pager";
import { ResolveIncident } from "@/components/demo/ResolveIncident";
import { Badge, Field, inputClass, Panel, Segmented, Sheet, type Tone } from "@/components/demo/ui";
import { DeliveryDetail } from "@/components/deliveries/DeliveryDetail";
import { DiscrepancyCard } from "@/components/deliveries/Discrepancies";
import { HeldCard } from "@/components/deliveries/Goods";
import { InfoTip } from "@/components/help/InfoTip";
import { OrderDetail } from "@/components/pickups/OrderDetail";
import { CancellationCard, DifferenceCard, DisputeCard, ExceptionCard, RequestCard } from "@/components/pickups/Review";
import { buttonClass } from "@/components/ui/Button";
import { count } from "@/features/common/text";
import { useRemembered } from "@/features/common/drafts";
import { shownGroups } from "@/features/deliveries/assign";
import { unitName } from "@/features/deliveries/config";
import { redeliveryProblem } from "@/features/deliveries/custody";
import { nowIso, shopOf, time } from "@/features/deliveries/logic";
import { addDays } from "@/features/deliveries/seed";
import { usualGroups } from "@/features/deliveries/suggest";
import { closeAll, planBlocks, planOrders, postpone, recall, redeliverMany, releaseSends, rescheduleStops, reviewProofs, seeClosings, setRecipient, validRecipient } from "@/features/inbox/actions";
import { canPostpone, decisions, filterDecisions, isNotice, jointOf, kinds, noFilters, priorities, splitPostponed, type Decision, type Joint, type Kind, type Priority } from "@/features/inbox/inbox";
import { dayText, shopById } from "@/features/pickups/logic";
import { assignedVisits, reorganizeVisits, type PlanChoice } from "@/features/pickups/planning";
import { usePickups } from "@/features/pickups/store";
import type { PickupData, Postponed } from "@/features/pickups/types";
import { confirmReturned } from "@/features/pickups/warehouse";

const tones: Record<Priority, Tone> = { 1: "red", 2: "amber", 3: "neutral" };
const sinceText = (d: Decision, today: string) => (!d.since ? "" : d.since.slice(0, 10) === today ? `desde las ${time(d.since)}` : `desde el ${dayText(d.since)}`);

export function Inbox() {
  const { server, config } = usePickups();
  const { now: all, later } = useMemo(() => splitPostponed(server, decisions(server, config)), [server, config]);
  const [level, setLevel] = useState<"decidir" | "avisos" | "pospuestos">("decidir");
  const [filters, setFilters] = useState(noFilters);
  const [chosen, setChosen] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [detail, setDetail] = useState<Decision>();
  const mine: Decision[] = level === "pospuestos" ? later : all.filter((d) => isNotice(d) === (level === "avisos"));
  const list = filterDecisions(mine, filters);
  // Lo ya resuelto deja de estar elegido sin que nadie lo quite.
  const picked = mine.filter((d) => chosen.includes(d.id));
  const joint = picked[0] && jointOf(picked[0].kind);
  const same = joint ? list.filter((d) => jointOf(d.kind) === joint) : [];
  const { shown, pager } = usePager(list);
  const present = [...new Set(mine.map((d) => d.kind))];
  const owners = [...new Set(mine.map((d) => d.who))].sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
  const set = (change: Partial<typeof filters>) => { setFilters({ ...filters, ...change }); setChosen([]); };
  const done = (text: string) => { setMessage(text); setChosen([]); };
  const stop = detail?.stopId ? server.deliveries.stops.find((s) => s.id === detail.stopId) : undefined;
  const order = detail?.orderId ? server.orders.find((o) => o.id === detail.orderId) : undefined;

  return (
    <div data-tour="bandeja">
      <Panel title="Necesita tu decisión" action={<InfoTip id="comun.bandeja" />}>
        <Segmented label="Qué quieres ver" value={level} onChange={(v) => { setLevel(v); setChosen([]); setFilters(noFilters); setMessage(""); }}
          options={[{ id: "decidir", label: `Por decidir (${all.filter((d) => !isNotice(d)).length})` }, { id: "avisos", label: `Avisos (${all.filter(isNotice).length})` }, ...(later.length || level === "pospuestos" ? [{ id: "pospuestos" as const, label: `Pospuestos (${later.length})` }] : [])]} />
        <p className="mt-2 text-sm text-ink-500">{level === "decidir" ? "Está parado hasta que alguien decida. Lo más urgente va primero." : level === "avisos" ? "No detienen nada. Míralos cuando puedas, o déjalos para otro día." : "Siguen abiertos. Vuelven a su lista el día que elegiste, o antes si cambian."}</p>
        {mine.length > 0 && (
          <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4" data-tour="filtros-bandeja">
            <input type="search" className={`${inputClass} max-lg:col-span-2`} aria-label="Buscar en la bandeja" placeholder="Cliente, factura u orden" value={filters.text} onChange={(e) => set({ text: e.target.value })} />
            <select className={inputClass} aria-label="Tipo de asunto" value={filters.kind} onChange={(e) => set({ kind: e.target.value as "" | Kind })}>
              <option value="">Todos los tipos</option>
              {present.map((k) => <option key={k} value={k}>{kinds[k].label} ({mine.filter((d) => d.kind === k).length})</option>)}
            </select>
            <select className={inputClass} aria-label="Prioridad" value={filters.priority} onChange={(e) => set({ priority: e.target.value as typeof filters.priority })}>
              <option value="">Todas las prioridades</option>
              {([1, 2, 3] as const).filter((p) => mine.some((d) => d.priority === p)).map((p) => <option key={p} value={p}>{priorities[p]} ({mine.filter((d) => d.priority === p).length})</option>)}
            </select>
            <select className={`${inputClass} max-lg:col-span-2`} aria-label="Quién lo tiene" value={filters.who} onChange={(e) => set({ who: e.target.value })}>
              <option value="">Lo tenga quien lo tenga</option>
              {owners.map((w) => <option key={w}>{w}</option>)}
            </select>
          </div>
        )}
        {message && <p role="status" className="mt-3 rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-900">{message}</p>}
        {picked.length > 0 && joint && level !== "pospuestos" && (
          <section aria-label="Resolver a la vez" data-tour="resolver-juntos" className="sticky top-2 z-10 mt-3 max-h-[70dvh] space-y-3 overflow-y-auto rounded-2xl border-2 border-brand-600 bg-white p-3 shadow-float">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <b role="status">{count(picked.length, "elegido")}: {kinds[picked[0].kind].label.toLowerCase()}</b>
              {same.length > picked.length && <button type="button" className="min-h-11 text-sm font-semibold text-brand-600 underline" onClick={() => setChosen(same.map((d) => d.id))}>Elegir los {same.length} iguales</button>}
              <button type="button" className="min-h-11 text-sm font-semibold text-brand-600 underline" onClick={() => setChosen([])}>Quitar la selección</button>
            </div>
            <JointForm key={joint} joint={joint} items={picked} onDone={done} />
            {picked.every(canPostpone) && <Postpone items={picked} onDone={done} />}
          </section>
        )}
        <ul className="mt-3 grid gap-3 lg:grid-cols-2">
          {level === "pospuestos" ? later.filter((d) => shown.some((s) => s.id === d.id)).map((d) => <Later key={d.id} item={d} onDone={setMessage} />) : shown.map((d) => (
            <Item key={d.id} item={d} checked={chosen.includes(d.id)} blocked={Boolean(joint) && jointOf(d.kind) !== joint}
              onCheck={(on) => { setMessage(""); setChosen(on ? [...picked.map((x) => x.id), d.id] : chosen.filter((x) => x !== d.id)); }} onOpen={() => setDetail(d)} onDone={setMessage} />
          ))}
        </ul>
        {pager}
        {!list.length && <p className="mt-3 flex items-center gap-2 text-ink-700"><CircleCheckBig className="size-5 shrink-0 text-green-800" aria-hidden="true" /> {mine.length ? "Nada coincide con estos filtros." : level === "decidir" ? "Todo decidido. No hay nada parado." : level === "avisos" ? "Sin avisos." : "Nada pospuesto."}</p>}
      </Panel>
      <Sheet open={Boolean(stop || order)} onClose={() => setDetail(undefined)} title={stop ? shopOf(server.deliveries, stop).name : order ? `${order.code} · ${shopById(server, order.shopId).name}` : ""}>
        {stop ? <DeliveryDetail stop={stop} /> : order && <OrderDetail order={order} />}
      </Sheet>
    </div>
  );
}

function Item({ item, checked, blocked, onCheck, onOpen, onDone }: { item: Decision; checked: boolean; blocked: boolean; onCheck: (on: boolean) => void; onOpen: () => void; onDone: (text: string) => void }) {
  const { server } = usePickups();
  // Alguien está en la calle esperando: su permiso se contesta sin tener que abrirlo.
  const [open, setOpen] = useState(item.kind === "permiso" && item.priority === 1);
  const info = kinds[item.kind];
  const since = sinceText(item, server.today);
  return (
    <li className={`space-y-2 rounded-2xl border p-3 ${checked ? "border-brand-600 bg-brand-50" : "border-line bg-white"}`}>
      <div className="flex items-start gap-1">
        {info.joint && (
          <label className="-m-1 grid size-11 shrink-0 cursor-pointer place-items-center">
            <input type="checkbox" className="size-5 accent-brand-600 disabled:opacity-30" checked={checked} disabled={blocked} onChange={(e) => onCheck(e.target.checked)} />
            <span className="sr-only">Elegir {item.title}</span>
          </label>
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <p className="flex flex-wrap items-center gap-2 text-sm"><Badge tone={tones[item.priority]}>{priorities[item.priority]}</Badge><span className="font-semibold text-ink-700">{info.label}</span></p>
          <h3 className="font-extrabold break-words">{item.title}</h3>
          <p className="text-sm break-words">{item.detail}</p>
          <p className="text-sm text-ink-500">{item.who}{since && ` · ${since}`}. {info.effect}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {item.kind !== "aviso" && <button type="button" aria-expanded={open} className={buttonClass(open ? "outline" : "primary", "sm")} onClick={() => setOpen(!open)}>{open ? "Ocultar" : "Resolver"}<span className="sr-only"> {item.title}</span></button>}
        {(item.stopId || item.orderId) && <button type="button" className="flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-brand-600 underline" onClick={onOpen}>Ver expediente<ArrowRight className="size-4" aria-hidden="true" /><span className="sr-only"> de {item.title}</span></button>}
        {canPostpone(item) && <Postpone items={[item]} onDone={onDone} />}
      </div>
      {open && <Solve item={item} onDone={onDone} />}
    </li>
  );
}

/** Solo para lo que puede esperar. No resuelve nada: lo quita de la vista hasta un día. */
function Postpone({ items, onDone }: { items: Decision[]; onDone: (text: string) => void }) {
  const { server, office } = usePickups();
  const [by] = useRemembered("quien-decide", server.deliveries.managers[0]);
  const [picking, setPicking] = useState(false);
  const [open, setOpen] = useState(false);
  const save = (until: string) => { office((d) => postpone(d, items, until, by, nowIso(d.today))); onDone(`${count(items.length, "aviso pospuesto", "avisos pospuestos")} hasta el ${dayText(until)}.`); };
  const name = items.length === 1 ? items[0].title : `${items.length} elegidos`;
  if (!open) return <button type="button" data-tour="posponer" className="flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-brand-600 underline" onClick={() => setOpen(true)}><AlarmClock className="size-4" aria-hidden="true" />Dejar para otro día<span className="sr-only">: {name}</span></button>;
  return (
    <div className="flex w-full flex-wrap items-center gap-2 rounded-xl bg-mist p-2" data-tour="posponer">
      <button type="button" className={buttonClass("soft", "sm")} onClick={() => save(addDays(server.today, 1))}>Mañana</button>
      <button type="button" className={buttonClass("soft", "sm")} onClick={() => save(addDays(server.today, 7))}>En una semana</button>
      {picking ? <input type="date" className={`${inputClass} max-w-44`} aria-label="Volver a verlo el" min={addDays(server.today, 1)} onChange={(e) => e.target.value > server.today && save(e.target.value)} /> : <button type="button" className={buttonClass("soft", "sm")} onClick={() => setPicking(true)}>Otro día</button>}
      <button type="button" className="min-h-11 px-2 text-sm font-semibold underline" onClick={() => setOpen(false)}>Cancelar</button>
    </div>
  );
}
function Later({ item, onDone }: { item: Decision & { postponed: Postponed }; onDone: (text: string) => void }) {
  const { server, office } = usePickups();
  const [by] = useRemembered("quien-decide", server.deliveries.managers[0]);
  return (
    <li className="space-y-2 rounded-2xl border border-line bg-white p-3">
      <p className="text-sm font-semibold text-ink-700">{kinds[item.kind].label}</p>
      <h3 className="font-extrabold break-words">{item.title}</h3>
      <p className="text-sm break-words">{item.detail}</p>
      <p className="text-sm text-ink-500">Vuelve el {dayText(item.postponed.until)}. Lo dejó {item.postponed.by} a las {time(item.postponed.at)}.</p>
      <button type="button" className={buttonClass("soft", "sm")} onClick={() => { office((d) => recall(d, [item.id], by, nowIso(d.today))); onDone(`De nuevo en su lista: ${item.title}.`); }}>Verlo ya<span className="sr-only">: {item.title}</span></button>
    </li>
  );
}

/** La misma ficha que en su apartado. Lo que no se puede juntar solo se resuelve aquí. */
function Solve({ item, onDone }: { item: Decision; onDone: (text: string) => void }) {
  const { server, office } = usePickups();
  const [by] = useRemembered("quien-decide", server.deliveries.managers[0]);
  const order = server.orders.find((o) => o.id === item.orderId);
  const id = item.ids[0];
  switch (item.kind) {
    case "permiso": { const request = server.requests.find((r) => r.id === id); return request ? <ul><RequestCard request={request} /></ul> : null; }
    case "anulacion": return order ? <CancellationCard order={order} /> : null;
    case "disputa": return order ? <DisputeCard order={order} /> : null;
    case "diferencia": { const found = server.differences.find((d) => d.id === id); return found ? <DifferenceCard item={found} /> : null; }
    case "discrepancia": { const stop = server.deliveries.stops.find((s) => s.id === item.stopId); const found = stop?.discrepancies?.find((d) => d.id === id); return stop && found ? <DiscrepancyCard stop={stop} item={found} /> : null; }
    case "no_entregado": { const held = server.deliveries.held.find((h) => h.id === id); return held ? <HeldCard item={held} by={by} /> : null; }
    case "prueba": { const attempt = order?.attempts.find((a) => a.id === id); return order && attempt ? <ExceptionCard order={order} attempt={attempt} /> : null; }
    case "incidencia": return <ResolveIncident title={item.title} start onClose={(solution) => { office((d) => closeAll(d, { ids: [id], by, solution }, nowIso(d.today))); onDone(`Resuelta: ${item.title}.`); }} />;
    case "devolver": return <button type="button" className={buttonClass("soft", "sm")} onClick={() => { office((d) => confirmReturned(d, id, by, nowIso(d.today))); onDone(`Devuelta: ${item.title}.`); }}>La tienda ya la ha recuperado</button>;
    case "aviso": return null;
    default: return <JointForm joint={jointOf(item.kind)!} items={[item]} onDone={onDone} />;
  }
}

/** Una decisión para todos los elegidos. Antes de aplicarla dice a cuántos afecta y a cuáles no. */
function JointForm({ joint, items, onDone }: { joint: Joint; items: Decision[]; onDone: (text: string) => void }) {
  const { server, config, office } = usePickups();
  const [by, setBy] = useRemembered("quien-decide", server.deliveries.managers[0]);
  const [groupId, setGroupId] = useState("");
  const [date, setDate] = useState(joint === "reprogramar" ? server.today : addDays(server.today, 1));
  const [mode, setMode] = useState<"fecha" | "proxima" | "confirmacion">("fecha");
  const [text, setText] = useState("");
  const unit = config.shared.assignBy;
  const ids = items.flatMap((d) => d.ids);
  const groups = shownGroups(server.deliveries, config.shared, () => false);
  const many = items.length > 1;
  const run = (change: (data: PickupData, at: string) => PickupData, message: string) => { office((d) => change(d, nowIso(d.today))); onDone(message); };
  const who = (label: string, none: string) => !config.shared.solo && (
    <Field label={label}><select className={inputClass} value={groupId} onChange={(e) => setGroupId(e.target.value)}><option value="">{none}</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>
  );
  const day = (label: string, min = server.today) => <Field label={label}><input type="date" className={inputClass} min={min} value={date} onChange={(e) => setDate(e.target.value)} /></Field>;
  const manager = <Field label="Quién decide"><select className={inputClass} value={by} onChange={(e) => setBy(e.target.value)}>{server.deliveries.managers.map((m) => <option key={m}>{m}</option>)}</select></Field>;
  const save = (label: string, disabled: boolean, onClick: () => void) => <button type="button" disabled={disabled} className={buttonClass("primary", "md", "w-full disabled:opacity-50")} onClick={onClick}>{label}</button>;
  const box = "grid gap-2 sm:grid-cols-2";

  if (joint === "asignar") {
    const visits = ids.flatMap((id) => { const v = server.visits.find((x) => x.id === id); return v ? [{ id, shopId: v.shopId, date: v.date, name: shopById(server, v.shopId).name }] : []; });
    const loads = new Map<string, number>();
    for (const v of assignedVisits(server, config)) if (v.date === visits[0]?.date && !v.org) loads.set(v.assigned[unit]!, (loads.get(v.assigned[unit]!) ?? 0) + 1);
    return <AssignMany key={ids.length} data={server.deliveries} config={config.shared} items={visits} noun="visita" past={server.visits} load={(id) => loads.get(id) ?? 0} onConfirm={(moves, message) => run((d, at) => reorganizeVisits(d, config, moves, at), message)} />;
  }
  if (joint === "reprogramar")
    return (
      <div className="space-y-2"><div className={box}>{day("Nueva fecha")}{who(unitName[unit], "Quien la llevaba")}</div>
        {save(many ? `Pasar ${items.length} entregas` : "Pasar a esa fecha", !date || date < server.today, () => run((d, at) => rescheduleStops(d, config, { ids, date, groupId: groupId || undefined, by }, at), `${count(items.length, "entrega pasada", "entregas pasadas")} al ${dayText(date)}.`))}</div>
    );
  if (joint === "volver") {
    const problem = redeliveryProblem(server.deliveries, { ids, date });
    return (
      <div className="space-y-2"><div className={box}>{day("Nueva fecha")}{who(unitName[unit], "Quien la llevaba")}</div>
        {problem && <p role="status" className="text-sm font-semibold text-amber-900">{problem}</p>}
        {save(`Programar ${count(items.length, "entrega")}`, Boolean(problem), () => run((d, at) => redeliverMany(d, config, { ids, date, groupId: groupId || undefined, by }, at), `${count(items.length, "entrega programada", "entregas programadas")} para el ${dayText(date)}.`))}</div>
    );
  }
  if (joint === "programar") {
    const shops = [...new Set(items.flatMap((d) => server.orders.filter((o) => d.ids.includes(o.id)).map((o) => o.shopId)))];
    const suggest = usualGroups(server.deliveries, config.shared, server.visits);
    const known = config.shared.solo ? 0 : shops.filter((id) => suggest(id)).length;
    const chosen = groupId || (known ? "habitual" : "");
    const unknown = mode === "fecha" && chosen === "habitual" ? shops.length - known : 0;
    const choice: PlanChoice = mode === "fecha" ? { mode, date } : mode === "confirmacion" ? { mode, review: date } : { mode };
    const blocked = planBlocks(server, { ids, choice });
    const ready = ids.length - blocked.length;
    return (
      <div className="space-y-2">
        <Field label="Cuándo se vuelve"><select className={inputClass} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}><option value="fecha">Un día concreto, con visita</option><option value="proxima">Cuando haya otra visita a esa tienda</option><option value="confirmacion">Esperar a que la tienda confirme</option></select></Field>
        {mode !== "proxima" && <div className={box}>{day(mode === "fecha" ? "Día de la visita" : "Volver a revisarlo el")}{mode === "fecha" && !config.shared.solo && (
          <Field label="Quién va"><select className={inputClass} value={chosen} onChange={(e) => setGroupId(e.target.value)}>
            {known > 0 && <option value="habitual">{shops.length > 1 ? "Quien suele ir a cada tienda" : `Quien suele ir: ${groups.find((g) => g.id === suggest(shops[0])!.groupId)?.name}`}</option>}
            <option value={known ? "nadie" : ""}>{config.shared.autoAssign ? "Según la zona" : "Sin asignar todavía"}</option>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>)}</div>}
        {unknown > 0 && <p className="text-sm font-semibold text-amber-900">{count(unknown, "tienda")} sin nadie que suela ir: {config.shared.autoAssign ? "se asigna según la zona" : "su visita quedará sin asignar"}.</p>}
        {mode === "fecha" && <p className="text-sm text-ink-700">Si ya hay una visita ese día a esa tienda, se usa la misma. Si no, se crea.</p>}
        {blocked.length > 0 && <div role="status" className="text-sm font-semibold text-amber-900"><p>{count(blocked.length, "no se puede", "no se pueden")} programar así:</p><ul>{blocked.slice(0, 5).map((b) => <li key={b.code}>{b.code}: {b.text}</li>)}</ul></div>}
        {save(`Programar ${count(ready, "recogida")}`, !ready, () => run((d, at) => planOrders(d, config, { ids, choice, create: true, usual: chosen === "habitual", groupId: ["", "habitual", "nadie"].includes(chosen) ? undefined : chosen }, at), `${count(ready, "recogida programada", "recogidas programadas")}.`))}
      </div>
    );
  }
  if (joint === "destinatario")
    return (
      <div className="space-y-2"><Field label="Correo que lo recibe"><input type="email" className={inputClass} placeholder="administracion@empresa.test" value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <p className="text-sm text-ink-700">Vale solo para {many ? "estos envíos" : "este envío"}. Para no repetirlo, ponlo en Configuración, «Documentación y envíos».</p>
        {save(many ? `Enviar ${items.length} (simulado)` : "Enviar (simulado)", !validRecipient(text), () => run((d, at) => setRecipient(d, ids, text, at), `${count(items.length, "envío corregido", "envíos corregidos")}.`))}</div>
    );
  if (joint === "incidencias")
    return <div className="space-y-2">{manager}<Field label={`Cómo se ${many ? "han" : "ha"} resuelto`}><input className={inputClass} value={text} onChange={(e) => setText(e.target.value)} /></Field>{save(many ? `Cerrar ${items.length} con esta explicación` : "Cerrar incidencia", !text.trim(), () => run((d, at) => closeAll(d, { ids, by, solution: text }, at), `${count(items.length, "incidencia cerrada", "incidencias cerradas")}.`))}</div>;
  if (joint === "aprobar") return save(many ? `Aprobar y enviar ${items.length} registros` : "Aprobar y enviar", false, () => run((d, at) => releaseSends(d, ids, "revision", at), `${count(items.length, "registro aprobado", "registros aprobados")}.`));
  if (joint === "reintentar") return save(many ? `Reintentar ${items.length} envíos` : "Reintentar", false, () => run((d, at) => releaseSends(d, ids, "error", at), `${count(items.length, "envío reintentado", "envíos reintentados")}.`));
  if (joint === "revisadas") return <div className="space-y-2">{manager}{save(`Marcar ${count(items.length, "revisada")}`, false, () => run((d, at) => reviewProofs(d, ids, by, at), `${count(items.length, "prueba revisada", "pruebas revisadas")}.`))}</div>;
  return save(many ? `Marcar ${items.length} como vistas` : "Marcar como vista", false, () => run((d, at) => seeClosings(d, ids, by, at), `${count(items.length, "jornada vista", "jornadas vistas")}.`));
}
