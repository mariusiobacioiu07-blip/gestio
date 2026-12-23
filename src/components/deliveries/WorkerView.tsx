"use client";

import { ArrowDown, ArrowLeft, ArrowUp, Camera, Check, ChevronRight, Navigation, Phone as PhoneIcon, Plus, RefreshCw, ScanLine, TriangleAlert, Wifi, WifiOff, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { PhotoThumb, SignaturePad } from "@/components/demo/Evidence";
import { Badge, Choice, Field, inputClass, Panel, ProgressBar, Segmented, Sheet } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { outcomes, unitName, type ConfirmLevel } from "@/features/deliveries/config";
import { hasRecordBy, openDiscrepancies } from "@/features/deliveries/discrepancies";
import { addDays } from "@/features/deliveries/seed";
import { docGroups, docRef, hasQuickDoc, quantities, refWord, shopOf, stopStatus, uid, nowIso, workerName } from "@/features/deliveries/logic";
import { invoiceExists, mobileStop, sampleImport } from "@/features/deliveries/service";
import { DeviceProvider, useDeliveries, useDevice, type DeviceId } from "@/features/deliveries/store";
import type { Doc, Group, Stop } from "@/features/deliveries/types";
import { ConfirmFlow } from "./ConfirmFlow";
import { ScanSimulator, scanTypes } from "./ScanSimulator";
import { StatusBadge } from "./StatusBadge";

const byDocument: ConfirmLevel[] = ["pedido", "factura", "albaran"];
const crewUnits = ["pareja", "vehiculo", "ruta", "zona"];

/** La jornada y los móviles que la comparten. */
export function WorkerView() {
  const { server, config } = useDeliveries();
  const unit = config.assignBy;
  const groups = server.groups[unit];
  const [groupId, setGroupId] = useState("");
  const [picked, setPicked] = useState<Partial<Record<DeviceId, string>>>({});
  const [shown, setShown] = useState<DeviceId>("a");
  const group = groups.find((g) => g.id === groupId) ?? groups[0];
  const owner = (device: DeviceId, fallback?: string) => (picked[device] && group.members.includes(picked[device]!) ? picked[device]! : fallback);
  const first = owner("a", group.members[0])!;
  const second = owner("b", group.members.find((m) => m !== first));
  const phones: { id: DeviceId; member: string; title: string }[] = [
    { id: "a", member: first, title: crewUnits.includes(unit) && group.members.length > 1 ? "Móvil del conductor" : "Móvil 1" },
    ...(second && second !== first ? [{ id: "b" as const, member: second, title: crewUnits.includes(unit) ? "Móvil del ayudante" : "Móvil 2" }] : []),
  ];
  const active = phones.some((p) => p.id === shown) ? shown : "a";

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <h1 className="sr-only">Aplicación del trabajador</h1>
      <Panel>
        <Field label={`Jornada (reparto por ${unitName[unit].toLowerCase()})`}>
          <select className={inputClass} value={group.id} onChange={(e) => { setGroupId(e.target.value); setPicked({}); }}>
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}{unit === "trabajador" ? "" : ` · ${g.members.map((m) => workerName(server, m).split(" ")[0]).join(", ")}`}</option>)}
          </select>
        </Field>
        <p className="mt-2 text-sm text-ink-500">
          {phones.length > 1 ? "Dos móviles independientes comparten la jornada. Para probarlo: deja uno sin cobertura, registra la misma entrega en los dos y recupera la conexión. Si coinciden, se suman las pruebas; si no, decide administración." : "Con este reparto, esta jornada es de una sola persona y usa un móvil."}
        </p>
        {phones.length > 1 && (
          <div className="mt-2 lg:hidden">
            <Segmented label="Móvil en pantalla" value={active} onChange={setShown} options={phones.map((p) => ({ id: p.id, label: p.title }))} />
          </div>
        )}
      </Panel>
      <div className={`grid grid-cols-[minmax(0,1fr)] items-start justify-center gap-6 ${phones.length > 1 ? "lg:grid-cols-[repeat(2,minmax(0,26rem))]" : "lg:grid-cols-[minmax(0,27rem)]"}`}>
        {phones.map((phone) => (
          <div key={phone.id} className={`${active === phone.id ? "" : "hidden lg:block"} min-w-0`}>
            <p className="mb-1 text-center text-sm font-bold text-ink-700">{phone.title}</p>
            {group.members.length > 2 && (
              <div className="mb-2">
                <select className={inputClass} aria-label={`Quién usa el ${phone.title.toLowerCase()}`} value={phone.member} onChange={(e) => setPicked({ ...picked, a: first, b: second, [phone.id]: e.target.value })}>
                  {group.members.filter((m) => m === phone.member || !phones.some((p) => p.member === m)).map((m) => <option key={m} value={m}>{workerName(server, m)}</option>)}
                </select>
              </div>
            )}
            <DeviceProvider value={phone.id}>
              <Phone key={`${unit}-${group.id}`} title={phone.title} group={group} member={phone.member} />
            </DeviceProvider>
          </div>
        ))}
      </div>
    </div>
  );
}

