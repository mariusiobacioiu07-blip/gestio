"use client";

/** Piezas pequeñas que comparten las pantallas de Recogidas. */
import { TriangleAlert } from "lucide-react";
import { Badge, type Tone } from "@/components/demo/ui";
import { checkModes, type PickupConfig } from "@/features/pickups/config";
import { amount, conditionsFor, orderStatus, quantities, statusLabels, warnings, type Condition, type OrderStatus } from "@/features/pickups/logic";
import type { Order, PickupData } from "@/features/pickups/types";

const tones: Record<OrderStatus, Tone> = {
  pendiente: "amber", programada: "blue", discrepancia: "red", anulacion: "amber", diferencia: "red", transito: "blue", recibida: "blue", verificada: "green", cerrada: "neutral", anulada: "neutral",
};
export function OrderBadge({ data, order }: { data: PickupData; order: Order }) {
  const status = orderStatus(data, order);
  return <Badge tone={tones[status]}>{statusLabels[status]}</Badge>;
}

export const productText = (order: Order) => order.lines.map((l) => `${amount(l.qty, l.measure)} · ${l.product}`).join(" + ");
export const productName = (order: Order) => order.lines.map((l) => l.product).join(" + ");

/** Dónde está cada unidad de la orden. La suma siempre es el total. */
export function Balance({ order }: { order: Order }) {
  const q = quantities(order);
  const cells: [string, number][] = [["En tienda", q.shop], ["En tránsito", q.transit], ["Recibidas", q.received], ["Verificadas", q.verified]];
  const extra: [string, number][] = [["En disputa", q.disputed], ["Por devolver", q.returning], ["Anuladas", q.cancelled], ["Perdidas", q.lost]];
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] gap-2 text-center">
      {[...cells, ...extra.filter(([, n]) => n > 0)].map(([label, n]) => (
        <div key={label} className="flex flex-col-reverse justify-end rounded-xl bg-mist p-2"><dt className="text-xs">{label}</dt><dd className="text-xl font-extrabold tabular-nums">{n}</dd></div>
      ))}
    </dl>
  );
}

export function Warnings({ data, config, order }: { data: PickupData; config: PickupConfig; order: Order }) {
  const list = warnings(data, config, order);
  if (!list.length) return null;
  return (
    <ul className="space-y-1" aria-label={`Avisos de ${order.code}`}>
      {list.map((w) => <li key={w.kind} className="flex gap-2 rounded-xl bg-amber-50 p-2 text-sm font-semibold text-amber-900"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{w.text}</li>)}
    </ul>
  );
}

const sources: Record<Condition["source"], string> = { empresa: "norma de la empresa", producto: "norma del producto", orden: "indicado en la orden" };
/** Lo que se exige en esta orden y de dónde viene, visible antes de confirmar. */
export function Conditions({ config, order }: { config: PickupConfig; order: Order }) {
  const list = conditionsFor(config, order);
  return (
    <div className="text-sm">
      <p className="font-bold">Condiciones de esta recogida</p>
      {list.length ? (
        <ul className="mt-1 space-y-1">
          {list.map((c) => (
            <li key={c.id}>
              <b>{c.label}</b>: {checkModes.find((m) => m.id === c.mode)!.label.toLowerCase()} <span className="text-ink-500">({sources[c.source]})</span>
              {order.waived.includes(c.id) && <Badge tone="green">Autorizado sin cumplirla</Badge>}
              {c.detail && <span className="block text-ink-500">{c.detail}</span>}
            </li>
          ))}
        </ul>
      ) : <p className="text-ink-500">Ninguna: se puede recoger en cualquier estado, también con daños, y documentarlo.</p>}
    </div>
  );
}
