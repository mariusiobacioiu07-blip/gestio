"use client";

import { count, word } from "@/features/common/text";
import { usePager } from "@/components/demo/Pager";
import { Badge, Field, inputClass, Panel } from "@/components/demo/ui";
import { Merchandise } from "@/components/goods/Merchandise";
import { deliveryPackage } from "@/features/goods/documents";
import { buttonClass } from "@/components/ui/Button";
import { useRemembered } from "@/features/common/drafts";
import { comingReturns, unitsOf } from "@/features/deliveries/custody";
import { isDisputed } from "@/features/deliveries/discrepancies";
import { time } from "@/features/deliveries/logic";
import { useDeliveries } from "@/features/deliveries/store";
import type { VisitPackage } from "@/features/goods/types";
import { useState } from "react";
import { HeldCard, ReceiveGoods } from "./Goods";

const people = ["Rosa Gil · Almacén", "Julio Paz · Almacén"];

export function WarehouseView() {
  const { server, config } = useDeliveries();
  const shop = (stopId: string) => server.establishments.find((e) => e.id === server.stops.find((s) => s.id === stopId)!.establishmentId)!.name;
  const [person, setPerson] = useRemembered("quien-almacen", people[0]);
  const [limit, setLimit] = useState(10);
  const transit = server.returns.filter((r) => r.status === "transito" && !r.past);
  const disputed = transit.filter((r) => isDisputed(server.stops.find((s) => s.id === r.stopId)!, r.docId));
  const coming = comingReturns(server).filter((r) => !disputed.includes(r));
  const received = server.returns.filter((r) => r.status === "recibido");
  const held = server.held.filter((h) => h.status === "abierta");
  const backHeld = held.filter((h) => h.place === "vehiculo" && h.plan !== "reparto" && !isDisputed(server.stops.find((s) => s.id === h.stopId)!, h.docId));
  const alerts = server.alerts.filter((a) => a.audience === "almacen");
  const today = server.stops.filter((s) => s.date === server.today && s.docs.length > 0).sort((a, b) => a.order - b.order);
  const visits = usePager(today, 15);
  const arrived = usePager(received, 20);
  const units = (list: typeof coming) => list.reduce((n, r) => n + r.qty - (r.missing ?? 0), 0);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="text-2xl font-extrabold tracking-tight">Almacén</h1>
      <dl data-tour="cifras-almacen" className="grid grid-cols-3 gap-2 text-center">
        {[["Uds. en tránsito de vuelta", units(coming) + backHeld.reduce((n, h) => n + unitsOf(h), 0)], ["Uds. rechazadas recibidas", units(received)], ["Facturas sin entregar", held.length]].map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse justify-end rounded-2xl bg-white p-3 shadow-card"><dt className="text-xs font-semibold text-ink-500">{k}</dt><dd className="text-2xl font-extrabold">{v}</dd></div>
        ))}
      </dl>
      <Field label="Quién está en el almacén"><select className={inputClass} value={person} onChange={(e) => setPerson(e.target.value)}>{people.map((p) => <option key={p}>{p}</option>)}</select></Field>
      <ReceiveGoods by={person} />
      {disputed.length > 0 && (
        <Panel title="En espera por discrepancia">
          <p className="mb-2 text-sm text-ink-700">No cuentan como devolución ni se pueden recibir hasta que administración decida qué registro es correcto.</p>
          <ul className="space-y-1 text-sm">{disputed.map((r) => <li key={r.id}><Badge tone="red">En discrepancia</Badge> {r.qty} × {r.product} · {shop(r.stopId)}</li>)}</ul>
        </Panel>
      )}
      <Panel title="Recibido físicamente en almacén">
        <ul className="space-y-1 text-sm">
          {arrived.shown.map((r) => <li key={r.id}><Badge tone="green">Recibido {time(r.receivedAt)}</Badge> {r.qty - (r.missing ?? 0)} × {r.product} · {shop(r.stopId)}{r.missing ? <b> · {word(r.missing, "faltó", "faltaron")} {r.missing}</b> : null}</li>)}
          {!received.length && <li className="text-ink-500">Nada todavía.</li>}
        </ul>
        {arrived.pager}
      </Panel>
      <Panel title="No entregado: qué se hace ahora">
        <div data-tour="no-entregado" className="space-y-2">
          <p className="text-sm text-ink-700">Cada factura no entregada tiene una sola ficha: dónde está, quién responde y qué se ha decidido.</p>
          {held.slice(0, limit).map((h) => <HeldCard key={h.id} item={h} by={person} />)}
          {held.length > limit && <button type="button" className={buttonClass("soft", "md", "w-full")} onClick={() => setLimit(limit + 20)}>Ver más ({held.length - limit})</button>}
          {!held.length && <p className="text-sm text-ink-500">Nada pendiente.</p>}
        </div>
      </Panel>
      <Panel title="Mercancía de cada visita de hoy">
        <p className="mb-2 text-sm text-ink-700">La misma que ven la oficina y quien reparte. Aquí solo se consulta.</p>
        <ul data-tour="mercancia-almacen" className="space-y-2">
          {visits.shown.map((s) => <li key={s.id}><VisitGoods pack={deliveryPackage(server, config, s, "oficina")} name={shop(s.id)} /></li>)}
        </ul>
        {visits.pager}
      </Panel>
      <Panel title="Avisos">
        <ul className="space-y-1 text-sm">
          {alerts.map((a) => <li key={a.id}><span className="text-ink-500">{time(a.at)}</span> · {a.text}{a.closed && <b> {a.closed}.</b>}</li>)}
          {!alerts.length && <li className="text-ink-500">Sin avisos.</li>}
        </ul>
      </Panel>
    </div>
  );
}

/** Se monta al abrirla: con muchas visitas no hace falta preparar todos los documentos a la vez. */
function VisitGoods({ pack, name }: { pack: VisitPackage; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details className="rounded-xl border border-line px-3" onToggle={(e) => { if (e.target === e.currentTarget) setOpen(e.currentTarget.open); }}>
      <summary className="flex min-h-12 cursor-pointer items-center gap-2 py-2"><span className="min-w-0 flex-1"><b>{name}</b> <span className="text-sm text-ink-700">· {count(pack.goods.docs.length, "factura")}, {count(pack.goods.amounts.total, "unidad", "unidades")}</span></span></summary>
      {open && <div className="pb-3"><Merchandise pack={pack} name={name} plain /></div>}
    </details>
  );
}
