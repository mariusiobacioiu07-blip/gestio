/**
 * Documentos de una visita. Se distingue lo que llegó de fuera de lo que crea Gestio, y si no hay archivo se
 * enseña la ficha digital. Cuando un original lleva algo que esa persona no puede ver, no se entrega: se crea
 * otra versión a partir de los datos ya filtrados, así que lo oculto no está ni en pantalla ni en la descarga.
 */
import { coverText } from "../common/text";
import { workerRights, outcomes, type DeliveryConfig } from "../deliveries/config";
import { isDisputed } from "../deliveries/discrepancies";
import { shopOf, slug, time, workerName } from "../deliveries/logic";
import type { Data, Doc, Resolution, Stop } from "../deliveries/types";
import { checkModes, type PickupConfig } from "../pickups/config";
import { attemptTitle, receipt } from "../pickups/files";
import { amount, conditionsFor, dayText, shopById } from "../pickups/logic";
import type { Order, PickupData } from "../pickups/types";
import { deliveryGoods, deliveryRights, items, pickupGoods, pickupRights, type Item, type Rights } from "./goods";
import { compose, type Draft } from "./paper";
import type { Audience, DocKind, DocLevel, DocOrigin, Field, Goods, GoodsLine, SourceDoc, VisitPackage } from "./types";