type Screen = { name: "day" } | { name: "stop"; id: string } | { name: "confirm"; id: string; docIds: string[] } | { name: "new" } | { name: "incident"; id: string };

function Phone({ title, group, member }: { title: string; group: Group; member: string }) {
  const { view: data, config, outbox, online, failNext, synced, notice, setOnline, setFailNext, retry, enqueue, id: device } = useDevice();
  const { dispatch } = useDeliveries();
  const unit = config.assignBy;
  const [screen, setScreen] = useState<Screen>({ name: "day" });
  const [toast, setToast] = useState("");
  const [scanning, setScanning] = useState(false);
  const [day, setDay] = useState(data.today);
  const frame = useRef<HTMLDivElement>(null);
  const shown = useRef(screen);

  useEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    frame.current?.scrollTo({ top: 0 });
    if (frame.current && frame.current.getBoundingClientRect().top < 0) frame.current.scrollIntoView({ block: "start" });
  }, [screen]);

  const go = (next: Screen) => { setToast(""); setScreen(next); };
  const onDay = (s: Stop) => !config.planByDate || s.date === day;
  const mine = data.stops.filter((s) => s.assigned[unit] === group.id && onDay(s)).sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
  const free = data.stops.filter((s) => !s.assigned[unit] && onDay(s) && s.docs.some((d) => !s.resolutions[d.id]));
  const resolved = (s: Stop) => s.docs.every((d) => s.resolutions[d.id]);
  const done = mine.filter(resolved).length;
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
    <button type="button" onClick={() => go(to)} className="flex min-h-11 items-center gap-2 font-semibold text-brand-600">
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
      {!outbox.length && synced > 0 && !notice && <p role="status" className="text-sm font-semibold text-green-800">Sincronizado: la empresa ha recibido todo.</p>}
    </div>
  );

  const newButton = creators && (
    <button type="button" onClick={() => go({ name: "new" })} className={buttonClass(config.quickOnly ? "primary" : "outline", "lg", "w-full")}>
      <Plus className="size-6" aria-hidden="true" /> Nueva entrega
    </button>
  );

  let content: React.ReactNode;

  if (screen.name === "new") {
    content = <>{back({ name: "day" })}<NewFromPhone group={group} member={member} onDone={() => { setScreen({ name: "day" }); setToast("Entrega guardada"); }} /></>;
  } else if (screen.name === "confirm" && stop) {
    content = (
      <>
        {back({ name: "stop", id: stop.id }, "Volver")}
        <h2 className="text-xl font-extrabold">{shopOf(data, stop).name}</h2>
        <ConfirmFlow stop={stop} docIds={screen.docIds} actorId={member} onDone={(saved) => { setScreen({ name: "stop", id: stop.id }); setToast(saved ? "Guardado en el dispositivo" : ""); }} />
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
    const docList = (docs: Doc[]) => docs.map((doc) => {
      const result = stop.resolutions[doc.id];
      return (
        <div key={doc.id} className="border-t border-line py-2 first:border-0">
          <p className="text-sm font-semibold">Factura {doc.invoiceRef} · Pedido {doc.orderRef} · Albarán {doc.noteRef}</p>
          {config.confirmLevel === "general" ? (
            <p className="text-sm text-ink-500">{doc.lines.reduce((n, l) => n + l.qty, 0)} unidades</p>
          ) : (
            <ul className="my-1 space-y-1 text-sm">
              {doc.lines.map((l) => {
                const r = result?.lines.find((x) => x.lineId === l.id);
                return <li key={l.id} className="flex justify-between gap-2"><span>{l.qty} × {l.name}</span>{r && r.rejected > 0 && <Badge tone="red">{r.rejected} rechazada(s)</Badge>}</li>;
              })}
            </ul>
          )}
          {result && (
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold"><Check className="size-4 text-ok" aria-hidden="true" />{outcomes[result.outcome]}{result.reason ? `: ${result.reason}` : ""} · registrada por {workerName(data, result.by)}</p>
          )}
          {result?.extras && <p className="text-sm text-ink-500">También por {result.extras.map((x) => workerName(data, x.by)).join(", ")}</p>}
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
        {blocks.map((block) => {
          const open = block.some((d) => !stop.resolutions[d.id]);
          const name = perDoc ? `${refWord(config.confirmLevel)} ${docRef(block[0], config.confirmLevel)}` : `Documentos (${block.length})`;
          return (
            <Panel key={block[0].id} title={name}>
              {perDoc && block.length > 1 && <p className="text-sm text-ink-500">Agrupa {block.length} facturas: se confirman juntas.</p>}
              {docList(block)}
              {perDoc && open && (
                <button type="button" className={buttonClass("primary", "md", "mt-2 w-full")} onClick={() => confirm(block)}>Confirmar<span className="sr-only"> {name}</span></button>
              )}
              {joinable(block).length > 0 && (
                <button type="button" className={buttonClass("soft", "md", "mt-2 w-full")} onClick={() => go({ name: "confirm", id: stop.id, docIds: joinable(block).map((d) => d.id) })}>Añadir mi registro<span className="sr-only"> de {name}</span></button>
              )}
            </Panel>
          );
        })}
        {pending.length > 0 && (!perDoc || (config.confirmAll && openBlocks.length > 1)) && (
          <button type="button" className={buttonClass("primary", "lg", "w-full")} onClick={() => confirm(pending)}>
            <Check className="size-6" aria-hidden="true" /> {perDoc ? "Confirmar todo lo pendiente" : "Confirmar entrega"}
          </button>
        )}
        {data.incidents.filter((i) => i.stopId === stop.id).map((i) => (
          <p key={i.id} className="rounded-xl bg-amber-50 p-3 text-sm"><b>{i.title}:</b> {i.detail} <span className="text-ink-500">· {workerName(data, i.by)}</span></p>
        ))}
        <button type="button" className={buttonClass("outline", "md", "w-full")} onClick={() => go({ name: "incident", id: stop.id })}>
          <TriangleAlert className="size-5" aria-hidden="true" /> Registrar incidencia
        </button>
      </>
    );
  } else {
    const route = unit === "ruta" || unit === "vehiculo";
    const vehicle = data.vehicles.find((v) => v.id === group.vehicleId);
    content = (
      <>
        <div>
          <h2 className="text-2xl font-extrabold">Mi jornada</h2>
          <p className="text-sm text-ink-500">{new Date(`${config.planByDate ? day : data.today}T12:00:00`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}{config.planByDate ? "" : " · todo lo asignado"}</p>
        </div>
        {config.planByDate && !config.quickOnly && (
          <Segmented label="Día" value={day} onChange={setDay} options={[{ id: data.today, label: "Hoy" }, { id: addDays(data.today, 1), label: "Mañana" }]} />
        )}
        <Panel>
          <p className="font-bold">{workerName(data, member)}</p>
          {!config.quickOnly && (
            <>
              {group.members.length > 1 && <p className="text-sm">{unit === "equipo" ? `${group.name}: ` : "Con "}{group.members.filter((m) => m !== member).map((m) => workerName(data, m)).join(", ")}</p>}
              {unit === "trabajador" && <p className="text-sm">Solo tus entregas</p>}
              {(unit === "ruta" || unit === "zona") && <p className="text-sm">{group.name}</p>}
              {route && vehicle && <p className="text-sm">Vehículo: {vehicle.name} ({vehicle.plate})</p>}
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                {[["Establecimientos", mine.length], ["Facturas", mine.reduce((n, s) => n + s.docs.length, 0)], ["Unidades", mine.reduce((n, s) => n + quantities(s).total, 0)]].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-mist p-2"><dd className="text-xl font-extrabold">{v}</dd><dt className="text-xs">{k}</dt></div>
                ))}
              </dl>
              <p className="mt-3 mb-1 text-sm font-semibold">{mine.length - done} pendientes · {done} completadas</p>
              <ProgressBar label="Progreso de la jornada" value={done} max={mine.length} />
              {unit === "vehiculo" && (
                <details className="mt-3 rounded-xl bg-mist p-3 text-sm">
                  <summary className="cursor-pointer font-bold">Carga pendiente del vehículo: {[...load.values()].reduce((a, b) => a + b, 0)} unidades</summary>
                  <ul className="mt-2 space-y-1">{[...load].map(([name, qty]) => <li key={name}>{qty} × {name}</li>)}</ul>
                </details>
              )}
            </>
          )}
          <div className="mt-3">{connection}</div>
        </Panel>

        {config.quickOnly ? (
          <>
            {newButton}
            <ul className="space-y-2" aria-label="Entregas enviadas">
              {data.stops.filter((s) => hasQuickDoc(s) && s.assigned[unit] === group.id).map((s) => <li key={s.id} className="rounded-xl bg-white p-3 shadow-card"><b>{shopOf(data, s).name}</b> · {s.docs.filter((d) => s.resolutions[d.id]?.evidence.photos.includes("documento")).map((d) => d.invoiceRef).join(", ")}</li>)}
            </ul>
          </>
        ) : (
          <>
            {!mine.length && <p className="rounded-xl bg-white p-3 text-sm shadow-card">No hay entregas asignadas para esta jornada.</p>}
            <ol className="space-y-2">
              {mine.map((s, i) => (
                <li key={s.id} className="flex gap-2">
                  <button type="button" onClick={() => go({ name: "stop", id: s.id })} className="flex min-h-18 min-w-0 flex-1 items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-card">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-600 font-bold text-white">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block leading-tight font-bold">{shopOf(data, s).name}</span>
                      <span className="block text-sm text-ink-500">
                        {s.docs.length} factura(s) · {quantities(s).total} uds.{unit === "zona" ? ` · ${shopOf(data, s).address.split(",")[0]}` : ""}{!config.planByDate && s.date !== data.today ? ` · ${s.date.split("-").reverse().join("/")}` : ""}
                      </span>
                      <StatusBadge status={stopStatus(s, data.today, unit)} />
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
            {config.allowUnassigned && (
              <Panel title="Entregas sin asignar">
                {free.length ? (
                  <ul className="space-y-2">
                    {free.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{shopOf(data, s).name}</span>
                        <button type="button" className={buttonClass("soft", "sm")} onClick={() => enqueue({ type: "claim", stopId: s.id, unit, groupId: group.id, by: member, label: `Coger ${shopOf(data, s).name}` })}>Coger</button>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-sm text-ink-500">No queda ninguna.</p>}
              </Panel>
            )}
            {newButton}
          </>
        )}
        <div className="grid grid-cols-2 gap-2">
          {types.length > 0 && <button type="button" className={buttonClass("soft", "md")} onClick={() => setScanning(true)}><ScanLine className="size-5" aria-hidden="true" /> Escanear</button>}
          <button type="button" className={buttonClass("soft", "md")} onClick={() => { enqueue({ type: "end_day", unit, groupId: group.id, by: member, label: "Fin de jornada" }); setToast("Jornada finalizada"); }}>Finalizar jornada</button>
        </div>
      </>
    );
  }

  return (
    <>
      <div ref={frame} aria-label={title} role="region" tabIndex={0} data-device={device}
        className="scroll-mt-2 space-y-3 lg:h-[46rem] lg:overflow-y-auto lg:rounded-[2.5rem] lg:border-8 lg:border-ink-900 lg:bg-snow lg:p-4">
        {notice && (
          <div role="alert" className="flex items-start gap-2 rounded-xl bg-amber-100 p-3 text-sm font-semibold text-amber-900">
            <span className="flex-1">{notice}</span>
            <button type="button" aria-label="Cerrar aviso" onClick={() => dispatch({ type: "device", device, change: { notice: undefined } })} className="grid size-8 shrink-0 place-items-center"><X className="size-4" aria-hidden="true" /></button>
          </div>
        )}
        {toast && <p role="status" className="rounded-xl bg-ink-900 p-3 text-sm font-semibold text-white">{toast}</p>}
        {content}
      </div>
      <Sheet open={scanning} onClose={() => setScanning(false)} title="Escanear"><ScanSimulator types={types} /></Sheet>
    </>
  );
}

function IncidentForm({ stopId, member, shopName, onDone }: { stopId: string; member: string; shopName: string; onDone: () => void }) {
  const { view, enqueue } = useDevice();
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
          enqueue({ type: "incident", label: `Incidencia · ${shopName}`, incident: { id: uid("inc"), stopId, title, detail: detail.trim() || "Sin descripción", by: member, at: nowIso(view.today), open: true, photo } });
          onDone();
        }}>
        Registrar
      </button>
    </Panel>
  );
}

type Method = "foto" | "movil" | "qr" | "barras";

/** Altas desde el móvil: solo aparecen los métodos que la empresa haya activado. */
function NewFromPhone({ group, member, onDone }: { group: Group; member: string; onDone: () => void }) {
  const { config } = useDevice();
  const methods: { id: Method; label: string }[] = [
    ...(config.quickOnly || config.intro.includes("foto") ? [{ id: "foto" as const, label: "Foto" }] : []),
    ...(!config.quickOnly && config.intro.includes("movil") ? [{ id: "movil" as const, label: "A mano" }] : []),
    ...(!config.quickOnly && config.intro.includes("qr") ? [{ id: "qr" as const, label: "QR" }] : []),
    ...(!config.quickOnly && config.intro.includes("barras") ? [{ id: "barras" as const, label: "Código de barras" }] : []),
  ];
  const [method, setMethod] = useState(methods[0]?.id);
  const props = { group, member, onDone };
  return (
    <Panel title="Nueva entrega">
      {methods.length > 1 && <div className="mb-3"><Segmented label="Cómo crear la entrega" value={method!} onChange={setMethod} options={methods} /></div>}
      {method === "foto" && <PhotoDelivery {...props} />}
      {method === "movil" && <ManualDelivery {...props} />}
      {(method === "qr" || method === "barras") && <CodeDelivery key={method} method={method} {...props} />}
    </Panel>
  );
}

type CreateProps = { group: Group; member: string; onDone: () => void };

/** Modalidad rápida: fotografiar, confirmar y enviar. */
function PhotoDelivery({ group, member, onDone }: CreateProps) {
  const { view, config, enqueue } = useDevice();
  const [pages, setPages] = useState(0);
  const [client, setClient] = useState("Tienda Sol");
  const [invoice, setInvoice] = useState("");
  const [checked, setChecked] = useState(false);
  const [signature, setSignature] = useState<string>();
  const suggested = `F-${9001 + view.stops.filter((s) => s.quick).length}`;
  const reference = invoice.trim() || suggested;
  const existing = view.stops.find((s) => s.docs.some((d) => d.invoiceRef.toLowerCase() === reference.toLowerCase()));
  const existingDoc = existing?.docs.find((d) => d.invoiceRef.toLowerCase() === reference.toLowerCase());
  // Si la registró otra persona, se admite como segundo registro; la misma persona no la repite.
  const repeated = Boolean(existing && existingDoc && hasRecordBy(existing, existingDoc.id, member));
  // Una regla que impide confirmar sin firma también vale para el envío rápido.
  const signed = config.rules.some((r) => r.active && r.action === "impedir" && r.condition === "siempre");
  return (
    <>
      <button type="button" className={buttonClass(pages ? "outline" : "primary", "lg", "w-full")} onClick={() => setPages(pages + 1)}>
        <Camera className="size-6" aria-hidden="true" /> {pages ? "Añadir otra página" : "Fotografiar documento"}
      </button>
      {pages > 0 && (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2">{Array.from({ length: pages }, (_, i) => <PhotoThumb key={i} kind="documento" />)}</div>
          <Field label="Cliente reconocido"><input className={inputClass} value={client} onChange={(e) => setClient(e.target.value)} /></Field>
          <Field label="Número de documento"><input className={inputClass} placeholder={suggested} value={invoice} onChange={(e) => setInvoice(e.target.value)} /></Field>
          <Choice label={`He revisado el número ${reference}`} hint="Lectura simulada con dudas: conviene comprobarla." checked={checked} onChange={setChecked} />
          {signed && <><p className="font-bold">Firma <Badge tone="amber">Obligatoria por regla</Badge></p><SignaturePad value={signature} onChange={setSignature} /></>}
          {repeated && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900">Ya has registrado {reference}. No se duplica.</p>}
          {existing && !repeated && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">{reference} ya existe: tu registro se unirá a esa factura, sin crear otra entrega.</p>}
          <button type="button" disabled={!checked || !client.trim() || repeated || (signed && !signature)} className={buttonClass("primary", "lg", "w-full disabled:opacity-40")}
            onClick={() => {
              enqueue({ type: "add", label: `Entrega rápida · ${client}`, ...mobileStop(view, config, { client: client.trim(), invoiceRef: reference, groupId: group.id, by: member, pages, signature }, nowIso(view.today)) });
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

function ManualDelivery({ group, member, onDone }: CreateProps) {
  const { view, config, enqueue } = useDevice();
  const [form, setForm] = useState({ client: "", invoice: "", product: "", qty: 1 });
  const repeated = Boolean(form.invoice.trim()) && invoiceExists(view, form.invoice);
  return (
    <form className="space-y-2" onSubmit={(e) => {
      e.preventDefault();
      if (repeated) return;
      enqueue({ type: "add", label: `Alta · ${form.client}`, ...mobileStop(view, config, { client: form.client.trim(), invoiceRef: form.invoice.trim(), groupId: group.id, by: member, lines: [{ name: form.product.trim(), qty: form.qty, price: 0 }] }, nowIso(view.today)) });
      onDone();
    }}>
      <Field label="Cliente"><input required className={inputClass} value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })} /></Field>
      <Field label="Número de factura"><input required className={inputClass} value={form.invoice} onChange={(e) => setForm({ ...form, invoice: e.target.value })} /></Field>
      <Field label="Producto"><input required className={inputClass} value={form.product} onChange={(e) => setForm({ ...form, product: e.target.value })} /></Field>
      <Field label="Cantidad"><input required type="number" min="1" className={inputClass} value={form.qty} onChange={(e) => setForm({ ...form, qty: Math.max(1, Math.floor(Number(e.target.value))) })} /></Field>
      {repeated && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900">Esa factura ya existe.</p>}
      <button type="submit" disabled={repeated} className={buttonClass("primary", "lg", "w-full disabled:opacity-40")}>Crear entrega</button>
    </form>
  );
}

function CodeDelivery({ method, group, member, onDone }: CreateProps & { method: "qr" | "barras" }) {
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
            enqueue({ type: "add", label: `Alta · ${row.client}`, ...mobileStop(view, config, { client: row.client, invoiceRef: row.invoiceRef, groupId: group.id, by: member, lines: row.lines }, nowIso(view.today)) });
            onDone();
          }}>Crear entrega</button>
        </>
      )}
    </div>
  );
}
