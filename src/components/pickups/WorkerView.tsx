"use client";

import { count, word } from "@/features/common/text";
import { ArrowDown, ArrowLeft, ArrowUp, ChevronRight, FileText, PackagePlus } from "lucide-react";
import { useState } from "react";
import { ConfirmFlow } from "@/components/deliveries/ConfirmFlow";
import { CrewPhones, DeviceBar, PhoneFrame } from "@/components/demo/Phone";
import { Badge, Field, inputClass, NumberStepper, Panel, ProgressBar, Segmented } from "@/components/demo/ui";
import { InfoTip } from "@/components/help/InfoTip";
import { buttonClass } from "@/components/ui/Button";
import { Merchandise } from "@/components/goods/Merchandise";
import { deliveryPackage, orderPackage } from "@/features/goods/documents";
import { CrewInfo, History, NewFromPhone } from "@/components/deliveries/WorkerView";
import { dayOptions, jornadas, memberJornadas, phoneCrews, registeredBy, shownWorkers, uses, workGroups } from "@/features/deliveries/assign";
import { addDays } from "@/features/deliveries/seed";
import { quantities } from "@/features/deliveries/logic";
import { DeviceProvider, useDevice } from "@/features/deliveries/store";
import { loadNotice } from "@/features/deliveries/custody";
import { FinishButton } from "@/components/deliveries/DayEnd";
import { WorkerGoods } from "@/components/deliveries/Goods";
import { PastAttempts } from "@/components/deliveries/PastAttempts";
import { attemptTitle } from "@/features/pickups/files";
import { allRecords, dayText, nowIso, orderById, personName, plural, returningFromDelivery, shopById, uid, visitById, visitGroup, worksOnVisit } from "@/features/pickups/logic";
import { visitOrders, visitPending } from "@/features/pickups/planning";
import { DeliveriesBridge, PickupDevice, usePickupDevice, usePickups } from "@/features/pickups/store";
import type { Attempt, Measure, Order, PickupData, PickupRequest, Visit } from "@/features/pickups/types";
import { FailForm, PickForm, type AttemptTarget } from "./AttemptForm";
import { JointPickForm } from "./JointPick";
import { Conditions, OrderBadge, productText } from "./parts";
import { AttemptDocuments, JointReceipt } from "./Receipt";
import { DayDetail } from "@/components/demo/DayReport";
import { Autosaved, Recovered } from "@/components/demo/Autosave";
import { useDraft, useStarted } from "@/features/common/drafts";
import { daySummary, nothingYet } from "@/features/pickups/day";
import { deliveryRights } from "@/features/goods/goods";

/** `combined`: la empresa usa también Entregas, así que el móvil puede crear entregas nuevas. */
export function WorkerView({ combined = false }: { combined?: boolean }) {
  const { server, config } = usePickups();
  return (
    <DeliveriesBridge>
      <CrewPhones people={shownWorkers(server.deliveries, config.shared, server.visits, (id) => server.orders.some((o) => o.attempts.some((a) => a.by === id)) || server.deliveries.stops.some((s) => registeredBy(s, id)))} groups={jornadas(server.deliveries, config.shared)} roles={{ driver: uses(config.shared, "conductor"), helper: uses(config.shared, "ayudante") }}
        hint="Dos móviles comparten la jornada. Deja uno sin cobertura, registra la misma recogida en los dos y recupera la conexión: si coinciden cuenta una vez; si no, decide la oficina."
        render={(phone) => (
          <PickupDevice value={phone.id}>
            <DeviceProvider value={phone.id}>
              <Phone key={`${phone.member}-${server.today}`} title={phone.title} member={phone.member} combined={combined} />
            </DeviceProvider>
          </PickupDevice>
        )} />
    </DeliveriesBridge>
  );
}

type Screen =
  | { name: "day" }
  | { name: "visit"; id: string }
  | { name: "deliver"; id: string }
  | { name: "pick" | "fail"; orderId: string; taskId: string; visitId: string }
  | { name: "together"; id: string }
  | { name: "summary" }
  | { name: "new" }
  | { name: "request"; id: string }
  | { name: "document"; orderId: string; attemptId: string; visitId: string; /** Las demás que se guardaron con ella. */ more?: { orderId: string; attemptId: string }[] };

const requestStatus = { pendiente: ["Esperando respuesta", "amber"], informacion: ["Piden información", "blue"], aprobada: ["Autorizada", "green"], rechazada: ["No autorizada", "red"] } as const;

