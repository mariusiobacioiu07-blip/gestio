"use client";

import { count } from "@/features/common/text";
import { FileText, PackageCheck, ScanLine, Smartphone } from "lucide-react";
import { useState } from "react";
import { usePager } from "@/components/demo/Pager";
import { Badge, Field, inputClass, NumberStepper, Panel } from "@/components/demo/ui";
import { InfoTip } from "@/components/help/InfoTip";
import { Merchandise } from "@/components/goods/Merchandise";
import { orderPackage } from "@/features/goods/documents";
import { buttonClass } from "@/components/ui/Button";
import { useRemembered } from "@/features/common/drafts";
import { amount, nowIso, openDifferences, orderById, quantities, shopById } from "@/features/pickups/logic";
import { usePickups } from "@/features/pickups/store";
import type { Order } from "@/features/pickups/types";
import { vehicleName } from "@/features/deliveries/assign";
import { arrivals, confirmWeight, findOrder, receive, receiveAll, receiveProblem, reportMissing, unitSerial, verify, verifyAll } from "@/features/pickups/warehouse";
import { Balance, OrderBadge, productText, Warnings } from "./parts";
import { Requests } from "./Review";

const people = ["Rosa Gil · Almacén", "Julio Paz · Almacén"];

export function WarehouseView() {
  const { server, config, office } = usePickups();
  const [person, setPerson] = useRemembered("quien-almacen", people[0]);
  const [code, setCode] = useState("");
  const [opened, setOpened] = useState<string>();
  const [error, setError] = useState("");
  const coming = arrivals(server, config);
  const [text, setText] = useState("");
  const words = text.trim().toLowerCase();
  const trips = usePager(words ? coming.filter((g) => `${vehicleName(server.deliveries, g.vehicleId) ?? ""} ${g.destination} ${g.orders.map(({ order: o }) => `${o.code} ${shopById(server, o.shopId).name}`).join(" ")}`.toLowerCase().includes(words)) : coming, 6);
  const [limit, setLimit] = useState(10);
  const toVerify = server.orders.filter((o) => quantities(o).received > 0);
  const order = opened ? orderById(server, opened) : undefined;
  const alerts = server.alerts.filter((a) => a.audience === "almacen" && !a.closed);
  const units = (state: "transit" | "received" | "verified") => server.orders.reduce((n, o) => n + quantities(o)[state], 0);

  const scan = (value: string) => {
    const found = findOrder(server, value);
    setOpened(found?.id);
    setCode(value);
    setError(found ? "" : `No hay ninguna orden con el código «${value}».`);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="text-2xl font-extrabold tracking-tight">Almacén</h1>
      <dl className="grid grid-cols-3 gap-2 text-center">
        {[["Uds. en tránsito", units("transit")], ["Recibidas sin verificar", units("received")], ["Verificadas", units("verified")]].map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse justify-end rounded-2xl bg-white p-3 shadow-card"><dt className="text-xs font-semibold text-ink-500">{k}</dt><dd className="text-2xl font-extrabold">{v}</dd></div>
        ))}
      </dl>
      {config.warehouseApproves && config.unplanned === "autorizacion" && <Requests by={person} />}
      <Panel title="Recibir mercancía" action={<InfoTip id="recogidas.recepcion" />}>
        <div className="space-y-3" data-tour="recepcion">
          <Field label="Quién recibe"><select className={inputClass} value={person} onChange={(e) => setPerson(e.target.value)}>{people.map((p) => <option key={p}>{p}</option>)}</select></Field>
          <p className="font-bold">1. Escanea la orden</p>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); scan(code); }}>
            <input className={inputClass} aria-label="Código de la orden" placeholder="Ej.: R-2009" value={code} onChange={(e) => setCode(e.target.value)} />
            <button type="submit" className={buttonClass("soft", "sm")}><ScanLine className="size-4" aria-hidden="true" /> Leer</button>
          </form>
          {error && <p role="alert" className="text-sm font-semibold text-red-800">{error}</p>}
        </div>
        {order && <Reception key={`${order.id}-${person}`} order={order} person={person} />}
      </Panel>
      <Panel title="En camino">
        {coming.length ? (
          <div data-tour="en-camino" className="space-y-4">
          {coming.length > 6 && <input type="search" className={inputClass} aria-label="Buscar vehículo u orden" placeholder="Vehículo, tienda u orden" value={text} onChange={(e) => setText(e.target.value)} />}
          {trips.shown.map((group) => {
          const name = vehicleName(server.deliveries, group.vehicleId) ?? "Sin vehículo anotado";
          const ready = group.orders.reduce((n, o) => n + o.ready, 0);
          const read = group.orders.reduce((n, o) => n + o.read, 0);
          return (
          <section key={group.key} aria-label={`${name} hacia ${group.destination}`} className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold">{name} <span className="text-sm font-normal text-ink-500">→ {group.destination} · {count(ready + read, "unidad", "unidades")}</span></h3>
            {config.shared.allArrived && ready > 1 && <button type="button" data-tour="todo-llegado-recogidas" className={buttonClass("primary", "sm")} onClick={() => office((d) => receiveAll(d, config, { key: group.key, by: person }, nowIso(d.today)))}><PackageCheck className="size-4" aria-hidden="true" /> Ha llegado todo ({count(ready, "unidad", "unidades")})<span className="sr-only"> de {name}</span></button>}
          </div>
          {config.shared.allArrived && read > 0 && <p className="text-sm text-ink-700">{count(read, "unidad se recibe", "unidades se reciben")} leyendo su serie: abre su orden.</p>}
          <ul className="space-y-2">
            {group.orders.slice(0, limit).map(({ order: o, since }) => (
              <li key={o.id} className="space-y-2 rounded-xl border border-line p-3">
                <div className="flex flex-wrap items-center justify-between gap-2"><b>{o.code}</b><OrderBadge data={server} order={o} /></div>
                <p className="text-sm">{productText(o)} · {shopById(server, o.shopId).name} → {o.destination.name}</p>
                <p className="text-sm text-ink-500">En tránsito: {quantities(o).transit}. Recogido el {since}.</p>
                <Warnings data={server} config={config} order={o} />
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={buttonClass("soft", "sm")} onClick={() => scan(o.code)}><FileText className="size-4" aria-hidden="true" /> Escanear papel<span className="sr-only"> de {o.code}</span></button>
                  <button type="button" className={buttonClass("soft", "sm")} onClick={() => scan(o.code)}><Smartphone className="size-4" aria-hidden="true" /> Escanear móvil<span className="sr-only"> de {o.code}</span></button>
                </div>
              </li>
            ))}
          </ul>
          {group.orders.length > limit && <button type="button" className={buttonClass("soft", "md", "w-full")} onClick={() => setLimit(limit + 20)}>Ver más ({group.orders.length - limit})</button>}
          </section>
          );
          })}
          {trips.pager}
          {!trips.shown.length && <p className="text-sm text-ink-500">Nada coincide.</p>}
          </div>
        ) : <p className="text-sm text-ink-500">No hay nada en camino.</p>}
      </Panel>
      {toVerify.length > 0 && <SecondCheck orders={toVerify} person={person} />}
      <Panel title="Avisos para el almacén">
        {alerts.length ? <ul className="space-y-1 text-sm">{alerts.map((a) => <li key={a.id}>{a.text}</li>)}</ul> : <p className="text-sm text-ink-500">Ninguno.</p>}
      </Panel>
    </div>
  );
}

