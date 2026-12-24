"use client";

/** Mercancía que no se ha entregado o que han rechazado: moverla, recibirla y volver a entregarla. */
import { ArrowLeftRight, PackageCheck, Truck, Warehouse } from "lucide-react";
import { useState } from "react";
import { usePager } from "@/components/demo/Pager";
import { Badge, Field, inputClass, NumberStepper, Panel } from "@/components/demo/ui";
import { InfoTip } from "@/components/help/InfoTip";
import { buttonClass } from "@/components/ui/Button";
import { count } from "@/features/common/text";
import { memberJornadas, shownGroups, uses, vehicleName } from "@/features/deliveries/assign";
import { rejectReasons, unitName } from "@/features/deliveries/config";
import { closeHeld, comingHeld, comingReturns, heldShop, heldText, moveGoods, placeText, planOf, receiveGoods, redeliver, redeliveryProblem, unitsOf, vehicleOfReturn, type GoodsMove, type Missing } from "@/features/deliveries/custody";
import { isDisputed } from "@/features/deliveries/discrepancies";
import { nowIso, time } from "@/features/deliveries/logic";
import { addDays } from "@/features/deliveries/seed";
import { useDeliveries, useDevice } from "@/features/deliveries/store";
import type { Data, Held, ReturnItem } from "@/features/deliveries/types";

const units = (n: number) => count(n, "unidad", "unidades");
export const heldTone = (item: Held) => (item.status === "entregada" ? "green" : item.status === "cerrada" ? "neutral" : item.plan === "reparto" ? "blue" : "amber");

/** Qué hacer con lo que está a bordo. Vale para una factura o para muchas a la vez. */
export function MoveGoods({ vehicles, current, label, onMove }: { vehicles: Data["vehicles"]; current?: string; /** De qué se trata, para quien no ve la pantalla. */ label: string; onMove: (move: Pick<GoodsMove, "to" | "vehicleId">) => void }) {
  const [open, setOpen] = useState(false);
  const others = vehicles.filter((v) => v.id !== current);
  return (
    <div className="space-y-2" data-tour="mover-mercancia">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass("soft", "sm")} onClick={() => onMove({ to: "almacen" })}><Warehouse className="size-4" aria-hidden="true" /> Vuelve al almacén<span className="sr-only">: {label}</span></button>
        <button type="button" className={buttonClass("soft", "sm")} onClick={() => onMove({ to: "vehiculo" })}><Truck className="size-4" aria-hidden="true" /> Se queda en el vehículo<span className="sr-only">: {label}</span></button>
        {others.length > 0 && <button type="button" aria-expanded={open} className={buttonClass("soft", "sm")} onClick={() => setOpen(!open)}><ArrowLeftRight className="size-4" aria-hidden="true" /> Pasar a otro vehículo<span className="sr-only">: {label}</span></button>}
      </div>
      {open && (
        <select className={inputClass} aria-label={`Vehículo que se lleva: ${label}`} value="" onChange={(e) => { onMove({ to: "vehiculo", vehicleId: e.target.value }); setOpen(false); }}>
          <option value="" disabled>¿Qué vehículo se la lleva?</option>
          {others.map((v) => <option key={v.id} value={v.id}>{v.name} ({v.plate})</option>)}
        </select>
      )}
    </div>
  );
}

