/** Qué mercancía hay en una visita, cuánta queda y qué parte puede ver cada uno. No modifica nada. */
import type { WorkerRight, DeliveryConfig } from "../deliveries/config";
import { rejectReasons, workerRights } from "../deliveries/config";
import { isDisputed } from "../deliveries/discrepancies";
import type { Stop } from "../deliveries/types";
import type { PickupConfig } from "../pickups/config";
import { conditionsFor } from "../pickups/logic";
import type { Order, UnitState } from "../pickups/types";
import type { Amounts, Audience, DocLevel, Goods, GoodsDoc, GoodsLine, LineStatus } from "./types";

/* ---------- Permisos ---------- */

/** Lo que quien reparte necesita ver porque la propia empresa le obliga a comprobarlo. */
export function neededRights(config: DeliveryConfig): WorkerRight[] {
  const { control } = config;
  const detailed = config.confirmLevel !== "general";
  return [
    ...(detailed ? ["productos" as const] : []),
    ...(detailed && control.includes("barras") ? ["referencias" as const] : []),
    ...(detailed && control.includes("serie") ? ["series" as const] : []),
    ...(detailed && control.includes("visual") ? ["fotos" as const] : []),
  ];
}
export type Rights = Set<WorkerRight>;
const everything = (): Rights => new Set(workerRights.map((r) => r.id));
export const deliveryRights = (config: DeliveryConfig, audience: Audience): Rights => (audience === "oficina" ? everything() : new Set([...config.see, ...neededRights(config)]));
/** Nadie puede recoger algo sin saber qué es: el producto se ve siempre, y lo que exija la orden también. */
export function pickupRights(config: PickupConfig, order: Order, audience: Audience): Rights {
  if (audience === "oficina") return everything();
  const must = new Set(conditionsFor(config, order).filter((c) => c.mode === "obligatorio" || c.mode === "opcional").map((c) => c.id));
  return new Set<WorkerRight>([
    ...config.shared.see, "productos",
    ...(must.has("modelo") ? ["modelos" as const] : []), ...(must.has("serie") ? ["series" as const] : []), ...(must.has("codigo") ? ["referencias" as const] : []),
  ]);
}

/* ---------- Cantidades ---------- */

const none = (): Amounts => ({ total: 0, pending: 0, done: 0, rejected: 0, missed: 0, disputed: 0 });
export const add = (list: Amounts[]): Amounts =>
  list.reduce((sum, a) => ({ total: sum.total + a.total, pending: sum.pending + a.pending, done: sum.done + a.done, rejected: sum.rejected + a.rejected, missed: sum.missed + a.missed, disputed: sum.disputed + a.disputed }), none());

export function statusOf(a: Amounts): LineStatus {
  if (a.disputed) return "disputa";
  if (a.pending === a.total) return "pendiente";
  if (a.done === a.total) return "hecho";
  if (a.rejected === a.total) return "rechazado";
  if (a.missed === a.total) return "sin_hacer";
  return "parcial";
}

/** Datos completos de un producto antes de quitar lo que no se pueda ver. */
type Full = Omit<GoodsLine, "product">;
/** Referencia, código, nombre, modelo y medida: si algo cambia, es otro producto. */
const identity = (l: Full) => [l.ref, l.barcode, l.name, l.brand, l.model, l.measure].map((x) => x?.trim().toLowerCase() ?? "").join("|");

function assemble(kind: Goods["kind"], docs: Omit<GoodsDoc, "products" | "amounts">[], full: Full[], rights: Rights): Goods {
  // La clave se numera: no lleva dentro datos que luego no se puedan ver.
  const keys = [...new Set(full.map(identity))];
  const lines = full.map((l): GoodsLine => clean({
    ...l,
    product: `p${keys.indexOf(identity(l)) + 1}`,
    ref: rights.has("referencias") ? l.ref : undefined, barcode: rights.has("referencias") ? l.barcode : undefined,
    brand: rights.has("modelos") ? l.brand : undefined, model: rights.has("modelos") ? l.model : undefined,
    serials: rights.has("series") && l.serials?.length ? l.serials : undefined,
    photo: rights.has("fotos") ? l.photo : undefined, note: rights.has("observaciones") ? l.note : undefined, price: rights.has("precios") ? l.price : undefined,
  }));
  return {
    kind,
    docs: docs.map((d) => {
      const own = lines.filter((l) => l.docId === d.id);
      return clean({ ...d, note: rights.has("observaciones") ? d.note : undefined, products: [...new Set(own.map((l) => l.product))], amounts: add(own.map((l) => l.amounts)) });
    }),
    lines: rights.has("productos") ? lines : [],
    products: keys.length,
    amounts: add(lines.map((l) => l.amounts)),
  };
}
/** Quita lo vacío: lo que no se tiene o no se puede ver no deja ni el hueco. */
export const clean = <T extends object>(x: T): T => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined && v !== "" && v !== false)) as T;