export const kindNames: Record<DocKind, string> = { factura: "Factura", pedido: "Pedido", albaran: "Albarán", orden: "Orden de recogida", adjunto: "Adjunto", comprobante: "Comprobante" };
export const originNames: Record<DocOrigin, string> = { original: "Original importado", gestio: "Generado por Gestio", ficha: "Ficha digital" };
const all: Rights = new Set(workerRights.map((r) => r.id));
const fieldNames: Record<Field, string> = { productos: "el detalle de los productos", referencias: "referencias", modelos: "marcas y modelos", series: "números de serie", fotos: "fotografías", observaciones: "observaciones", precios: "precios e importes", comerciales: "datos comerciales" };
const listed = (list: string[]) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} y ${list.at(-1)}`);
const company = "Distribuciones Demo (ficticia)";
const own = "Empresa de ejemplo · Gestio";

/** Qué datos delicados lleva escritos un documento con estas líneas. */
function printed(lines: GoodsLine[], extra: { precios?: boolean; comerciales?: boolean; note?: boolean }): Field[] {
  const any = (test: (l: GoodsLine) => unknown) => lines.some(test);
  const found: (Field | false | undefined)[] = [
    lines.length > 0 && "productos", any((l) => l.ref || l.barcode) && "referencias", any((l) => l.brand || l.model) && "modelos", any((l) => l.serials?.length) && "series",
    (extra.note || any((l) => l.note)) && "observaciones", extra.precios && any((l) => l.price) && "precios", extra.comerciales && "comerciales",
  ];
  return found.filter((x): x is Field => Boolean(x));
}

/** Decide si se entrega el original, otra versión o la ficha, y lo compone con los datos que correspondan. */
function make(base: { id: string; kind: DocKind; number: string; docIds: string[]; format?: SourceDoc["format"] }, rights: Rights, fields: Field[], draft: (seen: Rights) => Draft): SourceDoc {
  const { format, ...rest } = base;
  const hidden = fields.filter((f) => !rights.has(f));
  const origin: DocOrigin = !format || !rights.has("originales") ? "ficha" : hidden.length ? "gestio" : "original";
  const notice = !format ? "No hay documento original. Esta ficha reúne los datos que tiene Gestio."
    : !rights.has("originales") ? "Tu empresa no enseña los documentos originales. Aquí tienes sus datos."
    : hidden.length ? `El original puede llevar ${listed(hidden.map((f) => fieldNames[f]))}, y tu empresa no lo enseña. Esta versión lleva todo lo demás.` : undefined;
  const page = draft(origin === "original" ? all : rights);
  // Una foto es una sola imagen: no se parte en páginas.
  const shown = origin === "original" ? (format === "foto" ? { ...page, sections: page.sections.map((s) => ({ ...s, ownPage: false })) } : page) : { ...page, issuer: own, kindNote: origin === "ficha" ? "Ficha digital creada por Gestio" : `Versión sin ${listed(hidden.map((f) => fieldNames[f].replace(/^el /, "")))}, creada por Gestio` };
  const name = `${slug(kindNames[base.kind])}_${base.number}`;
  return {
    ...rest, title: `${kindNames[base.kind]} ${base.number}`, origin, format: origin === "original" ? format! : "pdf", pages: compose(shown), notice,
    file: origin === "original" ? `${name}.${format === "foto" ? "jpg" : "pdf"}` : `${name}_${origin === "ficha" ? "ficha" : "version-trabajador"}.pdf`,
  };
}
const nothing = (goods: Goods) => (goods.amounts.total ? `${amount(goods.amounts.total, "ud")} en total. Tu empresa no enseña el detalle de los productos.` : "No constan productos en este documento.");

/* ---------- Entregas ---------- */

const levels: DocLevel[] = ["factura", "pedido", "albaran"];
const refOf = (doc: Doc, level: DocLevel) => ({ factura: doc.invoiceRef, pedido: doc.orderRef, albaran: doc.noteRef })[level];
const withPrices: Record<DocLevel, boolean> = { factura: true, pedido: false, albaran: false };
const withTerms: Record<DocLevel, boolean> = { factura: true, pedido: true, albaran: false };

/** Un comprobante por registro. `old` marca los que ya no están vigentes. */
function deliveryProofs(data: Data, stop: Stop, rights: Rights, old?: { id: string; label: string }): SourceDoc[] {
  const shop = shopOf(data, stop);
  const goods = deliveryGoods(stop, rights);
  const batches = [...new Set(stop.docs.filter((d) => !isDisputed(stop, d.id)).flatMap((d) => stop.resolutions[d.id]?.batch ?? []))];
  return batches.map((batch): SourceDoc => {
    const docs = stop.docs.filter((d) => stop.resolutions[d.id]?.batch === batch);
    const r = stop.resolutions[docs[0].id];
    const number = docs.map((d) => d.invoiceRef).join(", ");
    const results = [...new Set(docs.map((d) => outcomes[stop.resolutions[d.id].outcome]))].join(" y ");
    const lines = goods.lines.filter((l) => docs.some((d) => d.id === l.docId)).map((l) => ({ ...l, price: undefined }));
    return { id: `${stop.id}-comprobante-${docs[0].id}${old ? `-${old.id}` : ""}`, kind: "comprobante", number, title: `Comprobante ${number}${old ? ` · ${old.label}` : ""}`, origin: "gestio", format: "pdf", docIds: docs.map((d) => d.id), file: `comprobante_${docs.map((d) => d.invoiceRef).join("_")}${old ? `_${slug(old.label)}` : ""}.pdf`,
      pages: compose({
        issuer: own, title: "Comprobante de entrega", number, kindNote: "Generado por Gestio al registrar la entrega",
        meta: [["Cliente", shop.name], ["Dirección", r.stamp?.address ?? shop.address], ["Resultado", results], ...(r.evidence.noTime ? [] : [["Fecha y hora", `${dayText(r.at)} a las ${time(r.at)}`] as [string, string]]), ["Registrado por", workerName(data, r.by)], ...(r.evidence.signature && r.evidence.covers ? [["Firma", r.evidence.covers.length > 1 ? coverText(r.evidence.covers) : docs.length > 1 ? "Una por documento" : coverText(r.evidence.covers)] as [string, string]] : []), ...(r.evidence.receiver ? [["Recibe", r.evidence.receiver] as [string, string]] : [])],
        items: items(lines).map((i) => ({ ...i, note: undefined, description: undefined })), detail: outcomeText, empty: nothing(goods), sections: [{ title: "Anotado al entregar", lines: [r.reason, r.evidence.notes].filter((x): x is string => Boolean(x)) }],
      }) };
  });
}

export function deliveryPackage(data: Data, config: DeliveryConfig, stop: Stop, audience: Audience): VisitPackage {
  const rights = deliveryRights(config, audience);
  const shop = shopOf(data, stop);
  const full = deliveryGoods(stop, all);
  const goods = deliveryGoods(stop, rights);
  const linesOf = (g: Goods, docs: Doc[], prices: boolean) => g.lines.filter((l) => docs.some((d) => d.id === l.docId)).map((l) => (prices ? l : { ...l, price: undefined }));
  const documents = levels.flatMap((level) => [...new Set(stop.docs.map((d) => refOf(d, level)))].map((number): SourceDoc => {
    const docs = stop.docs.filter((d) => refOf(d, level) === number);
    const photographed = docs.map((d) => stop.resolutions[d.id]?.evidence.photos.filter((p) => p === "documento").length ?? 0).reduce((a, b) => a + b, 0);
    // De una foto no se sabe qué lleva escrito: si algo económico está restringido, se enseña la versión de Gestio.
    const unread = level === "factura" && photographed > 0;
    if (unread && (["originales", "precios", "comerciales"] as const).every((r) => rights.has(r)))
      return { id: `${stop.id}-${level}-${number}`, kind: level, number, title: `Factura ${number}`, origin: "original", format: "foto", docIds: docs.map((d) => d.id), file: `factura_${number}.jpg`,
        pages: Array.from({ length: photographed }, (_, i) => compose({ issuer: shop.name, title: "Factura", number, kindNote: "Fotografía simulada hecha desde el móvil", meta: [["Imagen", `${i + 1} de ${photographed}`]], items: [], empty: "En la demostración no se usa la cámara: aquí se vería la foto del documento.", sections: [] })[0]) };
    const others = levels.filter((l) => l !== level).map((l): [string, string] => [kindNames[l], [...new Set(docs.map((d) => refOf(d, l)))].join(", ")]);
    const terms = docs.find((d) => d.commercial)?.commercial;
    const fields = printed(linesOf(full, docs, withPrices[level]), { precios: withPrices[level], comerciales: withTerms[level] && Boolean(terms), note: docs.some((d) => d.note) });
    return make({ id: `${stop.id}-${level}-${number}`, kind: level, number, docIds: docs.map((d) => d.id), format: unread ? "foto" : docs.find((d) => d.files?.[level])?.files?.[level] }, rights, unread ? ["precios", "comerciales"] : fields, (seen) => ({
      issuer: company, title: kindNames[level], number, kindNote: "Documento de ejemplo",
      meta: [["Cliente", shop.name], ["Dirección", shop.address], ["Fecha de entrega", dayText(stop.date)], ...others],
      items: items(linesOf(seen === all ? full : goods, docs, withPrices[level]).map((l) => ({ ...l, product: `${l.product} ${l.price}` }))), prices: withPrices[level] && seen.has("precios") && seen.has("productos") && linesOf(full, docs, true).some((l) => l.price), empty: nothing({ ...goods, amounts: { ...goods.amounts, total: linesOf(full, docs, false).reduce((n, l) => n + l.amounts.total, 0) } }),
      sections: [
        { title: "Instrucciones de entrega", ownPage: level === "factura", lines: [shop.notes, ...docs.map((d) => d.instructions)].filter((x): x is string => Boolean(x)) },
        { title: "Observaciones", lines: seen.has("observaciones") ? docs.flatMap((d) => d.note ?? []) : [] },
        { title: "Condiciones comerciales", lines: withTerms[level] && terms && seen.has("comerciales") ? [`Forma de pago: ${terms.payment}`, `Contacto comercial: ${terms.agent}`] : [] },
      ],
      sign: level === "albaran" ? ["Entregado por", "Recibido por"] : undefined,
    }));
  }));
  // Lo que se registró al terminar. Con dos registros distintos no hay comprobante hasta que se decida.
  const current = deliveryProofs(data, stop, rights);
  // Lo ya registrado no se sustituye: cada intento anterior y cada versión descartada conserva su comprobante, con su firma.
  const kept = (records: Resolution[], id: string, label: string) => deliveryProofs(data, { ...stop, docs: stop.docs.filter((d) => records.some((r) => r.docId === d.id)), resolutions: Object.fromEntries(records.map((r) => [r.docId, r])), discrepancies: [] }, rights, { id, label });
  const tries = stop.attempts ?? [];
  const keyOf = (r: Resolution) => `${r.batch}|${r.attempt ?? 0}`;
  const past = [...new Set(tries.map(keyOf))].flatMap((key) => { const records = tries.filter((r) => keyOf(r) === key); return kept(records, `intento-${key}`, `intento ${(records[0].attempt ?? 0) + 1}`); });
  const discarded = audience !== "oficina" ? [] : (stop.discrepancies ?? []).filter((d) => d.status === "resuelta").flatMap((d) => d.versions.flatMap((v, i) => (i === (d.chosen ?? 0) ? [] : kept([v], `${d.id}-${i}`, `versión descartada de ${workerName(data, v.by)}`))));
  const proofs = [...current, ...past, ...discarded];
  return { goods, documents: [...documents, ...proofs], download: rights.has("descarga") };
}
function outcomeText({ amounts: a, result }: Item) {
  return [a.done && `Entregadas: ${a.done}`, a.rejected && `Rechazadas: ${a.rejected}`, a.missed && `No entregadas: ${a.missed}`].filter(Boolean).join(" · ") + (result ? `. ${result}` : "");
}

/* ---------- Recogidas ---------- */

const attached: Record<string, string> = { "autorizacion_devolucion.pdf": "Autorización de devolución" };
export function orderPackage(data: PickupData, config: PickupConfig, order: Order, audience: Audience): VisitPackage {
  const rights = pickupRights(config, order, audience);
  const shop = shopById(data, order.shopId);
  const full = pickupGoods(order, all);
  const goods = pickupGoods(order, rights);
  const number = order.externalRef || order.code;
  const meta: [string, string][] = [["Recoger en", shop.name], ["Dirección", shop.address], ["Contacto", order.contact || shop.phone], ["Llevar a", order.destination.name], ["Motivo", order.reason], ...(number === order.code ? [] : [["Orden en Gestio", order.code] as [string, string]]), ...(order.exchangeRef ? [["Se cambia por", order.exchangeRef] as [string, string]] : []), ...(order.returnCode ? [["Código de devolución", order.returnCode] as [string, string]] : [])];
  const rules = (id: string) => conditionsFor(config, order).filter((c) => id === "ficha" || c.source === "orden").map((c) => `${c.label}: ${checkModes.find((m) => m.id === c.mode)!.label.toLowerCase()}${c.detail ? `. ${c.detail}` : ""}`);
  const fields = printed(full.lines, { note: Boolean(order.note) });
  const main = make({ id: `${order.id}-orden`, kind: "orden", number, docIds: [order.id], format: order.original }, rights, fields, (seen) => ({
    issuer: company, title: "Orden de recogida", number, kindNote: "Documento de ejemplo", meta, items: items((seen === all ? full : goods).lines), empty: nothing(goods),
    sections: [
      { title: "Instrucciones", lines: [order.instructions, shop.notes && `En la tienda: ${shop.notes}`].filter((x): x is string => Boolean(x)) },
      { title: "Condiciones", lines: rules(seen === all && order.original ? "orden" : "ficha") },
      { title: "Observaciones", lines: seen.has("observaciones") && order.note ? [order.note] : [] },
    ],
    sign: ["Entregado por la tienda", "Recogido por"],
  }));
  const files = rights.has("originales") ? order.documents.map((file, i): SourceDoc => {
    const title = attached[file] ?? "Documento adjunto";
    return { id: `${order.id}-adjunto-${i}`, kind: "adjunto", number: file, title, origin: "original", format: "pdf", docIds: [order.id], file,
      pages: compose({ issuer: company, title, number, kindNote: "Documento de ejemplo", meta: [["Tienda", shop.name], ["Motivo", order.reason]], items: [], empty: `Se autoriza la retirada de lo que figura en la orden ${number}.`, sections: [], sign: ["Firma de quien autoriza (ejemplo)"] }) };
  }) : [];
  const proofs = order.attempts.filter((a) => a.dispute?.status !== "abierta").map((a, i): SourceDoc => {
    const r = receipt(data, order, a);
    const moved = r.lines.map((l) => [`${amount(l.qty, l.measure)} · ${l.product}`, l.model && rights.has("modelos") && `modelo ${l.model}`, l.serials.length && rights.has("series") && `serie ${l.serials.join(", ")}`, l.damaged && "con daños"].filter(Boolean).join(", "));
    return { id: `${order.id}-comprobante-${a.id}`, kind: "comprobante", number: `${order.code}-${i + 1}`, title: `${r.title} · intento ${i + 1}`, origin: "gestio", format: "pdf", docIds: [order.id], file: `${slug(order.code)}_intento-${i + 1}.pdf`,
      pages: compose({ issuer: own, title: r.title, number: `${order.code} · intento ${i + 1}`, kindNote: "Generado por Gestio al registrar la visita",
        meta: [["Tienda", r.shop], ["Dirección", r.address], ["Resultado", attemptTitle(a)], ["Fecha y hora", `${dayText(r.at)} a las ${time(r.at)}`], ["Registrado por", r.worker], ...(r.covers ? [["Firma", coverText(r.covers)] as [string, string]] : []), ...(r.driverAgain ? [["Firma del repartidor", "La misma que ya hizo en esta visita"] as [string, string]] : []), ...(r.receiver ? [["Atendió", r.receiver] as [string, string]] : [])],
        items: [], empty: moved.length ? moved.join(". ") : "No se retiró nada en esta visita.", sections: [{ title: "Anotado en la visita", lines: [r.detail, r.notes !== r.detail && r.notes].filter((x): x is string => Boolean(x)) }] }) };
  });
  return { goods, documents: [main, ...files, ...proofs], download: rights.has("descarga") };
}