/** Otra fecha y, si hace falta, otra ruta para lo que no se entregó. */
export function Redeliver({ ids, by, onDone }: { ids: string[]; by: string; onDone?: () => void }) {
  const { server, config, office } = useDeliveries();
  const [date, setDate] = useState(addDays(server.today, 1));
  const [groupId, setGroupId] = useState("");
  const problem = redeliveryProblem(server, { ids, date });
  return (
    <div className="space-y-2" data-tour="volver-a-entregar">
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Nueva fecha"><input type="date" className={inputClass} min={server.today} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label={unitName[config.assignBy]}>
          <select className={inputClass} value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            <option value="">Quien la llevaba</option>
            {shownGroups(server, config, () => false).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </Field>
      </div>
      {problem && <p role="status" className="text-sm font-semibold text-amber-900">{problem}</p>}
      <button type="button" disabled={Boolean(problem)} className={buttonClass("primary", "sm", "disabled:opacity-50")} onClick={() => { office((d) => redeliver(d, config, { ids, date, groupId: groupId || undefined, by }, nowIso(d.today))); onDone?.(); }}>
        Programar otra entrega
      </button>
    </div>
  );
}

/** Ficha de lo no entregado: dónde está, quién responde y qué se puede hacer. */
export function HeldCard({ item, by }: { item: Held; by: string }) {
  const { server, config, office } = useDeliveries();
  const [reason, setReason] = useState("");
  const stop = server.stops.find((s) => s.id === item.stopId);
  const blocked = stop && isDisputed(stop, item.docId);
  const open = item.status === "abierta";
  return (
    <div className="space-y-2 rounded-xl border border-line p-3 text-sm">
      <p className="flex flex-wrap items-center gap-2"><b>{item.invoiceRef}</b><Badge tone={heldTone(item)}>{item.status === "entregada" ? "Entregada después" : item.status === "cerrada" ? "Cerrada" : placeText(server, item)}</Badge></p>
      <p>{heldText(item)}</p>
      <p className="text-ink-700">{item.reason}.{open && <> Responde <b>{item.keeper}</b>: {planOf(item)}.</>}</p>
      {item.missing && <p className="font-semibold text-red-800">Faltaron al descargar: {item.missing.map((l) => `${l.qty} × ${l.product}`).join(", ")}</p>}
      {blocked && <p className="font-semibold text-red-800">Hay registros distintos: decide antes cuál vale.</p>}
      {open && !blocked && (
        <>
          {item.plan !== "reparto" && <Redeliver ids={[item.id]} by={by} />}
          {item.place === "vehiculo" && <MoveGoods vehicles={server.vehicles} current={item.vehicleId} label={item.invoiceRef} onMove={(move) => office((d) => moveGoods(d, config, { ids: [item.id], by, ...move }, nowIso(d.today)))} />}
          {item.place === "almacen" && item.plan !== "reparto" && (
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand-600">No se va a volver a entregar</summary>
              <div className="space-y-2">
                <Field label="Motivo"><input className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
                <button type="button" disabled={!reason.trim()} className={buttonClass("soft", "sm", "disabled:opacity-50")} onClick={() => office((d) => closeHeld(d, { id: item.id, by, reason }, nowIso(d.today)))}>Se queda en el almacén</button>
              </div>
            </details>
          )}
        </>
      )}
      <details><summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand-600">Recorrido de la mercancía</summary>
        <ol className="space-y-1">{item.history.map((h, i) => <li key={i}><span className="text-ink-500">{h.at.slice(8, 10)}/{h.at.slice(5, 7)} {time(h.at)}</span> · {h.text}</li>)}</ol>
      </details>
    </div>
  );
}

type Row = { id: string; vehicleId?: string; title: string; detail: string; units: number; lines: { key: string; product: string; qty: number }[]; stays: boolean };
/** Todo lo que vuelve en los vehículos, junto y sin repetir. */
function comingRows(data: Data): Row[] {
  const shop = (stopId: string) => data.establishments.find((e) => e.id === data.stops.find((s) => s.id === stopId)!.establishmentId)!.name;
  const disputed = (x: { stopId: string; docId: string }) => isDisputed(data.stops.find((s) => s.id === x.stopId)!, x.docId);
  const held = comingHeld(data).filter((h) => !disputed(h)).map((h): Row => ({ id: h.id, vehicleId: h.vehicleId, title: `${h.invoiceRef}: ${heldText(h)}`, detail: `${heldShop(data, h).name} · No entregado: ${h.reason.toLowerCase()}${h.plan === "reparto" ? " · sale otra vez a reparto" : ""}`, units: unitsOf(h), lines: h.lines.map((l) => ({ key: l.lineId, product: l.product, qty: l.qty })), stays: h.plan !== "almacen" }));
  const back = comingReturns(data).filter((r) => !disputed(r)).map((r: ReturnItem): Row => ({ id: r.id, vehicleId: vehicleOfReturn(data, r), title: `${r.qty} × ${r.product}`, detail: `${shop(r.stopId)} · Rechazado: ${rejectReasons[r.reason].toLowerCase()}${r.note ? ` · ${r.note}` : ""}${r.photo ? " · con foto" : ""}`, units: r.qty, lines: [{ key: r.lineId, product: r.product, qty: r.qty }], stays: Boolean(r.stays) }));
  return [...back, ...held];
}

/** Recepción del almacén, vehículo a vehículo. */
export function ReceiveGoods({ by }: { by: string }) {
  const { server, config, office } = useDeliveries();
  const rows = comingRows(server);
  const [text, setText] = useState("");
  const words = text.trim().toLowerCase();
  const all = [...new Set(rows.map((r) => r.vehicleId))];
  // Al buscar sale el vehículo entero: «Ha llegado todo» nunca se queda a medias sin decirlo.
  const vehicles = words ? all.filter((id) => `${vehicleName(server, id) ?? "sin vehículo"} ${rows.filter((r) => r.vehicleId === id).map((r) => `${r.title} ${r.detail}`).join(" ")}`.toLowerCase().includes(words)) : all;
  const { shown, pager } = usePager(vehicles, 6);
  const receive = (ids: string[], missing?: Missing) => office((d) => receiveGoods(d, { ids, by, missing }, nowIso(d.today)));
  return (
    <Panel title="Vuelve en los vehículos" action={<InfoTip id="entregas.vuelta" />}>
      <div data-tour="devoluciones" className="space-y-4">
        {all.length > 6 && <input type="search" className={inputClass} aria-label="Buscar vehículo o mercancía" placeholder="Vehículo, cliente o factura" value={text} onChange={(e) => setText(e.target.value)} />}
        {shown.map((id) => {
          const own = rows.filter((r) => r.vehicleId === id);
          const due = own.filter((r) => !r.stays);
          const name = vehicleName(server, id) ?? "Sin vehículo asignado";
          return (
            <section key={id ?? "sin"} aria-label={name} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold">{name} <span className="text-sm font-normal text-ink-500">· {units(own.reduce((n, r) => n + r.units, 0))}</span></h3>
                {config.allArrived && due.length > 1 && (
                  <button type="button" data-tour="todo-llegado" className={buttonClass("primary", "sm")} onClick={() => receive(due.map((r) => r.id))}>
                    <PackageCheck className="size-4" aria-hidden="true" /> Ha llegado todo ({units(due.reduce((n, r) => n + r.units, 0))})<span className="sr-only"> de {name}</span>
                  </button>
                )}
              </div>
              <ul className="space-y-2">
                {own.map((row) => <ComingItem key={row.id} row={row} onReceive={(missing) => receive([row.id], missing && { [row.id]: missing })} onMove={(move) => office((d) => moveGoods(d, config, { ids: [row.id], by, ...move }, nowIso(d.today)))} vehicles={server.vehicles} />)}
              </ul>
            </section>
          );
        })}
        {pager}
        {!vehicles.length && <p className="text-sm text-ink-500">{rows.length ? "Nada coincide." : "No vuelve nada."}</p>}
      </div>
    </Panel>
  );
}

function ComingItem({ row, onReceive, onMove, vehicles }: { row: Row; vehicles: Data["vehicles"]; onReceive: (missing?: Record<string, number>) => void; onMove: (move: Pick<GoodsMove, "to" | "vehicleId">) => void }) {
  const [missing, setMissing] = useState<Record<string, number>>({});
  const gone = Object.values(missing).reduce((a, b) => a + b, 0);
  return (
    <li className="space-y-1 rounded-xl border border-line p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-0"><b>{row.title}</b><br />{row.detail}{row.stays && <> <Badge tone="blue">Se queda a bordo</Badge></>}</span>
        <button type="button" className={buttonClass("soft", "sm")} onClick={() => onReceive()}><PackageCheck className="size-4" aria-hidden="true" /> Registrar recepción<span className="sr-only"> de {row.title}</span></button>
      </div>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand-600">Falta algo o no se descarga<span className="sr-only">: {row.title}</span></summary>
        <div className="space-y-3">
          {row.lines.map((l) => <div key={l.key} className="flex flex-wrap items-center justify-between gap-2"><span>No ha aparecido: {l.product}</span><NumberStepper label={`Faltan de ${l.product}`} value={missing[l.key] ?? 0} max={l.qty} onChange={(qty) => setMissing({ ...missing, [l.key]: qty })} /></div>)}
          <button type="button" disabled={!gone} className={buttonClass("primary", "sm", "max-w-full max-sm:whitespace-normal disabled:opacity-50")} onClick={() => onReceive(missing)}>Recibir lo demás y avisar de lo que falta</button>
          <MoveGoods vehicles={vehicles} current={row.vehicleId} label={row.title} onMove={onMove} />
        </div>
      </details>
    </li>
  );
}

/** Lo que lleva de vuelta quien reparte. */
export function WorkerGoods({ member }: { member: string }) {
  const { view: data, config, enqueue } = useDevice();
  if (!uses(config, "vehiculo") && !data.held.length) return null;
  const mine = new Set([...memberJornadas(data, config, member).map((g) => g.vehicleId), data.workers.find((w) => w.id === member)?.vehicleId].filter(Boolean));
  const rows = comingRows(data).filter((r) => r.vehicleId && mine.has(r.vehicleId));
  if (!rows.length) return null;
  return (
    <Panel title="Mercancía que llevas de vuelta">
      <div className="space-y-2" data-tour="mercancia-vuelta">
        <ul className="space-y-1 text-sm">{rows.map((r) => <li key={r.id}><b>{r.title}</b> · {r.stays ? "sigue en el vehículo" : "vuelve al almacén"}</li>)}</ul>
        <p className="text-sm text-ink-700">Si no cambias nada, se hace lo que ves. El almacén confirma lo que llega: tú no tienes que apuntarlo.</p>
        <MoveGoods vehicles={data.vehicles} current={rows.length ? rows[0].vehicleId : undefined} label="todo lo que llevas de vuelta"
          onMove={(move) => enqueue({ type: "goods", ids: rows.map((r) => r.id), by: member, label: "Mercancía de vuelta", ...move })} />
      </div>
    </Panel>
  );
}