/* ---------- Entregas ---------- */

export function deliveryGoods(stop: Stop, rights: Rights): Goods {
  const full = stop.docs.flatMap((doc) => {
    const record = stop.resolutions[doc.id];
    const disputed = isDisputed(stop, doc.id);
    return doc.lines.map((l): Full => {
      const r = record?.lines.find((x) => x.lineId === l.id);
      const [done, rejected] = [r?.delivered ?? 0, r?.rejected ?? 0];
      const amounts = { ...none(), total: l.qty, ...(disputed ? { disputed: l.qty } : !record ? { pending: l.qty } : { done, rejected, missed: l.qty - done - rejected }) };
      return {
        id: l.id, docId: doc.id, name: l.name, measure: "ud", description: l.description, ref: l.ref, barcode: l.barcode, brand: l.brand, model: l.model, serials: l.serials, note: l.note, photo: l.photo, price: l.price || undefined, amounts,
        result: disputed ? undefined : [r?.reason && rejectReasons[r.reason], r?.condition === "desperfecto" && "Entregado con desperfecto", r?.note].filter(Boolean).join(": ") || undefined,
      };
    });
  });
  return assemble("entrega", stop.docs.map((d) => ({ id: d.id, refs: { factura: d.invoiceRef, pedido: d.orderRef, albaran: d.noteRef }, instructions: d.instructions, note: d.note })), full, rights);
}

/* ---------- Recogidas ---------- */

const place: Record<UnitState, keyof Amounts> = { tienda: "pending", transito: "done", recibido: "done", verificado: "done", disputa: "disputed", devolver: "done", anulado: "missed", baja: "done" };
export function pickupGoods(order: Order, rights: Rights): Goods {
  const full = order.lines.map((l): Full => {
    const units = order.units.filter((u) => u.lineId === l.id);
    const amounts = none();
    for (const unit of units) { amounts.total += 1; amounts[place[unit.state]] += 1; }
    return { id: l.id, docId: order.id, name: l.product, measure: l.measure, description: l.description, ref: l.ref, barcode: l.barcode, brand: l.brand, model: l.model, serials: units.flatMap((u) => u.serial ?? u.seen ?? []), note: l.note, photo: l.photo, amounts };
  });
  return assemble("recogida", [{ id: order.id, refs: { orden: order.code }, instructions: order.instructions, note: order.note }], full, rights);
}

/* ---------- Formas de verla ---------- */

/** Un producto con todo lo suyo. `parts` conserva de qué documento sale cada cantidad. */
export type Item = GoodsLine & { parts: GoodsLine[] };
/** Junta el mismo producto. La cantidad es la suma de sus partes, que no se pierden. */
export function items(lines: GoodsLine[]): Item[] {
  return [...new Set(lines.map((l) => l.product))].map((id) => {
    const parts = lines.filter((l) => l.product === id);
    const serials = parts.flatMap((l) => l.serials ?? []);
    const [note, result] = (["note", "result"] as const).map((k) => [...new Set(parts.map((l) => l[k]).filter(Boolean))].join(". "));
    // Con precios distintos no hay un precio único que enseñar: cada factura conserva el suyo.
    const price = parts.every((l) => l.price === parts[0].price) ? parts[0].price : undefined;
    return { ...clean({ ...parts[0], price, note, result, serials: serials.length ? serials : undefined }), amounts: add(parts.map((l) => l.amounts)), parts };
  });
}
export type Layout = DocLevel | "conjunta";
export type Block = { id: string; level: Layout; number: string; docs: GoodsDoc[]; items: Item[]; products: number; amounts: Amounts };
/** La misma mercancía por factura, por pedido, por albarán o toda junta. Cada unidad sale una sola vez en cada vista. */
export function blocks(goods: Goods, level: Layout): Block[] {
  const refs = level === "conjunta" ? [""] : [...new Set(goods.docs.map((d) => d.refs[level] ?? ""))];
  return refs.map((number) => {
    const docs = level === "conjunta" ? goods.docs : goods.docs.filter((d) => (d.refs[level] ?? "") === number);
    const list = items(goods.lines.filter((l) => docs.some((d) => d.id === l.docId)));
    return { id: `${level}-${number}`, level, number, docs, items: list, products: new Set(docs.flatMap((d) => d.products)).size, amounts: add(docs.map((d) => d.amounts)) };
  });
}
export const countRefs = (goods: Goods, level: DocLevel) => new Set(goods.docs.map((d) => d.refs[level]).filter(Boolean)).size;
