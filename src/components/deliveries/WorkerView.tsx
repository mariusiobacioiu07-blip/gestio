"use client";

import { count } from "@/features/common/text";
import { ArrowDown, ArrowLeft, ArrowUp, Camera, Check, ChevronRight, Navigation, Phone as PhoneIcon, Plus, ScanLine, TriangleAlert } from "lucide-react";
import { deliveryPackage } from "@/features/goods/documents";
import { deliveryRights } from "@/features/goods/goods";
import { Merchandise } from "@/components/goods/Merchandise";
import { useState } from "react";
import { PhotoThumb } from "@/components/demo/Evidence";
import { SignedContent, SignSlot, useSigning } from "@/components/demo/Signing";
import type { Seals } from "@/features/common/signing";
import { CrewPhones, DeviceBar, PhoneFrame } from "@/components/demo/Phone";
import { Badge, Choice, Field, inputClass, Panel, ProgressBar, Segmented, Sheet } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { dayOptions, details, isDue, isUnassigned, jornadas, memberJornadas, phoneCrews, registeredBy, shownWorkers, uses, workGroups, worksOn } from "@/features/deliveries/assign";
import { outcomes, type ConfirmLevel } from "@/features/deliveries/config";
import { hasRecordBy, openDiscrepancies } from "@/features/deliveries/discrepancies";
import { addDays } from "@/features/deliveries/seed";
import { docGroups, docRef, hasQuickDoc, quantities, refWord, shopOf, stopStatus, uid, nowIso, workerName } from "@/features/deliveries/logic";
import { invoiceExists, mobileStop, sampleImport } from "@/features/deliveries/service";
import { DeviceProvider, useDeliveries, useDevice } from "@/features/deliveries/store";
import type { Data, Doc, Group, Stop, Unit } from "@/features/deliveries/types";
import { ConfirmFlow } from "./ConfirmFlow";
import { ScanSimulator, scanTypes } from "./ScanSimulator";
import { StatusBadge } from "./StatusBadge";
import { FinishButton } from "./DayEnd";
import { WorkerGoods } from "./Goods";
import { loadNotice } from "@/features/deliveries/custody";
import { PastAttempts } from "./PastAttempts";
import { PasteLines } from "@/components/demo/PasteLines";
import { DayDetail } from "@/components/demo/DayReport";
import { Autosaved, Recovered } from "@/components/demo/Autosave";
import { useDraft, useStarted } from "@/features/common/drafts";
import { daySummary, nothingYet } from "@/features/pickups/day";

const byDocument: ConfirmLevel[] = ["pedido", "factura", "albaran"];

/** El móvil de cada trabajador. */
export function WorkerView() {
  const { server, config } = useDeliveries();
  return (
    <CrewPhones people={shownWorkers(server, config, server.stops, (id) => server.stops.some((s) => registeredBy(s, id)))} groups={jornadas(server, config)} roles={{ driver: uses(config, "conductor"), helper: uses(config, "ayudante") }}
      hint="Dos móviles independientes comparten la jornada. Para probarlo: deja uno sin cobertura, registra la misma entrega en los dos y recupera la conexión. Si coinciden, se suman las pruebas; si no, decide administración."
      render={(phone) => (
        <DeviceProvider value={phone.id}>
          <Phone key={phone.member} title={phone.title} member={phone.member} />
        </DeviceProvider>
      )} />
  );
}

/** Con quién, con qué, cuándo y desde dónde se trabaja. Solo lo que usa la empresa. */
export function CrewInfo({ data, group, member, unit, driver }: { data: Data; group: Group; member: string; unit: Unit; driver: boolean }) {
  const others = group.members.filter((m) => m !== member).map((m) => `${workerName(data, m)}${driver && m === group.members[0] ? " (conduce)" : ""}`);
  return (
    <div className="text-sm">
      {unit === "trabajador" ? <p>Solo tu trabajo</p> : unit !== "pareja" && <p className="font-semibold">{group.name}</p>}
      {others.length > 0 && <p>Con {others.join(", ")}</p>}
      {details(data, group).map((d) => <p key={d.dim}>{d.label}: {d.value}</p>)}
    </div>
  );
}