function Phone({ title, member, combined }: { title: string; member: string; combined: boolean }) {
  const device = usePickupDevice();
  const { view: data, config, enqueue } = device;
  const { enqueue: office } = useDevice();
  const unit = config.shared.assignBy;
  const [screen, setScreen] = useState<Screen>({ name: "day" });
  const [day, setDay] = useState(data.today);
  const [toast, setToast] = useState("");
  const started = useStarted();
  const go = (next: Screen) => { setScreen(next); setToast(""); };

  const date = config.shared.planByDate ? day : data.today;
  const crews = memberJornadas(data.deliveries, config.shared, member, date);
  /** Jornada en la que entra lo que esta persona cree o coja. */
  const group = crews[0];
  const { intro, quickOnly } = config.shared;
  const canCreate = combined && (quickOnly || intro.some((m) => ["foto", "movil", "qr", "barras"].includes(m)));
  // Todo lo suyo, sea cual sea la forma de repartir. Desactivar una funcionalidad no esconde lo que ya existe.
  const own = data.visits.filter((v) => worksOnVisit(data, config, v, member) && v.status !== "cancelada" && v.status !== "no_atendida");
  const place = new Map(crews.map((g, i) => [g.id, i]));
  const rank = (v: Visit) => place.get(v.assigned[unit] ?? "") ?? 99;
  const visits = own
    .filter((v) => v.date === date || (!config.shared.planByDate && v.date > date))
    .sort((a, b) => a.date.localeCompare(b.date) || rank(a) - rank(b) || a.order - b.order);
  const shownCrews = phoneCrews(data.deliveries, config.shared, crews, visits);
  const history = own.filter((v) => v.status === "terminada" || data.orders.some((o) => o.attempts.some((a) => a.visitId === v.id)) || data.deliveries.stops.some((s) => s.id === v.stopId && Object.keys(s.resolutions).length > 0)).sort((a, b) => b.date.localeCompare(a.date));
  const work = (v: Visit) => {
    const stop = data.deliveries.stops.find((s) => s.id === v.stopId);
    return { stop, docs: stop?.docs.length ?? 0, openDocs: stop?.docs.filter((d) => !stop.resolutions[d.id]).length ?? 0, orders: visitOrders(data, v.id), openOrders: data.orders.filter((o) => o.task?.visitId === v.id).length };
  };
  // Una visita terminada con facturas sin registrar sigue a medias: la mercancía continúa en reparto.
  const isDone = (v: Visit) => work(v).openDocs === 0 && (v.status === "terminada" || work(v).openOrders === 0);
  /** Empezado y guardado en el móvil, pero sin confirmar: no cuenta como hecho. */
  const halfway = (v: Visit) => {
    const { stop, orders } = work(v);
    const mark = `${member}|${data.today}`;
    return isDone(v) ? false : Boolean((stop && work(v).openDocs && started(`entrega|${stop.id}|${mark}`)) || started(`recogidas|${v.id}|${mark}`) || orders.some((o) => o.task?.visitId === v.id && (started(`recogida|${o.id}|${mark}`) || started(`no-recogida|${o.id}|${mark}`))));
  };
  const unfinished = own.filter((v) => v.date <= data.today && !isDone(v)).map((v) => { const { openDocs, openOrders } = work(v); return `${shopById(data, v.shopId).name}${halfway(v) ? " (empezada, sin guardar)" : ""}: ${[openDocs && count(openDocs, "factura"), openOrders && count(openOrders, "recogida")].filter(Boolean).join(" y ")}`; });
  const saved = device.online ? "Guardado. Se está enviando a la oficina." : "Guardado en este móvil. La oficina todavía no lo ve.";
  /** ¿Queda algo en la visita, aparte de lo que se acaba de guardar? */
  const closes = (v: Visit, now: { docs?: boolean; orders?: string[] }) =>
    config.shared.autoClose && v.date === data.today && !visitPending({ ...data, orders: data.orders.filter((o) => !now.orders?.includes(o.id)), deliveries: now.docs ? { ...data.deliveries, stops: data.deliveries.stops.filter((s) => s.id !== v.stopId) } : data.deliveries }, v).length;
  const requests = data.requests.filter((r) => r.by === member && r.at.slice(0, 10) === data.today);

  let content: React.ReactNode;
  if (screen.name === "visit" && visitById(data, screen.id)) {
    const visit = visitById(data, screen.id)!;
    const shop = shopById(data, visit.shopId);
    const { stop, docs, openDocs, orders } = work(visit);
    const left = orders.filter((o) => o.task?.visitId === visit.id);
    const ended = visit.status === "terminada";
    content = (
      <>
        <Back onClick={() => go({ name: "day" })}>Mi jornada</Back>
        <Panel title={shop.name}>
          <p>{shop.address}</p>
          <p className="text-sm text-ink-500">Teléfono ficticio: {shop.phone}</p>
          {shop.notes && <p className="mt-2 rounded-xl bg-brand-50 p-3 text-sm">{shop.notes}</p>}
          {ended && <p className="mt-2 text-sm font-semibold">{visit.autoClosed ? "Todo registrado. La visita se ha cerrado sola" : "Visita terminada"} a las {visit.leftAt?.slice(11, 16)}.</p>}
          {ended && visit.date === data.today && <button type="button" data-tour="reabrir" className={buttonClass("outline", "sm", "mt-2")} onClick={() => { enqueue({ type: "reopen", visitId: visit.id, by: member, label: `Sigo en ${shop.name}` }); setToast("La visita vuelve a estar abierta"); }}>Sigo aquí: volver a abrirla</button>}
        </Panel>
        {stop && loadNotice(data.deliveries, config.shared, stop) && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">{loadNotice(data.deliveries, config.shared, stop)}</p>}
        {stop && <PastAttempts data={data.deliveries} stop={stop} />}
        {stop && stop.docs.length > 0 && <Merchandise pack={deliveryPackage(data.deliveries, config.shared, stop, "trabajador")} name={shop.name} />}
        {stop && (
          <Panel title="Entrega" action={<Badge tone={openDocs ? "blue" : "green"}>{openDocs ? count(openDocs, "factura pendiente", "facturas pendientes") : "Registrada"}</Badge>}>
            <p className="text-sm">{count(docs, "factura")}: {stop.docs.map((d) => d.invoiceRef).join(", ")}</p>
            {openDocs > 0 && <button type="button" data-tour="confirmar" className={buttonClass("primary", "md", "mt-3 w-full")} onClick={() => go({ name: "deliver", id: visit.id })}>Confirmar entrega</button>}
          </Panel>
        )}
        {(config.modules.recogidas || orders.length > 0) && <h3 className="px-1 text-lg font-extrabold">Recogidas</h3>}
        {!orders.length && config.modules.recogidas && <p className="rounded-xl bg-white p-3 text-sm shadow-card">No hay recogidas en esta visita.</p>}
        {config.jointPickups && !ended && visit.date === data.today && left.length > 1 && (
          <div className="space-y-2 rounded-2xl bg-brand-50 p-4">
            <p className="text-sm"><b>{left.length} recogidas en esta tienda.</b> Compruébalas y guárdalas de una vez, con una sola firma.</p>
            <button type="button" data-tour="recoger-juntas" className={buttonClass("primary", "md", "w-full")} onClick={() => go({ name: "together", id: visit.id })}>Recoger las {left.length} juntas</button>
          </div>
        )}
        {orders.map((order) => <OrderCard key={order.id} data={data} visit={visit} order={order} member={member} go={go} />)}
        {config.modules.recogidas && config.unplanned !== "prohibido" && !ended && (
          <button type="button" data-tour="solicitar" className={buttonClass("outline", "md", "w-full")} onClick={() => go({ name: "request", id: visit.id })}><PackagePlus className="size-5" aria-hidden="true" /> Solicitar otra recogida</button>
        )}
        <RequestList list={requests.filter((r) => r.visitId === visit.id)} member={member} />
        {!ended && visit.date === data.today && (
          <>
            {left.length > 0 && <p className="px-1 text-sm text-ink-700">Si terminas ahora, {count(left.length, "recogida")} sin intentar {word(left.length, "volverá", "volverán")} a la oficina. No {word(left.length, "contará", "contarán")} como intento.</p>}
            <div data-tour="terminar"><FinishButton label="Terminar visita" text="Las recogidas vuelven a la oficina sin contar como intento. Las entregas siguen pendientes: podrás confirmarlas después desde esta misma visita."
              pending={[...(openDocs && stop ? stop.docs.filter((d) => !stop.resolutions[d.id]).map((d) => `Entrega: factura ${d.invoiceRef}`) : []), ...left.map((o) => `Recogida ${o.code}: ${productText(o)}`)]}
              onFinish={() => { enqueue({ type: "leave", visitId: visit.id, by: member, label: `Visita terminada · ${shop.name}` }); go({ name: "day" }); setToast("Visita terminada"); }} /></div>
          </>
        )}
      </>
    );
  } else if (screen.name === "deliver") {
    const visit = visitById(data, screen.id)!;
    const stop = data.deliveries.stops.find((s) => s.id === visit.stopId)!;
    content = <ConfirmFlow stop={stop} docIds={stop.docs.filter((d) => !stop.resolutions[d.id]).map((d) => d.id)} actorId={member} onDone={(done) => {
      const closed = done && closes(visit, { docs: true });
      go(closed ? { name: "day" } : { name: "visit", id: visit.id });
      if (done) setToast(closed ? "Entrega registrada. No quedaba nada más: visita cerrada." : "Entrega registrada. Las recogidas no cambian.");
    }} />;
  } else if (screen.name === "together") {
    const visit = visitById(data, screen.id)!;
    const list = data.orders.filter((o) => o.task?.visitId === visit.id);
    content = list.length ? <JointPickForm visit={visit} orders={list} member={member} onDone={(attempts) => {
      if (!attempts) return go({ name: "visit", id: visit.id });
      const [first, ...more] = attempts.map((a) => ({ orderId: a.orderId, attemptId: a.id }));
      go({ name: "document", ...first, visitId: visit.id, more });
      setToast(saved);
    }} /> : <><Back onClick={() => go({ name: "visit", id: visit.id })}>Volver a la visita</Back><p role="status" className="rounded-xl bg-white p-3 text-sm shadow-card">Ya no queda ninguna por recoger aquí.</p></>;
  } else if (screen.name === "summary") {
    const summary = daySummary(data.deliveries, config.shared, { date: data.today, member }, { data, config });
    content = (
      <>
        <Back onClick={() => go({ name: "day" })}>Mi jornada</Back>
        <h2 className="text-2xl font-extrabold">Resumen de hoy</h2>
        <p className="text-sm text-ink-500">Se hace solo con lo que has registrado. La oficina ve lo mismo.</p>
        {device.outbox.length > 0 && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">{count(device.outbox.length, "registro")} sin enviar todavía: la oficina lo verá cuando haya cobertura.</p>}
        <Panel><DayDetail summary={summary} both={{ entregas: config.modules.entregas || own.some((v) => v.stopId), recogidas: config.modules.recogidas }} names={deliveryRights(config.shared, "trabajador").has("productos")} /></Panel>
      </>
    );
  } else if ((screen.name === "pick" || screen.name === "fail") && orderById(data, screen.orderId)) {
    const target: AttemptTarget = { order: orderById(data, screen.orderId)!, taskId: screen.taskId, visitId: screen.visitId };
    const finish = (attempt?: Attempt) => {
      if (!attempt) return go({ name: "visit", id: screen.visitId });
      go({ name: "document", orderId: target.order.id, attemptId: attempt.id, visitId: screen.visitId });
      setToast(saved);
    };
    const form = `${screen.name}-${screen.orderId}`;
    content = screen.name === "pick"
      ? <PickForm key={form} target={target} member={member} onDone={finish} onFail={() => go({ ...screen, name: "fail" })} />
      : <FailForm key={form} target={target} member={member} onDone={finish} />;
  } else if (screen.name === "document") {
    const order = orderById(data, screen.orderId);
    const attempt = order && allRecords(order).find((a) => a.id === screen.attemptId);
    const visit = visitById(data, screen.visitId);
    const joint = [{ orderId: screen.orderId, attemptId: screen.attemptId }, ...(screen.more ?? [])].flatMap((x) => { const o = orderById(data, x.orderId); const a = o && allRecords(o).find((r) => r.id === x.attemptId); return o && a ? [{ order: o, attempt: a }] : []; });
    // Lo siguiente de esta misma tienda, sin volver atrás a buscarlo.
    const next = visit?.status === "prevista" && visit.date === data.today ? data.orders.find((o) => o.task?.visitId === visit.id) : undefined;
    content = (
      <>
        {visit?.autoClosed ? <Back onClick={() => go({ name: "day" })}>Mi jornada</Back> : <Back onClick={() => go({ name: "visit", id: screen.visitId })}>Volver a la visita</Back>}
        {visit?.autoClosed && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-900">No quedaba nada más en esta tienda: la visita se ha cerrado sola.</p>}
        {joint.length > 1 ? <div data-tour="justificante"><JointReceipt data={data} config={config} records={joint} /></div> : order && attempt ? <div data-tour="justificante"><AttemptDocuments data={data} config={config} order={order} attempt={attempt} internal={false} /></div> : <p>Documento no disponible.</p>}
        {next && <button type="button" data-tour="siguiente" className={buttonClass("primary", "lg", "w-full max-sm:whitespace-normal")} onClick={() => go({ name: "pick", orderId: next.id, taskId: next.task!.id, visitId: screen.visitId })}>Siguiente recogida: {next.code}</button>}
        {!next && visit && !visit.autoClosed && work(visit).openDocs > 0 && <button type="button" data-tour="siguiente" className={buttonClass("primary", "lg", "w-full")} onClick={() => go({ name: "deliver", id: visit.id })}>Siguiente: confirmar la entrega</button>}
      </>
    );
  } else if (screen.name === "new") {
    content = <><Back onClick={() => go({ name: "day" })}>Mi jornada</Back><NewFromPhone groupId={group?.id} member={member} onDone={() => { go({ name: "day" }); setToast("Entrega guardada"); }} /></>;
  } else if (screen.name === "request") {
    const visit = visitById(data, screen.id)!;
    content = <RequestForm visit={visit} member={member} onDone={(sent) => { go({ name: "visit", id: visit.id }); if (sent) setToast(config.unplanned === "permitido" ? "Orden creada. Ya puedes recogerla." : "Petición guardada. Sigue con la jornada mientras responden."); }} />;
  } else {
    const done = visits.filter(isDone).length;
    const today = daySummary(data.deliveries, config.shared, { date: data.today, member }, { data, config });
    const free = config.shared.allowUnassigned ? data.visits.filter((v) => !visitGroup(data, config, v) && v.date === date && v.status === "prevista") : [];
    const move = (i: number, by: number) => {
      const ids = visits.map((v) => v.id);
      [ids[i], ids[i + by]] = [ids[i + by], ids[i]];
      enqueue({ type: "reorder", visitIds: ids, label: "Nuevo orden de paradas" });
    };
    content = (
      <>
        <div>
          <h2 className="text-2xl font-extrabold">Mi jornada</h2>
          <p className="text-sm text-ink-500">{new Date(`${date}T12:00:00`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        {config.shared.planByDate && <Segmented label="Día" value={day} onChange={setDay} options={dayOptions(data.today, addDays(data.today, 1), own.filter((v) => v.status === "prevista").map((v) => v.date))} />}
        <Panel>
          <p className="font-bold">{personName(data, member)}</p>
          {shownCrews.map((c, i) => <CrewInfo key={i} data={data.deliveries} member={member} {...c} />)}
          {!shownCrews.length && <p className="text-sm">Ese día no estás en ninguna jornada.</p>}
          <dl className="mt-3 flex gap-2 text-center *:flex-1">
            {[["Visitas", visits.length], ...(config.modules.entregas || visits.some((v) => work(v).stop) ? [["Entregas", visits.filter((v) => work(v).stop).length] as const] : []), ["Recogidas", visits.reduce((n, v) => n + work(v).orders.length, 0)]].map(([k, v]) => (
              <div key={k} className="flex flex-col-reverse rounded-xl bg-mist p-2"><dt className="text-xs">{k}</dt><dd className="text-xl font-extrabold">{v}</dd></div>
            ))}
          </dl>
          <p className="mt-3 mb-1 text-sm font-semibold">{count(visits.length - done, "pendiente")} · {count(done, "hecha")}</p>
          <ProgressBar label="Progreso de la jornada" value={done} max={visits.length} />
          <div className="mt-3"><DeviceBar {...device} /></div>
        </Panel>
        {!visits.length && <p className="rounded-xl bg-white p-3 text-sm shadow-card">No tienes visitas asignadas para este día.</p>}
        <ol className="space-y-2" data-tour="visitas-movil">
          {visits.map((v, i) => {
            const { stop, docs, orders, openOrders } = work(v);
            const shop = shopById(data, v.shopId);
            return (
              <li key={v.id} className="flex gap-2">
                <button type="button" data-tour={openOrders && v.status === "prevista" ? "visita-pendiente" : undefined} onClick={() => go({ name: "visit", id: v.id })} className="flex min-h-18 min-w-0 flex-1 items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-card">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-600 font-bold text-white">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block leading-tight font-bold">{shop.name}</span>
                    <span className="block text-sm text-ink-500">{[v.date !== date && dayText(v.date), docs && `1 entrega (${count(docs, "factura")}, ${count(quantities(stop!).total, "unidad", "unidades")})`, orders.length && `${count(orders.length, "recogida")}`].filter(Boolean).join(" · ") || "Solo visita"}</span>
                    <Badge tone={isDone(v) ? "green" : halfway(v) ? "amber" : "blue"}>{isDone(v) ? "Hecha" : halfway(v) ? "A medias" : openOrders ? `${openOrders} por recoger` : "Pendiente"}</Badge>
                  </span>
                  <ChevronRight className="size-5 shrink-0 text-brand-600" aria-hidden="true" />
                </button>
                {config.shared.freeOrder && (
                  <span className="flex flex-col justify-center gap-1">
                    <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Subir ${shop.name}`} className="grid size-11 place-items-center rounded-lg bg-white shadow-card disabled:opacity-30"><ArrowUp className="size-4" aria-hidden="true" /></button>
                    <button type="button" disabled={i === visits.length - 1} onClick={() => move(i, 1)} aria-label={`Bajar ${shop.name}`} className="grid size-11 place-items-center rounded-lg bg-white shadow-card disabled:opacity-30"><ArrowDown className="size-4" aria-hidden="true" /></button>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        {free.length > 0 && (
          <Panel title="Visitas sin asignar">
            {!group && <p className="mb-2 text-sm text-ink-700">Para coger trabajo tienes que estar en una jornada. Pídeselo a la oficina.</p>}
            <ul className="space-y-2">
              {free.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">{shopById(data, v.shopId).name}</span>
                  <button type="button" disabled={!group} className={buttonClass("soft", "sm", "disabled:opacity-40")} onClick={() => group && enqueue({ type: "claim", visitId: v.id, unit, groupId: group.id, by: member, label: `Coger ${shopById(data, v.shopId).name}` })}>Coger</button></li>
              ))}
            </ul>
          </Panel>
        )}
        {canCreate && <button type="button" data-tour="nueva-movil" onClick={() => go({ name: "new" })} className={buttonClass(quickOnly ? "primary" : "outline", "lg", "w-full")}><PackagePlus className="size-5" aria-hidden="true" /> Nueva entrega</button>}
        <RequestList list={requests} member={member} />
        <WorkerGoods member={member} />
        <History items={history.map((v) => { const { docs, openDocs, orders } = work(v); const made = orders.filter((o) => allRecords(o).some((a) => a.visitId === v.id)).length; return { id: v.id, date: v.date, title: shopById(data, v.shopId).name, detail: [docs > openDocs && `${count(docs - openDocs, "entrega")}`, made && count(made, "recogida registrada", "recogidas registradas")].filter(Boolean).join(" · ") || "Visita terminada" }; })} onOpen={(id) => go({ name: "visit", id })} />
        {!nothingYet(today) && <button type="button" data-tour="ver-resumen" className={buttonClass("outline", "md", "w-full")} onClick={() => go({ name: "summary" })}>Ver el resumen de hoy</button>}
        {(crews.length > 0 || visits.some((v) => v.org)) && (
          <div data-tour="finalizar-jornada"><FinishButton label="Finalizar jornada" pending={unfinished} text="Lo pendiente no se pierde: la oficina lo verá para decidir qué se hace."
            onFinish={() => { for (const g of workGroups(config.shared, memberJornadas(data.deliveries, config.shared, member), visits)) office({ type: "end_day", ...g, by: member, left: unfinished, label: "Fin de jornada" }); go({ name: "summary" }); setToast("Jornada finalizada"); }} /></div>
        )}
      </>
    );
  }

  return <PhoneFrame device={device.id} title={title} screen={screen} notice={device.notice} onCloseNotice={device.closeNotice} toast={toast}>{content}</PhoneFrame>;
}

function Back({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return <button type="button" data-tour="volver-movil" onClick={onClick} className="inline-flex min-h-11 items-center gap-2 font-semibold text-brand-600"><ArrowLeft className="size-5" aria-hidden="true" /> {children}</button>;
}

function OrderCard({ data, visit, order, member, go }: { data: PickupData; visit: Visit; order: Order; member: string; go: (screen: Screen) => void }) {
  const { config } = usePickupDevice();
  const attempt = order.attempts.find((a) => a.visitId === visit.id);
  const started = useStarted();
  const halfway = started(`recogida|${order.id}|${member}|${data.today}`) || started(`no-recogida|${order.id}|${member}|${data.today}`);
  const active = order.task?.visitId === visit.id && visit.status === "prevista" && visit.date === data.today;
  const mine = attempt && allRecords(order).some((a) => a.taskId === attempt.taskId && a.by === member);
  const open = (name: "pick" | "fail", taskId: string) => go({ name, orderId: order.id, taskId, visitId: visit.id });
  const pack = orderPackage(data, config, order, "trabajador");
  const back = order.exchangeRef ? returningFromDelivery(data, order.shopId, order.lines[0].product, order.exchangeRef) : [];
  return (
    <section aria-label={`Orden ${order.code}`} data-tour="orden-movil" className="space-y-2 rounded-2xl bg-white p-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-extrabold">{order.code}</h4>{attempt ? <Badge tone={attempt.outcome === "no_recogida" ? "amber" : "green"}>{attemptTitle(attempt)}</Badge> : active && halfway ? <Badge tone="amber">A medias, sin guardar</Badge> : <OrderBadge data={data} order={order} />}</div>
      <p className="font-semibold">{productText(order)}</p>
      <p className="text-sm text-ink-500">Motivo de la recogida: {order.reason}</p>
      {order.exchangeRef && <p className="text-sm"><Badge tone="blue">Intercambio con {order.exchangeRef}</Badge> Cada operación tiene su resultado.</p>}
      {back.length > 0 && <p className="rounded-xl bg-amber-50 p-2 text-sm">Lo rechazado en la entrega ya vuelve al almacén: no lo recojas otra vez aquí.</p>}
      {order.attempts.filter((a) => a.visitId !== visit.id).length > 0 && <p className="text-sm">Intentos anteriores: {order.attempts.filter((a) => a.visitId !== visit.id).length}. Último: {attemptTitle(order.attempts.filter((a) => a.visitId !== visit.id).at(-1)!).toLowerCase()}.</p>}
      {!attempt && <Conditions config={config} order={order} />}
      <Merchandise pack={pack} name={order.code} plain />
      {active && (
        <div className="grid gap-2">
          <button type="button" data-tour="recoger" className={buttonClass("primary", "md", "w-full")} onClick={() => open("pick", order.task!.id)}>{halfway ? "Seguir con la recogida" : "Recoger"}<span className="sr-only"> {order.code}</span></button>
          <button type="button" data-tour="no-recoger" className={buttonClass("outline", "md", "w-full")} onClick={() => open("fail", order.task!.id)}>No se ha podido recoger<span className="sr-only"> {order.code}</span></button>
        </div>
      )}
      {attempt && (
        <div className="grid gap-2">
          <button type="button" className={buttonClass("soft", "md", "w-full")} onClick={() => go({ name: "document", orderId: order.id, attemptId: attempt.id, visitId: visit.id })}><FileText className="size-5" aria-hidden="true" /> Ver documento<span className="sr-only"> de {order.code}</span></button>
          {!mine && visit.date === data.today && (
            <details className="rounded-xl bg-mist p-3 text-sm">
              <summary className="cursor-pointer font-bold">Añadir mi registro<span className="sr-only"> de {order.code}</span></summary>
              <p className="my-2">{personName(data, attempt.by)} ya lo ha registrado. Si coincides se suman tus pruebas; si no, decide la oficina.</p>
              <div className="grid gap-2">
                <button type="button" className={buttonClass("primary", "md", "w-full")} onClick={() => open("pick", attempt.taskId)}>Yo lo he recogido</button>
                <button type="button" className={buttonClass("outline", "md", "w-full")} onClick={() => open("fail", attempt.taskId)}>No se ha recogido</button>
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  );
}

function RequestList({ list, member }: { list: PickupRequest[]; member: string }) {
  if (!list.length) return null;
  return (
    <Panel title="Mis solicitudes">
      <ul className="space-y-2">{list.map((r) => <RequestItem key={r.id} request={r} member={member} />)}</ul>
    </Panel>
  );
}
function RequestItem({ request, member }: { request: PickupRequest; member: string }) {
  const { view, enqueue } = usePickupDevice();
  const [text, setText] = useState("");
  const [label, tone] = requestStatus[request.status];
  return (
    <li className="space-y-2 rounded-xl border border-line p-3 text-sm">
      <p className="flex flex-wrap items-center justify-between gap-2"><b>{request.product}</b><Badge tone={tone}>{label}</Badge></p>
      <p className="text-ink-500">{shopById(view, request.shopId).name}</p>
      {request.messages.map((m, i) => <p key={i} className="rounded-lg bg-mist p-2"><b>{m.from}:</b> {m.text}</p>)}
      {request.status === "aprobada" && <p role="status" className="font-semibold text-green-800">{request.kind === "condicion" ? "Puedes recogerlo aunque no cumpla la condición." : visitById(view, request.visitId)?.status === "prevista" ? "Ya está en la visita. Falta recogerlo." : "Ya no estabas en la tienda: se recogerá en otra visita."}</p>}
      {request.status === "rechazada" && <p role="status" className="font-semibold">No lo recojas.</p>}
      {request.status === "informacion" && (
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; enqueue({ type: "answer", requestId: request.id, text: text.trim(), by: member, label: `Respuesta sobre ${request.product}` }); setText(""); }}>
          <input className={inputClass} aria-label={`Respuesta sobre ${request.product}`} value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className={buttonClass("soft", "sm")}>Responder</button>
        </form>
      )}
    </li>
  );
}

function RequestForm({ visit, member, onDone }: { visit: Visit; member: string; onDone: (sent: boolean) => void }) {
  const { view, config, enqueue } = usePickupDevice();
  const form = useDraft(`solicitud|${visit.id}|${member}|${view.today}`, () => ({ product: "", model: "", qty: 1, measure: "ud" as Measure, reason: "", photo: false }));
  const draft = form.value;
  const setDraft = (next: typeof draft) => form.set(() => next);
  const back = returningFromDelivery(view, visit.shopId, draft.product);
  const ready = draft.product.trim() && draft.reason.trim();
  const request: () => PickupRequest = () => ({
    id: uid("per"), kind: "imprevista", shopId: visit.shopId, visitId: visit.id, product: draft.product.trim(), model: draft.model.trim(), qty: draft.qty, measure: draft.measure, serial: false,
    reason: draft.reason.trim(), photo: draft.photo, by: member, at: nowIso(view.today), status: "pendiente", messages: [],
  });
  return (
    <>
      <Recovered draft={form} />
      <Panel title="Solicitar otra recogida" action={<InfoTip id="recogidas.imprevistas" />}>
        <p className="mb-3 text-sm text-ink-500">{shopById(view, visit.shopId).name}. {config.unplanned === "permitido" ? "La empresa te permite crearla directamente." : "Alguien tiene que autorizarla antes de que te la lleves. Si no contestan, no está autorizada."}</p>
        <div className="space-y-3" data-tour="formulario-solicitud">
          <Field label="Producto"><input className={inputClass} value={draft.product} onChange={(e) => setDraft({ ...draft, product: e.target.value })} /></Field>
          <Field label="Modelo o referencia (opcional)"><input className={inputClass} value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })} /></Field>
          <NumberStepper label="Cantidad" value={draft.qty} max={50} onChange={(qty) => setDraft({ ...draft, qty: Math.max(1, qty) })} />
          <Field label="Se cuenta en"><select className={inputClass} value={draft.measure} onChange={(e) => setDraft({ ...draft, measure: e.target.value as Measure })}>{Object.entries(plural).map(([id, [, many]]) => <option key={id} value={id}>{many}</option>)}</select></Field>
          <Field label="Por qué hay que recogerlo"><textarea className={`${inputClass} min-h-20`} value={draft.reason} onChange={(e) => setDraft({ ...draft, reason: e.target.value })} /></Field>
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-5 accent-brand-600" checked={draft.photo} onChange={(e) => setDraft({ ...draft, photo: e.target.checked })} /> Adjuntar foto (simulada)</label>
        </div>
        {back.length > 0 && <p className="mt-2 rounded-xl bg-amber-50 p-2 text-sm">Ese producto ya vuelve al almacén por un rechazo de la entrega. Pídelo solo si es otra unidad.</p>}
      </Panel>
      <Autosaved draft={form} pending="Hasta que la envíes, la oficina no la ve." />
      <button type="button" className={buttonClass("primary", "lg", "w-full disabled:opacity-50")} disabled={!ready} onClick={() => { enqueue({ type: "request", request: request(), label: `Solicitud · ${draft.product.trim()}` }); form.clear(); onDone(true); }}>{config.unplanned === "permitido" ? "Crear orden" : "Pedir permiso"}</button>
      <button type="button" data-tour="volver-movil" className={buttonClass("outline", "md", "w-full")} onClick={() => onDone(false)}>{form.kept ? "Volver y seguir después" : "Volver sin guardar"}</button>
    </>
  );
}
