"use client";

import { ArrowDown, ArrowLeft, ArrowUp, Camera, Check, ChevronRight, Navigation, Phone, Plus, RefreshCw, ScanLine, TriangleAlert, Wifi, WifiOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { PhotoThumb } from "@/components/demo/Evidence";
import { Badge, Choice, Field, inputClass, Panel, ProgressBar, Segmented, Sheet } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { outcomes, type ConfirmLevel } from "@/features/deliveries/config";
import { nowIso, quantities, stopStatus, uid } from "@/features/deliveries/logic";
import { invoiceExists, quickStop } from "@/features/deliveries/service";
import { useDeliveries } from "@/features/deliveries/store";
import type { Doc, Stop } from "@/features/deliveries/types";
import { ConfirmFlow } from "./ConfirmFlow";
import { ScanSimulator } from "./ScanSimulator";
import { StatusBadge } from "./StatusBadge";

type Screen = { name: "day" } | { name: "stop"; id: string } | { name: "confirm"; id: string; docIds: string[] } | { name: "quick" } | { name: "incident"; id: string };

const docTitle = (doc: Doc, level: ConfirmLevel) => (level === "pedido" ? `Pedido ${doc.orderRef}` : level === "albaran" ? `Albarán ${doc.noteRef}` : `Factura ${doc.invoiceRef}`);
const byDocument: ConfirmLevel[] = ["pedido", "factura", "albaran"];

export function WorkerView() {
  const { device, config, outbox, online, failNext, synced, setOnline, setFailNext, retry, enqueue } = useDeliveries();
  const [routeId, setRouteId] = useState("rt1");
  const [actor, setActor] = useState<"driver" | "helper">("driver");
  const [screen, setScreen] = useState<Screen>({ name: "day" });
  const [toast, setToast] = useState("");
  const [scanning, setScanning] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const shown = useRef(screen);

  useEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    frame.current?.scrollTo({ top: 0 });
    if (frame.current && frame.current.getBoundingClientRect().top < 0) frame.current.scrollIntoView({ block: "start" });
  }, [screen]);

  const crew = config.assignment.includes("pareja") || config.assignment.includes("equipo");
  const route = device.routes.find((r) => r.id === routeId)!;
  const name = (id: string) => device.workers.find((w) => w.id === id)!.name;
  const actorId = crew && actor === "helper" ? route.helperId : route.driverId;
  const vehicle = device.vehicles.find((v) => v.id === route.vehicleId)!;
  const shop = (stop: Stop) => device.establishments.find((e) => e.id === stop.establishmentId)!;
  const today = device.stops.filter((s) => s.date === device.today);
  const mine = today.filter((s) => s.routeId === routeId).sort((a, b) => a.order - b.order);
  const free = today.filter((s) => !s.routeId);
  const resolved = (s: Stop) => s.docs.every((d) => s.resolutions[d.id]);
  const done = mine.filter(resolved).length;
  const units = mine.reduce((n, s) => n + quantities(s).total, 0);
  const invoices = mine.reduce((n, s) => n + s.docs.length, 0);
  const canQuick = config.quickOnly || config.intro.includes("movil") || config.intro.includes("foto");
  const stop = "id" in screen ? device.stops.find((s) => s.id === screen.id) : undefined;
  const back = (to: Screen, text = "Mi jornada") => (
    <button type="button" onClick={() => { setToast(""); setScreen(to); }} className="flex min-h-11 items-center gap-2 font-semibold text-brand-600">
      <ArrowLeft className="size-5" aria-hidden="true" /> {text}
    </button>
  );

  function move(index: number, by: number) {
    const ids = mine.map((s) => s.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    enqueue({ type: "reorder", stopIds: ids, label: "Nuevo orden de paradas" });
  }

  const connection = (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge tone={online ? "green" : "red"}>{online ? <Wifi className="size-3.5" aria-hidden="true" /> : <WifiOff className="size-3.5" aria-hidden="true" />}{online ? "Conectado" : "Sin conexión"}</Badge>
        <button type="button" onClick={() => setOnline(!online)} className={buttonClass("soft", "sm")}>{online ? "Simular sin cobertura" : "Recuperar conexión"}</button>
      </div>
      <label className="flex min-h-10 items-center gap-2 text-sm">
        <input type="checkbox" className="size-5 accent-brand-600" checked={failNext} onChange={(e) => setFailNext(e.target.checked)} /> Simular error en el próximo envío
      </label>
      {outbox.length > 0 && (
        <ul aria-label="Operaciones sin sincronizar" className="space-y-1">
          {outbox.map((op) => (
            <li key={op.id} className="rounded-xl bg-mist p-2 text-sm">
              <p className="font-semibold">{op.label}</p>
              <div className="flex flex-wrap items-center gap-2">
                {op.status === "error" ? (
                  <>
                    <Badge tone="red">Error de envío</Badge>
                    <button type="button" onClick={() => retry(op.id)} className={buttonClass("primary", "sm")}><RefreshCw className="size-4" aria-hidden="true" /> Reintentar</button>
                  </>
                ) : op.status === "enviando" ? (
                  <Badge tone="blue">Enviando…</Badge>
                ) : (
                  <><Badge tone="amber">Guardado en el dispositivo</Badge><Badge>Pendiente de sincronización</Badge></>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {!outbox.length && synced > 0 && <p role="status" className="text-sm font-semibold text-green-800">Sincronizado: la empresa ha recibido todo.</p>}
    </div>
  );

  const quickButton = canQuick && (
    <button type="button" onClick={() => { setToast(""); setScreen({ name: "quick" }); }} className={buttonClass(config.quickOnly ? "primary" : "outline", "lg", "w-full")}>
      <Plus className="size-6" aria-hidden="true" /> Nueva entrega
    </button>
  );

  let content: React.ReactNode;

  if (screen.name === "quick") {
    content = <>{back({ name: "day" })}<QuickDelivery routeId={routeId} actorId={actorId} onDone={() => { setToast("Entrega guardada"); setScreen({ name: "day" }); }} /></>;
  } else if (screen.name === "confirm" && stop) {
    content = (
      <>
        {back({ name: "stop", id: stop.id }, "Volver")}
        <h2 className="text-xl font-extrabold">{shop(stop).name}</h2>
        <ConfirmFlow stop={stop} docIds={screen.docIds} actorId={actorId} onDone={() => { setToast("Guardado en el dispositivo"); setScreen({ name: "stop", id: stop.id }); }} />
      </>
    );
  } else if (screen.name === "incident" && stop) {
    content = <>{back({ name: "stop", id: stop.id }, "Volver")}<IncidentForm stopId={stop.id} actorId={actorId} shopName={shop(stop).name} onDone={() => { setToast("Incidencia registrada"); setScreen({ name: "stop", id: stop.id }); }} /></>;
  } else if (screen.name === "stop" && stop) {
    const s = shop(stop);
    const pending = stop.docs.filter((d) => !stop.resolutions[d.id]);
    const perDoc = byDocument.includes(config.confirmLevel);
    content = (
      <>
        {back({ name: "day" })}
        <div>
          <h2 className="text-2xl leading-tight font-extrabold">{s.name}</h2>
          <p className="text-ink-700">{s.address}</p>
          <p className="text-sm text-ink-500">{s.phone}</p>
          <div className="mt-2"><StatusBadge status={stopStatus(stop, device.today)} /></div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={buttonClass("soft", "md")} onClick={() => setToast(`Llamada simulada a ${s.phone}`)}><Phone className="size-5" aria-hidden="true" /> Llamar</button>
          <button type="button" className={buttonClass("soft", "md")} onClick={() => setToast(`Navegación simulada hasta ${s.address}`)}><Navigation className="size-5" aria-hidden="true" /> Navegar</button>
        </div>
        {s.notes && <p className="rounded-xl bg-brand-50 p-3 text-sm"><b>Observaciones:</b> {s.notes}</p>}
        {stop.docs.map((doc) => {
          const result = stop.resolutions[doc.id];
          return (
            <Panel key={doc.id} title={docTitle(doc, config.confirmLevel)}>
              <p className="text-sm text-ink-500">Pedido {doc.orderRef} · Factura {doc.invoiceRef} · Albarán {doc.noteRef}</p>
              <ul className="my-2 space-y-1 text-sm">
                {doc.lines.map((l) => {
                  const r = result?.lines.find((x) => x.lineId === l.id);
                  return <li key={l.id} className="flex justify-between gap-2"><span>{l.qty} × {l.name}</span>{r && r.rejected > 0 && <Badge tone="red">{r.rejected} rechazada(s)</Badge>}</li>;
                })}
              </ul>
              {result ? (
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold"><Check className="size-4 text-ok" aria-hidden="true" />{outcomes[result.outcome]}{result.reason ? `: ${result.reason}` : ""} · registrada por {name(result.by)}</p>
              ) : perDoc ? (
                <button type="button" className={buttonClass("primary", "md", "w-full")} onClick={() => { setToast(""); setScreen({ name: "confirm", id: stop.id, docIds: [doc.id] }); }}>Confirmar<span className="sr-only"> {docTitle(doc, config.confirmLevel)}</span></button>
              ) : (
                <Badge>Pendiente</Badge>
              )}
            </Panel>
          );
        })}
        {pending.length > 0 && (!perDoc || (config.confirmAll && pending.length > 1)) && (
          <button type="button" className={buttonClass("primary", "lg", "w-full")} onClick={() => { setToast(""); setScreen({ name: "confirm", id: stop.id, docIds: pending.map((d) => d.id) }); }}>
            <Check className="size-6" aria-hidden="true" /> {perDoc ? `Confirmar los ${pending.length} documentos` : "Confirmar entrega"}
          </button>
        )}
        {device.incidents.filter((i) => i.stopId === stop.id).map((i) => (
          <p key={i.id} className="rounded-xl bg-amber-50 p-3 text-sm"><b>{i.title}:</b> {i.detail} <span className="text-ink-500">· {name(i.by)}</span></p>
        ))}
        <button type="button" className={buttonClass("outline", "md", "w-full")} onClick={() => { setToast(""); setScreen({ name: "incident", id: stop.id }); }}>
          <TriangleAlert className="size-5" aria-hidden="true" /> Registrar incidencia
        </button>
      </>
    );
  } else {
    content = (
      <>
        <div>
          <h2 className="text-2xl font-extrabold">Mi jornada</h2>
          <p className="text-sm text-ink-500">{new Date(`${device.today}T12:00:00`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <Panel>
          <p className="font-bold">{name(actorId)} <span className="font-normal text-ink-500">· {actorId === route.driverId ? "conductor/a" : "ayudante"}</span></p>
          {crew && <p className="text-sm">Compañero/a: {name(actorId === route.driverId ? route.helperId : route.driverId)}</p>}
          {config.assignment.includes("vehiculo") && <p className="text-sm">Vehículo: {vehicle.name} ({vehicle.plate})</p>}
          {(config.assignment.includes("ruta") || config.assignment.includes("zona")) && <p className="text-sm">{route.name}</p>}
          {!config.quickOnly && (
            <>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[["Establecimientos", mine.length], ["Facturas", invoices], ["Unidades", units]].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-mist p-2"><dd className="text-xl font-extrabold">{v}</dd><dt className="text-xs">{k}</dt></div>
                ))}
              </dl>
              <p className="mt-3 mb-1 text-sm font-semibold">{mine.length - done} pendientes · {done} completadas</p>
              <ProgressBar label="Progreso de la jornada" value={done} max={mine.length} />
            </>
          )}
          <div className="mt-3">{connection}</div>
        </Panel>

        {config.quickOnly ? (
          <>
            {quickButton}
            <ul className="space-y-2">
              {mine.filter((s) => s.quick).map((s) => <li key={s.id} className="rounded-xl bg-white p-3 shadow-card"><b>{shop(s).name}</b> · {s.docs[0].invoiceRef}</li>)}
            </ul>
          </>
        ) : (
          <>
            <ol className="space-y-2">
              {mine.map((s, i) => (
                <li key={s.id} className="flex gap-2">
                  <button type="button" onClick={() => { setToast(""); setScreen({ name: "stop", id: s.id }); }} className="flex min-h-18 min-w-0 flex-1 items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-card">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-600 font-bold text-white">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block leading-tight font-bold">{shop(s).name}</span>
                      <span className="block text-sm text-ink-500">{s.docs.length} factura(s) · {quantities(s).total} uds.</span>
                      <StatusBadge status={stopStatus(s, device.today)} />
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-brand-600" aria-hidden="true" />
                  </button>
                  {config.freeOrder && (
                    <span className="flex flex-col justify-center gap-1">
                      <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Subir ${shop(s).name}`} className="grid size-11 place-items-center rounded-lg bg-white shadow-card disabled:opacity-30"><ArrowUp className="size-4" aria-hidden="true" /></button>
                      <button type="button" disabled={i === mine.length - 1} onClick={() => move(i, 1)} aria-label={`Bajar ${shop(s).name}`} className="grid size-11 place-items-center rounded-lg bg-white shadow-card disabled:opacity-30"><ArrowDown className="size-4" aria-hidden="true" /></button>
                    </span>
                  )}
                </li>
              ))}
            </ol>
            {!config.freeOrder && <p className="text-sm text-ink-500">El orden de las paradas lo fija la empresa.</p>}
            {config.assignment.includes("sin") && (
              <Panel title="Entregas sin asignar">
                {free.length ? (
                  <ul className="space-y-2">
                    {free.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{shop(s).name}</span>
                        <button type="button" className={buttonClass("soft", "sm")} onClick={() => enqueue({ type: "claim", stopId: s.id, routeId, label: `Coger ${shop(s).name}` })}>Coger</button>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-ink-500">No queda ninguna.</p>}
              </Panel>
            )}
            {quickButton}
          </>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={buttonClass("soft", "md")} onClick={() => setScanning(true)}><ScanLine className="size-5" aria-hidden="true" /> Escanear</button>
          <button type="button" className={buttonClass("soft", "md")} onClick={() => { enqueue({ type: "end_day", routeId, at: nowIso(device.today), label: "Fin de jornada" }); setToast("Jornada finalizada"); }}>Finalizar jornada</button>
        </div>
      </>
    );
  }

  return (
    <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[18rem_minmax(0,27rem)] lg:justify-center">
      <h1 className="sr-only">Aplicación del trabajador</h1>
      <Panel title="Quién usa el móvil">
        <Field label="Jornada">
          <select className={inputClass} value={routeId} onChange={(e) => { setRouteId(e.target.value); setScreen({ name: "day" }); }}>
            {device.routes.map((r) => <option key={r.id} value={r.id}>{r.name} · {name(r.driverId)}</option>)}
          </select>
        </Field>
        {crew && (
          <div className="mt-3">
            <Segmented label="Quién registra" value={actor} onChange={setActor} options={[{ id: "driver", label: "Conductor" }, { id: "helper", label: "Ayudante" }]} />
            <p className="mt-2 text-sm text-ink-500">Comparten la jornada. Lo que registra uno no se puede repetir.</p>
          </div>
        )}
      </Panel>
      <div ref={frame} aria-label="Aplicación del trabajador" role="region" tabIndex={0}
        className="scroll-mt-2 space-y-3 lg:h-[46rem] lg:overflow-y-auto lg:rounded-[2.5rem] lg:border-8 lg:border-ink-900 lg:bg-snow lg:p-4">
        {toast && <p role="status" className="rounded-xl bg-ink-900 p-3 text-sm font-semibold text-white">{toast}</p>}
        {content}
      </div>
      <Sheet open={scanning} onClose={() => setScanning(false)} title="Escanear"><ScanSimulator /></Sheet>
    </div>
  );
}

function IncidentForm({ stopId, actorId, shopName, onDone }: { stopId: string; actorId: string; shopName: string; onDone: () => void }) {
  const { device, enqueue } = useDeliveries();
  const [title, setTitle] = useState("Producto dañado");
  const [detail, setDetail] = useState("");
  const [photo, setPhoto] = useState(false);
  return (
    <Panel title="Nueva incidencia">
      <p className="mb-2 text-sm text-ink-500">{shopName}. No cambia el resultado de la entrega.</p>
      <Field label="Tipo">
        <select className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)}>
          {["Producto dañado", "Falta mercancía", "Problema de acceso", "Retraso", "Avería del vehículo", "Otra"].map((t) => <option key={t}>{t}</option>)}
        </select>
      </Field>
      <div className="mt-2"><Field label="Descripción"><textarea className={`${inputClass} min-h-24`} value={detail} onChange={(e) => setDetail(e.target.value)} /></Field></div>
      <button type="button" className={buttonClass(photo ? "outline" : "soft", "md", "mt-2 w-full")} onClick={() => setPhoto(true)}>
        <Camera className="size-5" aria-hidden="true" /> {photo ? "Foto añadida" : "Añadir foto (simulada)"}
      </button>
      {photo && <div className="mt-2"><PhotoThumb kind="mercancia" /></div>}
      <button type="button" className={buttonClass("primary", "lg", "mt-3 w-full")}
        onClick={() => {
          enqueue({ type: "incident", label: `Incidencia · ${shopName}`, incident: { id: uid("inc"), stopId, title, detail: detail.trim() || "Sin descripción", by: actorId, at: nowIso(device.today), open: true } });
          onDone();
        }}>
        Registrar
      </button>
    </Panel>
  );
}

/** Modalidad rápida: fotografiar, confirmar y enviar. */
function QuickDelivery({ routeId, actorId, onDone }: { routeId: string; actorId: string; onDone: () => void }) {
  const { device, config, enqueue } = useDeliveries();
  const [pages, setPages] = useState(0);
  const [client, setClient] = useState("Tienda Sol");
  const [invoice, setInvoice] = useState("");
  const [checked, setChecked] = useState(false);
  const suggested = `F-${9001 + device.stops.filter((s) => s.quick).length}`;
  const reference = invoice.trim() || suggested;
  const repeated = invoiceExists(device, reference);
  return (
    <Panel title="Nueva entrega">
      <button type="button" className={buttonClass(pages ? "outline" : "primary", "lg", "w-full")} onClick={() => setPages(pages + 1)}>
        <Camera className="size-6" aria-hidden="true" /> {pages ? "Añadir otra página" : "Fotografiar documento"}
      </button>
      {pages > 0 && (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2">{Array.from({ length: pages }, (_, i) => <PhotoThumb key={i} kind="albaran" />)}</div>
          <Field label="Cliente reconocido"><input className={inputClass} value={client} onChange={(e) => setClient(e.target.value)} /></Field>
          <Field label="Número de documento"><input className={inputClass} placeholder={suggested} value={invoice} onChange={(e) => setInvoice(e.target.value)} /></Field>
          <Choice label={`He revisado el número ${reference}`} hint="Lectura simulada con dudas: conviene comprobarla." checked={checked} onChange={setChecked} />
          {repeated && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900">Ya existe una entrega con {reference}. No se duplica.</p>}
          <button type="button" disabled={!checked || !client.trim() || repeated} className={buttonClass("primary", "lg", "w-full disabled:opacity-40")}
            onClick={() => {
              enqueue({ type: "quick", label: `Entrega rápida · ${client}`, ...quickStop(device, { client: client.trim(), invoiceRef: reference, routeId, by: actorId, pages }, nowIso(device.today)) });
              onDone();
            }}>
            <Check className="size-6" aria-hidden="true" /> Confirmar y enviar
          </button>
          <p className="text-sm text-ink-500">Destino: {config.destinations.length ? "el configurado en la empresa" : "panel de Gestio"} (simulado).</p>
        </div>
      )}
    </Panel>
  );
}