function SecondCheck({ orders, person }: { orders: Order[]; person: string }) {
  const { config, office } = usePickups();
  const mine = orders.filter((o) => o.units.some((u) => u.state === "recibido" && u.receivedBy !== person));
  return (
    <Panel title="Segunda comprobación" action={config.shared.allArrived && mine.length > 1 && <button type="button" className={buttonClass("primary", "sm")} onClick={() => office((d) => verifyAll(d, person, nowIso(d.today)))}>Está todo comprobado ({mine.length} órdenes)</button>}>
      <p className="mb-2 text-sm text-ink-500">Tiene que hacerla una persona distinta de la que recibió.</p>
      <ul className="space-y-2">
        {orders.map((o) => {
          const own = o.units.filter((u) => u.state === "recibido").every((u) => u.receivedBy === person);
          return (
            <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
              <span className="min-w-0"><b>{o.code}</b> · {count(quantities(o).received, "recibida")}{own && <span className="block text-sm text-ink-500">La recibió {person}: cambia de persona para verificar.</span>}</span>
              <button type="button" disabled={own} className={buttonClass("primary", "sm", "disabled:opacity-50")} onClick={() => office((d) => verify(d, o.id, person, nowIso(d.today)))}>Verificar<span className="sr-only"> {o.code}</span></button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function Reception({ order, person }: { order: Order; person: string }) {
  const { server, config, office } = usePickups();
  const [lineId, setLineId] = useState(order.lines[0].id);
  const [qty, setQty] = useState(0);
  const [serials, setSerials] = useState<string[]>([]);
  const [serial, setSerial] = useState("");
  const [weight, setWeight] = useState("");
  const [message, setMessage] = useState("");
  const line = order.lines.find((l) => l.id === lineId)!;
  const bySerial = line.serial && config.verifySerial;
  const input = { orderId: order.id, lineId, qty: bySerial ? serials.length : qty, serials, by: person };
  const problem = receiveProblem(server, config, input);
  const waiting = order.units.filter((u) => u.lineId === lineId && u.state === "transito");
  const next = waiting.map(unitSerial).find((s) => s && !serials.includes(s));
  const open = openDifferences(server, order.id);
  const add = (value: string) => { if (value.trim()) setSerials([...serials, value.trim().toUpperCase()]); setSerial(""); setMessage(""); };
  return (
    <div className="mt-4 space-y-3 border-t border-line pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-lg font-extrabold">{order.code}</p><OrderBadge data={server} order={order} /></div>
      <p className="text-sm">{productText(order)} · {shopById(server, order.shopId).name}</p>
      <Balance order={order} />
      <details className="rounded-xl border border-line p-3"><summary className="flex min-h-11 cursor-pointer items-center font-bold">Consultar la orden y sus documentos</summary><Merchandise pack={orderPackage(server, config, order, "oficina")} name={order.code} plain /></details>
      <p className="font-bold">2. Escanea el producto</p>
      {order.lines.length > 1 && <Field label="Producto"><select className={inputClass} value={lineId} onChange={(e) => { setLineId(e.target.value); setSerials([]); setQty(0); }}>{order.lines.map((l) => <option key={l.id} value={l.id}>{l.product}</option>)}</select></Field>}
      {bySerial ? (
        <div className="space-y-2">
          <p className="text-sm text-ink-500">El código del modelo {line.model} es el mismo en todas las unidades. Lee la serie de cada una.</p>
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(serial); }}>
            <input className={inputClass} aria-label="Número de serie leído" value={serial} onChange={(e) => setSerial(e.target.value)} />
            <button type="submit" className={buttonClass("soft", "sm")}>Añadir<span className="sr-only"> serie</span></button>
          </form>
          <button type="button" disabled={!next} className={buttonClass("soft", "sm", "disabled:opacity-50")} onClick={() => add(next!)}><ScanLine className="size-4" aria-hidden="true" /> Escanear serie (simulado)</button>
          {serials.length > 0 && <ul className="flex flex-wrap gap-2">{serials.map((s, i) => <li key={`${s}-${i}`}><button type="button" aria-label={`Quitar ${s}`} className="min-h-10 rounded-full bg-mist px-3 text-sm font-semibold" onClick={() => setSerials(serials.filter((_, n) => n !== i))}>{s} ×</button></li>)}</ul>}
        </div>
      ) : <NumberStepper label={`Han llegado (${amount(waiting.length, line.measure)} en tránsito)`} value={qty} max={waiting.length + 3} onChange={(v) => { setQty(v); setMessage(""); }} />}
      {input.qty > 0 && problem && <p role="alert" className="text-sm font-semibold text-red-800">{problem}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={Boolean(problem)} className={buttonClass("primary", "md", "disabled:opacity-50")} onClick={() => { office((d) => receive(d, config, input, nowIso(d.today))); setMessage("Recepción registrada."); setSerials([]); setQty(0); }}>Registrar recepción</button>
        {waiting.length > 0 && <button type="button" className={buttonClass("outline", "md")} onClick={() => { office((d) => reportMissing(d, config, order.id, person, nowIso(d.today))); setMessage("El faltante queda separado para que la oficina lo resuelva."); }}>No ha llegado nada más</button>}
      </div>
      {line.weighed && (
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); office((d) => confirmWeight(d, order.id, Number(weight), person, nowIso(d.today))); }}>
          <Field label="Peso en destino (kg)"><input type="number" min="0" step="0.1" className={inputClass} value={weight} onChange={(e) => setWeight(e.target.value)} /></Field>
          <button type="submit" disabled={!(Number(weight) > 0)} className={buttonClass("soft", "md", "disabled:opacity-50")}>Confirmar peso</button>
          {order.weight !== undefined && <Badge tone="green">{order.weight.toLocaleString("es-ES")} kg confirmados</Badge>}
        </form>
      )}
      {message && <p role="status" className="text-sm font-semibold text-green-800">{message}</p>}
      {open.length > 0 && (
        <div className="rounded-xl bg-red-50 p-3 text-sm text-red-900"><p className="font-bold">Diferencias enviadas a la oficina</p><ul className="list-disc pl-5">{open.map((d) => <li key={d.id}>{d.detail}</li>)}</ul></div>
      )}
    </div>
  );
}
