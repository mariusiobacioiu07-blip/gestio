"use client";

import { count } from "@/features/common/text";
import { PackageCheck } from "lucide-react";
import { Badge, Panel } from "@/components/demo/ui";
import { Merchandise } from "@/components/goods/Merchandise";
import { deliveryPackage } from "@/features/goods/documents";
import { buttonClass } from "@/components/ui/Button";
import { rejectReasons } from "@/features/deliveries/config";
import { isDisputed } from "@/features/deliveries/discrepancies";
import { nowIso, quantities, stopStatus, time } from "@/features/deliveries/logic";
import { receiveReturn } from "@/features/deliveries/service";
import { useDeliveries } from "@/features/deliveries/store";
import type { VisitPackage } from "@/features/goods/types";
import { useState } from "react";

export function WarehouseView() {
  const { server, config, office } = useDeliveries();
  const shop = (stopId: string) => server.establishments.find((e) => e.id === server.stops.find((s) => s.id === stopId)!.establishmentId)!.name;
  const transit = server.returns.filter((r) => r.status === "transito");
  const disputed = transit.filter((r) => isDisputed(server.stops.find((s) => s.id === r.stopId)!, r.docId));
  const coming = transit.filter((r) => !disputed.includes(r));
  const received = server.returns.filter((r) => r.status === "recibido");
  const undelivered = server.stops.filter((s) => stopStatus(s, server.today, config.assignBy) === "no_realizada");
  const alerts = server.alerts.filter((a) => a.audience === "almacen");
  const today = server.stops.filter((s) => s.date === server.today && s.docs.length > 0).sort((a, b) => a.order - b.order);
  const units = (list: typeof coming) => list.reduce((n, r) => n + r.qty, 0);

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="text-2xl font-extrabold tracking-tight">Almacén</h1>
      <dl data-tour="cifras-almacen" className="grid grid-cols-3 gap-2 text-center">
        {[["Uds. en tránsito de vuelta", units(coming)], ["Uds. recibidas", units(received)], ["Visitas sin entregar", undelivered.length]].map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse justify-end rounded-2xl bg-white p-3 shadow-card"><dt className="text-xs font-semibold text-ink-500">{k}</dt><dd className="text-2xl font-extrabold">{v}</dd></div>
        ))}
      </dl>
      <Panel title="Rechazado: en tránsito de vuelta">
        <ul data-tour="devoluciones" className="space-y-2">
          {coming.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
              <span className="min-w-0 text-sm">
                <b>{r.qty} × {r.product}</b> <span className="text-ink-500">{r.ref}</span><br />
                {shop(r.stopId)} · {rejectReasons[r.reason]}{r.note ? ` · ${r.note}` : ""}{r.photo ? " · con foto" : ""}
              </span>
              <button type="button" className={buttonClass("primary", "sm")} onClick={() => office((d) => receiveReturn(d, r.id, nowIso(d.today)))}>
                <PackageCheck className="size-4" aria-hidden="true" /> Registrar recepción
              </button>
            </li>
          ))}
          {!coming.length && <li className="text-sm text-ink-500">No hay mercancía rechazada de camino.</li>}
        </ul>
      </Panel>
      {disputed.length > 0 && (
        <Panel title="En espera por discrepancia">
          <p className="mb-2 text-sm text-ink-700">No cuentan como devolución ni se pueden recibir hasta que administración decida qué registro es correcto.</p>
          <ul className="space-y-1 text-sm">{disputed.map((r) => <li key={r.id}><Badge tone="red">En discrepancia</Badge> {r.qty} × {r.product} · {shop(r.stopId)}</li>)}</ul>
        </Panel>
      )}
      <Panel title="Recibido físicamente en almacén">
        <ul className="space-y-1 text-sm">
          {received.map((r) => <li key={r.id}><Badge tone="green">Recibido {time(r.receivedAt)}</Badge> {r.qty} × {r.product} · {shop(r.stopId)}</li>)}
          {!received.length && <li className="text-ink-500">Nada todavía.</li>}
        </ul>
      </Panel>
      <Panel title="No entregado: vuelve en el vehículo">
        <ul data-tour="no-entregado" className="space-y-1 text-sm">
          {undelivered.map((s) => <li key={s.id}><b>{shop(s.id)}</b> · {count(quantities(s).undelivered, "unidad", "unidades")}</li>)}
          {!undelivered.length && <li className="text-ink-500">Nada.</li>}
        </ul>
      </Panel>
      <Panel title="Mercancía de cada visita de hoy">
        <p className="mb-2 text-sm text-ink-700">La misma que ven la oficina y quien reparte. Aquí solo se consulta.</p>
        <ul data-tour="mercancia-almacen" className="space-y-2">
          {today.map((s) => <li key={s.id}><VisitGoods pack={deliveryPackage(server, config, s, "oficina")} name={shop(s.id)} /></li>)}
        </ul>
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