/** Lo que esta persona ya ha registrado. Sigue aquí aunque cambien la configuración o las asignaciones. */
export function History({ items, onOpen }: { items: { id: string; date: string; title: string; detail: string }[]; onOpen: (id: string) => void }) {
  if (!items.length) return null;
  return (
    <details className="rounded-2xl bg-white p-3 shadow-card" data-tour="historial-movil">
      <summary className="flex min-h-11 cursor-pointer items-center font-bold">Mi historial ({items.length})</summary>
      <ul className="divide-y divide-line">
        {items.map((x) => <li key={x.id}><button type="button" onClick={() => onOpen(x.id)} className="min-h-12 w-full py-2 text-left text-sm"><b className="block">{x.title}</b><span className="text-ink-500">{x.date.split("-").reverse().join("/")} · {x.detail}</span></button></li>)}
      </ul>
    </details>
  );
}

type Screen = { name: "day" } | { name: "stop"; id: string } | { name: "confirm"; id: string; docIds: string[] } | { name: "new" } | { name: "summary" } | { name: "incident"; id: string };

function Phone({ title, member }: { title: string; member: string }) {
  const { view: data, config, outbox, online, failNext, synced, notice, setOnline, setFailNext, retry, enqueue, closeNotice, id: device } = useDevice();
  const unit = config.assignBy;
  const [screen, setScreen] = useState<Screen>({ name: "day" });
  const [toast, setToast] = useState("");
  const [scanning, setScanning] = useState(false);
  const [day, setDay] = useState(data.today);

  const started = useStarted();
  const go = (next: Screen) => { setToast(""); setScreen(next); };
  const resolved = (s: Stop) => s.docs.every((d) => s.resolutions[d.id]);
  const onDay = (s: Stop) => !config.planByDate || isDue(data.today, day, s.date, !resolved(s));
  const crews = memberJornadas(data, config, member, config.planByDate ? day : data.today);
  /** Jornada en la que entra lo que esta persona cree o coja. */
  const group = crews[0];
  // Todo lo que le toca o ya registró, sea cual sea la forma de repartir.
  const own = data.stops.filter((s) => worksOn(data, config, s, member));
  const place = new Map(crews.map((g, i) => [g.id, i]));
  const rank = (s: Stop) => place.get(s.assigned[unit] ?? "") ?? 99;
  const mine = own.filter(onDay).sort((a, b) => a.date.localeCompare(b.date) || rank(a) - rank(b) || a.order - b.order);
  const shownCrews = phoneCrews(data, config, crews, mine);
  const history = data.stops.filter((s) => registeredBy(s, member)).sort((a, b) => b.date.localeCompare(a.date));
  const free = data.stops.filter((s) => isUnassigned(data, config, s) && onDay(s) && !resolved(s) && !mine.includes(s));
  const done = mine.filter(resolved).length;
  /** Empezado y guardado en el móvil, pero sin confirmar: no cuenta como hecho. */
  const halfway = (s: Stop) => !resolved(s) && started(`entrega|${s.id}|${member}|${data.today}`);
  const unfinished = own.filter((s) => s.date <= data.today && !resolved(s)).map((s) => `${shopOf(data, s).name}${halfway(s) ? " (empezada, sin confirmar)" : ""}`);
  const today = daySummary(data, config, { date: data.today, member });
  const load = new Map<string, number>();
  for (const s of mine) for (const doc of s.docs) if (!s.resolutions[doc.id]) for (const line of doc.lines) load.set(line.name, (load.get(line.name) ?? 0) + line.qty);
  const creators = [
    config.quickOnly || config.intro.includes("foto"),
    config.intro.includes("movil"),
    config.intro.includes("qr"),
    config.intro.includes("barras"),
  ].some(Boolean);
  const types = scanTypes(config);
  const stop = "id" in screen ? data.stops.find((s) => s.id === screen.id) : undefined;
  const back = (to: Screen, text = "Mi jornada") => (
    <button type="button" data-tour="volver-movil" onClick={() => go(to)} className="flex min-h-11 items-center gap-2 font-semibold text-brand-600">
      <ArrowLeft className="size-5" aria-hidden="true" /> {text}
    </button>
  );

  function move(index: number, by: number) {
    const ids = mine.map((s) => s.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    enqueue({ type: "reorder", stopIds: ids, label: "Nuevo orden de paradas" });
  }

  const connection = <DeviceBar {...{ online, failNext, outbox, synced, notice, setOnline, setFailNext, retry }} />;

  const newButton = creators && (
    <button type="button" data-tour="nueva-movil" onClick={() => go({ name: "new" })} className={buttonClass(config.quickOnly ? "primary" : "outline", "lg", "w-full")}>
      <Plus className="size-6" aria-hidden="true" /> Nueva entrega
    </button>
  );

  let content: React.ReactNode;

  if (screen.name === "new") {
    content = <>{back({ name: "day" })}<NewFromPhone groupId={group?.id} member={member} onDone={() => { setScreen({ name: "day" }); setToast("Entrega guardada"); }} /></>;
  } else if (screen.name === "confirm" && stop) {
    content = (
      <>
        {back({ name: "stop", id: stop.id }, "Volver")}
        <h2 className="text-xl font-extrabold">{shopOf(data, stop).name}</h2>
        <ConfirmFlow stop={stop} docIds={screen.docIds} actorId={member} onDone={(saved) => {
          // Era lo último de esta visita: se vuelve a la ruta sin un paso más. Desde allí se puede consultar.
          const closed = saved && config.autoClose && stop.docs.every((d) => stop.resolutions[d.id] || screen.docIds.includes(d.id)) && screen.docIds.some((id) => !stop.resolutions[id]);
          setScreen(closed ? { name: "day" } : { name: "stop", id: stop.id });
          setToast(closed ? `Guardado en el dispositivo. ${shopOf(data, stop).name}: todo registrado.` : saved ? "Guardado en el dispositivo" : "");
        }} />
      </>
    );
  } else if (screen.name === "summary") {
    content = (
      <>
        {back({ name: "day" })}
        <h2 className="text-2xl font-extrabold">Resumen de hoy</h2>
        <p className="text-sm text-ink-500">Se hace solo con lo que has registrado. La oficina ve lo mismo.</p>
        {outbox.length > 0 && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">{count(outbox.length, "registro")} sin enviar todavía: la oficina lo verá cuando haya cobertura.</p>}
        <Panel><DayDetail summary={today} both={{ entregas: true, recogidas: false }} names={deliveryRights(config, "trabajador").has("productos")} /></Panel>
      </>
    );
  } else if (screen.name === "incident" && stop) {
    content = <>{back({ name: "stop", id: stop.id }, "Volver")}<IncidentForm stopId={stop.id} member={member} shopName={shopOf(data, stop).name} onDone={() => { setScreen({ name: "stop", id: stop.id }); setToast("Incidencia registrada"); }} /></>;
  } else if (screen.name === "stop" && stop) {
    const s = shopOf(data, stop);
    const pending = stop.docs.filter((d) => !stop.resolutions[d.id]);
    const perDoc = byDocument.includes(config.confirmLevel);
    const blocks = perDoc ? docGroups(stop.docs, config.confirmLevel) : [stop.docs];
    const openBlocks = blocks.filter((block) => block.some((d) => !stop.resolutions[d.id]));
    const confirm = (docs: Doc[]) => go({ name: "confirm", id: stop.id, docIds: docs.filter((d) => !stop.resolutions[d.id]).map((d) => d.id) });
    // Documentos de un compañero en los que esta persona aún puede aportar su registro.
    const joinable = (docs: Doc[]) => docs.filter((d) => stop.resolutions[d.id] && !hasRecordBy(stop, d.id, member));
    // Aquí solo va lo ya registrado: la mercancía y los documentos se consultan arriba.
    const docList = (docs: Doc[]) => docs.filter((d) => stop.resolutions[d.id]).map((doc) => {
      const result = stop.resolutions[doc.id];
      const rejected = result.lines.reduce((n, l) => n + l.rejected, 0);
      return (
        <div key={doc.id} className="border-t border-line py-2 first:border-0">
          {!perDoc && <p className="text-sm font-semibold">Factura {doc.invoiceRef}</p>}
          <p className="flex flex-wrap items-center gap-2 text-sm font-semibold"><Check className="size-4 text-ok" aria-hidden="true" />{outcomes[result.outcome]}{result.reason ? `: ${result.reason}` : ""} · registrada por {workerName(data, result.by)}{rejected > 0 && <Badge tone="red">{count(rejected, "rechazada")}</Badge>}</p>
          {result.extras && <p className="text-sm text-ink-500">También por {result.extras.map((x) => workerName(data, x.by)).join(", ")}</p>}
          {openDiscrepancies(stop).some((x) => x.docId === doc.id) && <p className="text-sm font-semibold text-red-800">Hay registros distintos. Lo decidirá administración.</p>}
        </div>
      );
    });
    content = (
      <>
        {back({ name: "day" })}
        <div>
          <h2 className="text-2xl leading-tight font-extrabold">{s.name}</h2>
          <p className="text-ink-700">{s.address}</p>
          <p className="text-sm text-ink-500">{s.phone}</p>
          <div className="mt-2"><StatusBadge status={stopStatus(stop, data.today, unit)} /></div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={buttonClass("soft", "md")} onClick={() => setToast(`Llamada simulada a ${s.phone}`)}><PhoneIcon className="size-5" aria-hidden="true" /> Llamar</button>
          <button type="button" className={buttonClass("soft", "md")} onClick={() => setToast(`Navegación simulada hasta ${s.address}`)}><Navigation className="size-5" aria-hidden="true" /> Navegar</button>
        </div>
        {s.notes && <p className="rounded-xl bg-brand-50 p-3 text-sm"><b>Observaciones:</b> {s.notes}</p>}
        {loadNotice(data, config, stop) && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">{loadNotice(data, config, stop)}</p>}
        <PastAttempts data={data} stop={stop} />
        <Merchandise pack={deliveryPackage(data, config, stop, "trabajador")} name={s.name} />
        {blocks.map((block) => {
          if (!perDoc && !block.some((d) => stop.resolutions[d.id])) return null;
          const open = block.some((d) => !stop.resolutions[d.id]);
          const name = perDoc ? `${refWord(config.confirmLevel)} ${docRef(block[0], config.confirmLevel)}` : "Ya registrado";
          return (
            <Panel key={block[0].id} title={name}>
              {perDoc && <p className="text-sm text-ink-500">{count(new Set(block.flatMap((d) => d.lines.map((l) => l.name))).size, "producto")} · {count(block.reduce((n, d) => n + d.lines.reduce((m, l) => m + l.qty, 0), 0), "unidad", "unidades")}</p>}
              {perDoc && block.length > 1 && <p className="text-sm text-ink-500">Agrupa {block.length} facturas: se confirman juntas.</p>}
              {docList(block)}
              {perDoc && open && (
                <button type="button" data-tour="confirmar" className={buttonClass("primary", "md", "mt-2 w-full")} onClick={() => confirm(block)}>Confirmar<span className="sr-only"> {name}</span></button>
              )}
              {joinable(block).length > 0 && (
                <button type="button" className={buttonClass("soft", "md", "mt-2 w-full")} onClick={() => go({ name: "confirm", id: stop.id, docIds: joinable(block).map((d) => d.id) })}>Añadir mi registro<span className="sr-only"> de {name}</span></button>
              )}
            </Panel>
          );
        })}
        {pending.length > 0 && (!perDoc || (config.confirmAll && openBlocks.length > 1)) && (
          <button type="button" data-tour="confirmar" className={buttonClass("primary", "lg", "w-full")} onClick={() => confirm(pending)}>
            <Check className="size-6" aria-hidden="true" /> {perDoc ? "Confirmar todo lo pendiente" : "Confirmar entrega"}
          </button>
        )}
        {data.incidents.filter((i) => i.stopId === stop.id).map((i) => (
          <p key={i.id} className="rounded-xl bg-amber-50 p-3 text-sm"><b>{i.title}:</b> {i.detail} <span className="text-ink-500">· {workerName(data, i.by)}</span></p>
        ))}
        <button type="button" data-tour="incidencia" className={buttonClass("outline", "md", "w-full")} onClick={() => go({ name: "incident", id: stop.id })}>
          <TriangleAlert className="size-5" aria-hidden="true" /> Registrar incidencia
        </button>
      </>
    );
  } else {
    const workList = (
      <>
            {!mine.length && <p className="rounded-xl bg-white p-3 text-sm shadow-card">No tienes entregas asignadas para este día.</p>}
            <ol className="space-y-2" data-tour="visitas-movil">
              {mine.map((s, i) => (
                <li key={s.id} className="flex gap-2">
                  <button type="button" data-tour={s.docs.some((d) => !s.resolutions[d.id]) ? "visita-pendiente" : undefined} onClick={() => go({ name: "stop", id: s.id })} className="flex min-h-18 min-w-0 flex-1 items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-card">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-600 font-bold text-white">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block leading-tight font-bold">{shopOf(data, s).name}</span>
                      <span className="block text-sm text-ink-500">
                        {count(s.docs.length, "factura")} · {count(quantities(s).total, "unidad", "unidades")}{unit === "zona" ? ` · ${shopOf(data, s).address.split(",")[0]}` : ""}{!config.planByDate && s.date !== data.today ? ` · ${s.date.split("-").reverse().join("/")}` : ""}
                      </span>
                      {halfway(s) ? <Badge tone="amber">A medias, sin confirmar</Badge> : <StatusBadge status={stopStatus(s, data.today, unit)} />}
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-brand-600" aria-hidden="true" />
                  </button>
                  {config.freeOrder && (
                    <span className="flex flex-col justify-center gap-1">
                      <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Subir ${shopOf(data, s).name}`} className="grid size-11 place-items-center rounded-lg bg-white shadow-card disabled:opacity-30"><ArrowUp className="size-4" aria-hidden="true" /></button>
                      <button type="button" disabled={i === mine.length - 1} onClick={() => move(i, 1)} aria-label={`Bajar ${shopOf(data, s).name}`} className="grid size-11 place-items-center rounded-lg bg-white shadow-card disabled:opacity-30"><ArrowDown className="size-4" aria-hidden="true" /></button>
                    </span>
                  )}
                </li>
              ))}
            </ol>
            {!config.freeOrder && <p className="text-sm text-ink-500">El orden de las paradas lo fija la empresa.</p>}
      </>
    );
    content = (
      <>
        <div>
          <h2 className="text-2xl font-extrabold">Mi jornada</h2>
          <p className="text-sm text-ink-500">{new Date(`${config.planByDate ? day : data.today}T12:00:00`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}{config.planByDate ? "" : " · todo lo asignado"}</p>
        </div>
        {config.planByDate && !config.quickOnly && (
          <Segmented label="Día" value={day} onChange={setDay} options={dayOptions(data.today, addDays(data.today, 1), own.filter((s) => !resolved(s)).map((s) => s.date))} />
        )}
        <Panel>
          <p className="font-bold">{workerName(data, member)}</p>
          {!config.quickOnly && (
            <>
              {shownCrews.map((c, i) => <CrewInfo key={i} data={data} member={member} {...c} />)}
              {!shownCrews.length && <p className="text-sm">Ese día no estás en ninguna jornada.</p>}
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[["Establecimientos", mine.length], ["Facturas", mine.reduce((n, s) => n + s.docs.length, 0)], ["Unidades", mine.reduce((n, s) => n + quantities(s).total, 0)]].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-mist p-2"><dd className="text-xl font-extrabold">{v}</dd><dt className="text-xs">{k}</dt></div>
                ))}
              </dl>
              <p className="mt-3 mb-1 text-sm font-semibold">{count(mine.length - done, "pendiente")} · {count(done, "completada")}</p>
              <ProgressBar label="Progreso de la jornada" value={done} max={mine.length} />
              {crews.some((crew) => crew.vehicleId) && (
                <details className="mt-3 rounded-xl bg-mist p-3 text-sm">
                  <summary className="cursor-pointer font-bold">Carga pendiente del vehículo: {count([...load.values()].reduce((a, b) => a + b, 0), "unidad", "unidades")}</summary>
                  {deliveryRights(config, "trabajador").has("productos") && <ul className="mt-2 space-y-1">{[...load].map(([name, qty]) => <li key={name}>{qty} × {name}</li>)}</ul>}
                </details>
              )}
            </>
          )}
          <div className="mt-3">{connection}</div>
        </Panel>

        {config.quickOnly && newButton}
        {config.quickOnly && (
          <ul className="space-y-2" aria-label="Entregas enviadas">
              {own.filter(hasQuickDoc).map((s) => <li key={s.id} className="rounded-xl bg-white p-3 shadow-card"><b>{shopOf(data, s).name}</b> · {s.docs.filter((d) => s.resolutions[d.id]?.evidence.photos.includes("documento")).map((d) => d.invoiceRef).join(", ")}</li>)}
            </ul>
        )}
        {config.quickOnly ? own.some((s) => !hasQuickDoc(s)) && (
          <details className="rounded-2xl bg-white p-3 shadow-card" data-tour="trabajo-asignado">
            <summary className="flex min-h-11 cursor-pointer items-center font-bold">Trabajo asignado antes ({count(own.filter((s) => !resolved(s)).length, "pendiente")})</summary>
            <div className="space-y-2 pt-2">{workList}</div>
          </details>
        ) : workList}
        {!config.quickOnly && config.allowUnassigned && (
              <Panel title="Entregas sin asignar">
                {free.length > 0 && !group && <p className="mb-2 text-sm text-ink-700">Para coger trabajo tienes que estar en una jornada. Pídeselo a la oficina.</p>}
                {free.length ? (
                  <ul className="space-y-2">
                    {free.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{shopOf(data, s).name}</span>
                        <button type="button" disabled={!group} className={buttonClass("soft", "sm", "disabled:opacity-40")} onClick={() => group && enqueue({ type: "claim", stopId: s.id, unit, groupId: group.id, by: member, label: `Coger ${shopOf(data, s).name}` })}>Coger</button>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-ink-500">No queda ninguna.</p>}
              </Panel>
            )}
        {!config.quickOnly && newButton}
        <WorkerGoods member={member} />
        <History items={history.map((s) => ({ id: s.id, date: s.date, title: shopOf(data, s).name, detail: s.docs.filter((d) => s.resolutions[d.id]).map((d) => `${d.invoiceRef}: ${outcomes[s.resolutions[d.id].outcome].toLowerCase()}`).join(" · ") }))} onOpen={(id) => go({ name: "stop", id })} />
        <div className="grid gap-2">
          {types.length > 0 && <button type="button" className={buttonClass("soft", "md")} onClick={() => setScanning(true)}><ScanLine className="size-5" aria-hidden="true" /> Escanear</button>}
                  </div>
        {!nothingYet(today) && <button type="button" data-tour="ver-resumen" className={buttonClass("outline", "md", "w-full")} onClick={() => go({ name: "summary" })}>Ver el resumen de hoy</button>}
        {(crews.length > 0 || mine.some((s) => s.org)) && (
          <div data-tour="finalizar-jornada"><FinishButton label="Finalizar jornada" pending={unfinished} text="Lo pendiente no se pierde: la oficina lo verá para decidir cuándo se entrega."
            onFinish={() => { for (const g of workGroups(config, memberJornadas(data, config, member), mine)) enqueue({ type: "end_day", ...g, by: member, left: unfinished, label: "Fin de jornada" }); setScreen({ name: "summary" }); setToast("Jornada finalizada"); }} /></div>
        )}
      </>
    );
  }

  return (
    <>
      <PhoneFrame device={device} title={title} screen={screen} notice={notice} onCloseNotice={closeNotice} toast={toast}>{content}</PhoneFrame>
      <Sheet open={scanning} onClose={() => setScanning(false)} title="Escanear"><ScanSimulator types={types} /></Sheet>
    </>
  );
}

function IncidentForm({ stopId, member, shopName, onDone }: { stopId: string; member: string; shopName: string; onDone: () => void }) {
  const { view, enqueue } = useDevice();
  const draft = useDraft(`incidencia|${stopId}|${member}|${view.today}`, () => ({ title: "Producto dañado", detail: "", photo: false }));
  const { title, detail, photo } = draft.value;
  const set = (change: Partial<typeof draft.value>) => draft.set((d) => ({ ...d, ...change }));
  return (
    <Panel title="Nueva incidencia">
      <Recovered draft={draft} />
      <p className="mb-2 text-sm text-ink-500">{shopName}. No cambia el resultado de la entrega.</p>
      <Field label="Tipo">
        <select className={inputClass} value={title} onChange={(e) => set({ title: e.target.value })}>
          {["Producto dañado", "Falta mercancía", "Problema de acceso", "Retraso", "Avería del vehículo", "Otra"].map((t) => <option key={t}>{t}</option>)}
        </select>
      </Field>
      <div className="mt-2"><Field label="Descripción"><textarea className={`${inputClass} min-h-24`} value={detail} onChange={(e) => set({ detail: e.target.value })} /></Field></div>
      <button type="button" className={buttonClass(photo ? "outline" : "soft", "md", "mt-2 w-full")} onClick={() => set({ photo: true })}>
        <Camera className="size-5" aria-hidden="true" /> {photo ? "Foto añadida" : "Añadir foto (simulada)"}
      </button>
      {photo && <div className="mt-2"><PhotoThumb kind="mercancia" /></div>}
      <Autosaved draft={draft} pending="Hasta que la registres, la oficina no la ve." />
      <button type="button" className={buttonClass("primary", "lg", "mt-3 w-full")}
        onClick={() => {
          enqueue({ type: "incident", label: `Incidencia · ${shopName}`, incident: { id: uid("inc"), stopId, title, detail: detail.trim() || "Sin descripción", by: member, at: nowIso(view.today), open: true, photo } });
          draft.clear();
          onDone();
        }}>
        Registrar
      </button>
    </Panel>
  );
}

type Method = "foto" | "movil" | "qr" | "barras";

/** Altas desde el móvil: solo aparecen los métodos que la empresa haya activado. */
export function NewFromPhone({ groupId, member, onDone }: { groupId?: string; member: string; onDone: () => void }) {
  const { config } = useDevice();
  const methods: { id: Method; label: string }[] = [
    ...(config.quickOnly || config.intro.includes("foto") ? [{ id: "foto" as const, label: "Foto" }] : []),
    ...(!config.quickOnly && config.intro.includes("movil") ? [{ id: "movil" as const, label: "A mano" }] : []),
    ...(!config.quickOnly && config.intro.includes("qr") ? [{ id: "qr" as const, label: "QR" }] : []),
    ...(!config.quickOnly && config.intro.includes("barras") ? [{ id: "barras" as const, label: "Código de barras" }] : []),
  ];
  const [method, setMethod] = useState(methods[0]?.id);
  const props = { groupId, member, onDone };
  return (
    <Panel title="Nueva entrega">
      {methods.length > 1 && <div className="mb-3"><Segmented label="Cómo crear la entrega" value={method!} onChange={setMethod} options={methods} /></div>}
      {method === "foto" && <PhotoDelivery {...props} />}
      {method === "movil" && <ManualDelivery {...props} />}
      {(method === "qr" || method === "barras") && <CodeDelivery key={method} method={method} {...props} />}
    </Panel>
  );
}

type CreateProps = { /** Sin jornada, la entrega queda pendiente de asignar en la oficina. */ groupId?: string; member: string; onDone: () => void };

/** Modalidad rápida: fotografiar, confirmar y enviar. */
function PhotoDelivery({ groupId, member, onDone }: CreateProps) {
  const { view, config, enqueue } = useDevice();
  const [form, setForm] = useState<{ pages: number; client: string; invoice: string; checked: boolean; seals: Seals }>({ pages: 0, client: "Tienda Sol", invoice: "", checked: false, seals: {} });
  const { pages, client, invoice, checked } = form;
  const suggested = `F-${9001 + view.stops.filter((s) => s.quick).length}`;
  const reference = invoice.trim() || suggested;
  const signing = useSigning({ value: form, set: setForm, name: () => "la firma", contents: (d) => ({ todas: { text: [`Documento ${d.invoice.trim() || suggested}`, `Cliente: ${d.client.trim()}`, count(d.pages, "página")] } }) });
  const set = (change: Partial<typeof form>) => signing.change((d) => ({ ...d, ...change }));
  const signature = signing.valid("todas");
  const existing = view.stops.find((s) => s.docs.some((d) => d.invoiceRef.toLowerCase() === reference.toLowerCase()));
  const existingDoc = existing?.docs.find((d) => d.invoiceRef.toLowerCase() === reference.toLowerCase());
  // Si la registró otra persona, se admite como segundo registro; la misma persona no la repite.
  const repeated = Boolean(existing && existingDoc && hasRecordBy(existing, existingDoc.id, member));
  // Una regla que impide confirmar sin firma también vale para el envío rápido.
  const signed = config.rules.some((r) => r.active && r.action === "impedir" && r.condition === "siempre");
  return (
    <>
      {signing.dialog}
      <button type="button" className={buttonClass(pages ? "outline" : "primary", "lg", "w-full")} onClick={() => set({ pages: pages + 1 })}>
        <Camera className="size-6" aria-hidden="true" /> {pages ? "Añadir otra página" : "Fotografiar documento"}
      </button>
      {pages > 0 && (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2">{Array.from({ length: pages }, (_, i) => <PhotoThumb key={i} kind="documento" />)}</div>
          <Field label="Cliente reconocido"><input className={inputClass} value={client} onChange={(e) => set({ client: e.target.value })} /></Field>
          <Field label="Número de documento"><input className={inputClass} placeholder={suggested} value={invoice} onChange={(e) => set({ invoice: e.target.value })} /></Field>
          <Choice label={`He revisado el número ${reference}`} hint="Lectura simulada con dudas: conviene comprobarla." checked={checked} onChange={(checked) => set({ checked })} />
          {signed && <><p className="font-bold">Firma <Badge tone="amber">Obligatoria por regla</Badge></p><SignedContent text={signing.contents.todas.text} /><SignSlot signing={signing} id="todas" /></>}
          {repeated && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900">Ya has registrado {reference}. No se duplica.</p>}
          {existing && !repeated && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">{reference} ya existe: tu registro se unirá a esa factura, sin crear otra entrega.</p>}
          <button type="button" disabled={!checked || !client.trim() || repeated || (signed && !signature)} className={buttonClass("primary", "lg", "w-full disabled:opacity-40")}
            onClick={() => {
              enqueue({ type: "add", label: `Entrega rápida · ${client}`, ...mobileStop(view, config, { client: client.trim(), invoiceRef: reference, groupId, by: member, pages, signature: signature?.image, signed: signature?.text }, nowIso(view.today)) });
              onDone();
            }}>
            <Check className="size-6" aria-hidden="true" /> Confirmar y enviar
          </button>
          <p className="text-sm text-ink-500">Se enviará a los destinos configurados (simulado).</p>
        </div>
      )}
    </>
  );
}

function ManualDelivery({ groupId, member, onDone }: CreateProps) {
  const { view, config, enqueue } = useDevice();
  const draft = useDraft(`alta-entrega|${member}|${view.today}`, () => ({ client: "", invoice: "", lines: [{ name: "", qty: 1 }] }));
  const form = draft.value;
  const set = (next: Partial<typeof form>) => draft.set((d) => ({ ...d, ...next }));
  const change = (i: number, next: Partial<(typeof form.lines)[number]>) => set({ lines: form.lines.map((l, n) => (n === i ? { ...l, ...next } : l)) });
  const products = [...new Set(view.stops.slice(0, 60).flatMap((s) => s.docs.flatMap((d) => d.lines.map((l) => l.name))))].slice(0, 40);
  const repeated = Boolean(form.invoice.trim()) && invoiceExists(view, form.invoice);
  return (
    <form className="space-y-2" onSubmit={(e) => {
      e.preventDefault();
      if (repeated) return;
      enqueue({ type: "add", label: `Alta · ${form.client}`, ...mobileStop(view, config, { client: form.client.trim(), invoiceRef: form.invoice.trim(), groupId, by: member, lines: form.lines.map((l) => ({ name: l.name.trim(), qty: l.qty, price: 0 })) }, nowIso(view.today)) });
      draft.clear();
      onDone();
    }}>
      <Recovered draft={draft} />
      <Field label="Cliente"><input required className={inputClass} value={form.client} onChange={(e) => set({ client: e.target.value })} /></Field>
      <Field label="Número de factura"><input required className={inputClass} value={form.invoice} onChange={(e) => set({ invoice: e.target.value })} /></Field>
      <datalist id="productos-movil">{products.map((p) => <option key={p} value={p} />)}</datalist>
      {form.lines.map((line, i) => (
        <div key={i} className="grid grid-cols-[1fr_5rem] gap-2">
          <Field label={form.lines.length > 1 ? `Producto ${i + 1}` : "Producto"}><input required className={inputClass} list="productos-movil" value={line.name} onChange={(e) => change(i, { name: e.target.value })} /></Field>
          <Field label={form.lines.length > 1 ? `Cantidad ${i + 1}` : "Cantidad"}><input required type="number" min="1" className={inputClass} value={line.qty} onChange={(e) => change(i, { qty: Math.max(1, Math.floor(Number(e.target.value))) })} /></Field>
          {form.lines.length > 1 && <button type="button" className="col-span-2 min-h-11 text-left text-sm font-semibold text-red-800" onClick={() => set({ lines: form.lines.filter((_, n) => n !== i) })}>Quitar producto {i + 1}</button>}
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass("soft", "sm")} onClick={() => set({ lines: [...form.lines, { name: "", qty: 1 }] })}>Añadir producto</button>
        <PasteLines known={products} onAdd={(pasted) => set({ lines: [...form.lines.filter((l) => l.name.trim()), ...pasted.map((l) => ({ name: l.name, qty: l.qty }))] })} />
      </div>
      {repeated && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900">Esa factura ya existe.</p>}
      <Autosaved draft={draft} pending="Hasta que la crees, la oficina no la ve." />
      <button type="submit" disabled={repeated} className={buttonClass("primary", "lg", "w-full disabled:opacity-40")}>Crear entrega</button>
    </form>
  );
}

function CodeDelivery({ method, groupId, member, onDone }: CreateProps & { method: "qr" | "barras" }) {
  const { view, config, enqueue } = useDevice();
  const [read, setRead] = useState(false);
  const row = sampleImport(view, method).rows[0];
  const repeated = invoiceExists(view, row.invoiceRef);
  return (
    <div className="space-y-2">
      <button type="button" className={buttonClass("soft", "lg", "w-full")} onClick={() => setRead(true)}>
        <ScanLine className="size-6" aria-hidden="true" /> {method === "qr" ? "Leer QR del pedido" : "Leer código de la factura"}
      </button>
      {read && (
        <>
          <p role="status" className="rounded-xl bg-mist p-3 text-sm"><b>{row.invoiceRef} · {row.client}</b><br />{row.lines.map((l) => `${l.qty} × ${l.name}`).join(", ")}</p>
          {repeated && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900">Ya existe. No se duplica.</p>}
          <button type="button" disabled={repeated} className={buttonClass("primary", "lg", "w-full disabled:opacity-40")} onClick={() => {
            enqueue({ type: "add", label: `Alta · ${row.client}`, ...mobileStop(view, config, { client: row.client, invoiceRef: row.invoiceRef, groupId, by: member, lines: row.lines }, nowIso(view.today)) });
            onDone();
          }}>Crear entrega</button>
        </>
      )}
    </div>
  );
}
