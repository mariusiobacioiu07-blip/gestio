"use client";

/** Mercancía y documentos de una visita. Solo para consultar: aquí no hay nada que confirme ni cambie. */
import { ChevronDown, FileText, PackageSearch } from "lucide-react";
import { useState } from "react";
import { PhotoThumb } from "@/components/demo/Evidence";
import { Badge, Segmented, Sheet, type Tone } from "@/components/demo/ui";
import { InfoTip } from "@/components/help/InfoTip";
import { buttonClass } from "@/components/ui/Button";
import { count } from "@/features/common/text";
import { euros } from "@/features/goods/paper";
import { blocks, countRefs, statusOf, type Block, type Item, type Layout } from "@/features/goods/goods";
import type { Amounts, DocLevel, Goods, LineStatus, VisitPackage } from "@/features/goods/types";
import { amount } from "@/features/pickups/logic";
import { DocumentViewer } from "./DocumentViewer";

const words: Record<Goods["kind"], Record<LineStatus, string>> = {
  entrega: { pendiente: "Pendiente", hecho: "Entregado", parcial: "En parte", rechazado: "Rechazado", sin_hacer: "No entregado", disputa: "En discrepancia" },
  recogida: { pendiente: "Pendiente", hecho: "Recogido", parcial: "En parte", rechazado: "Rechazado", sin_hacer: "Anulado", disputa: "En discrepancia" },
};
const tones: Record<LineStatus, Tone> = { pendiente: "blue", hecho: "green", parcial: "amber", rechazado: "red", sin_hacer: "neutral", disputa: "red" };
const levelName: Record<DocLevel, string> = { factura: "Factura", pedido: "Pedido", albaran: "Albarán" };

/** Cuántas unidades hay en cada situación. Solo se nombra lo que existe. */
export function amountsText(a: Amounts, kind: Goods["kind"]) {
  const made = kind === "entrega";
  return [
    a.pending && count(a.pending, "pendiente"), a.done && count(a.done, made ? "entregada" : "recogida"), a.rejected && count(a.rejected, "rechazada"),
    a.missed && (made ? count(a.missed, "no entregada", "no entregadas") : count(a.missed, "anulada")), a.disputed && `${a.disputed} en discrepancia`,
  ].filter(Boolean).join(" · ");
}
function Status({ amounts, kind }: { amounts: Amounts; kind: Goods["kind"] }) {
  if (!amounts.total) return null;
  const status = statusOf(amounts);
  return <Badge tone={tones[status]}>{words[kind][status]}</Badge>;
}

function Product({ item, goods, many }: { item: Item; goods: Goods; many: boolean }) {
  const code = [item.ref, item.brand, item.model].filter(Boolean).join(" · ");
  const rows: [string, React.ReactNode][] = [
    ["Descripción", item.description], ["Referencia", item.ref], ["Marca", item.brand], ["Modelo", item.model], ["Código de barras", item.barcode], ["N.º de serie", item.serials?.join(", ")],
    ["Precio por unidad", item.price && euros(item.price)], ["Importe", item.price && euros(item.price * item.amounts.total)], ["Observaciones", item.note], ["Anotado", item.result], ["Unidades", amountsText(item.amounts, goods.kind)],
  ];
  const from = many && item.parts.length ? item.parts.map((p) => `${goods.docs.find((d) => d.id === p.docId)!.refs.factura} (${p.amounts.total})`).join(" + ") : "";
  return (
    <li>
      <details className="group/item">
        <summary className="flex min-h-12 cursor-pointer list-none items-start gap-3 py-2 [&::-webkit-details-marker]:hidden">
          <span className="min-w-10 shrink-0 text-lg leading-tight font-extrabold tabular-nums">{item.amounts.total}<span className="text-sm font-semibold text-ink-500"> ×</span></span>
          <span className="min-w-0 flex-1">
            <span className="block leading-tight font-semibold">{item.name}</span>
            {item.measure !== "ud" && <span className="block text-sm">{amount(item.amounts.total, item.measure)}</span>}
            {code && <span className="block text-sm text-ink-500">{code}</span>}
            {from && <span className="block text-sm font-semibold text-brand-700">{from}</span>}
            {statusOf(item.amounts) !== "pendiente" && <span className="mt-1 flex flex-wrap items-center gap-2 text-sm"><Status amounts={item.amounts} kind={goods.kind} />{statusOf(item.amounts) === "parcial" && amountsText(item.amounts, goods.kind)}</span>}
          </span>
          <ChevronDown className="mt-0.5 size-5 shrink-0 text-brand-600 transition-transform group-open/item:rotate-180" aria-hidden="true" />
        </summary>
        <div className="mb-2 rounded-xl bg-mist p-3 text-sm">
          <dl className="space-y-1">{rows.filter(([, v]) => v).map(([k, v]) => <div key={k} className="grid grid-cols-[8rem_minmax(0,1fr)] gap-2"><dt className="text-ink-700">{k}</dt><dd className="font-semibold break-words">{v}</dd></div>)}</dl>
          {item.photo && <div className="mt-2 flex items-center gap-3"><PhotoThumb kind="mercancia" /><p className="text-xs text-ink-700">Foto de referencia de ejemplo</p></div>}
        </div>
      </details>
    </li>
  );
}

function BlockView({ block, goods, pack, open, onOpen }: { block: Block; goods: Goods; pack: VisitPackage; open: boolean; onOpen: (id: string) => void }) {
  const joint = block.level === "conjunta";
  const own = block.docs.map((d) => d.id);
  const doc = joint ? undefined : pack.documents.find((d) => d.kind === block.level && d.number === block.number) ?? pack.documents.find((d) => d.kind === "orden");
  const single = goods.kind === "recogida";
  const others = single ? [] : (["factura", "pedido", "albaran"] as DocLevel[]).filter((l) => l !== block.level && !joint).map((l) => `${levelName[l]} ${[...new Set(block.docs.map((d) => d.refs[l]))].join(", ")}`);
  const list = (
    <>
      {others.length > 0 && <p className="text-sm text-ink-700">{others.join(" · ")}</p>}
      {block.docs.filter((d) => d.instructions).map((d) => <p key={d.id} className="mt-2 rounded-xl bg-brand-50 p-3 text-sm"><b>Instrucciones{block.docs.length > 1 ? ` (${d.refs.factura})` : ""}:</b> {d.instructions}</p>)}
      {block.docs.filter((d) => d.note).map((d) => <p key={d.id} className="mt-2 text-sm"><b>Observaciones{block.docs.length > 1 ? ` (${d.refs.factura})` : ""}:</b> {d.note}</p>)}
      {block.items.length > 0 ? <ul className="mt-1 divide-y divide-line">{block.items.map((item) => <Product key={item.product} item={item} goods={goods} many={block.docs.length > 1} />)}</ul>
        : <p className="mt-1 text-sm text-ink-700">{goods.amounts.total ? "Tu empresa no enseña el detalle de los productos." : "No constan productos: solo está el documento."}</p>}
      {doc && <button type="button" className={buttonClass("soft", "md", "mt-2 w-full")} onClick={() => onOpen(doc.id)}><FileText className="size-5" aria-hidden="true" /> {doc.origin === "ficha" ? "Ver ficha" : doc.kind === "orden" ? "Ver orden" : `Ver ${levelName[doc.kind as DocLevel].toLowerCase()}`}<span className="sr-only"> {doc.number}</span></button>}
    </>
  );
  if (single) return <div data-block={own.join(" ")}>{list}</div>;
  return (
    <details open={open} data-block={own.join(" ")} className="group/block rounded-xl border border-line px-3 py-1">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 py-1 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1"><span className="block font-extrabold">{joint ? "Todos los productos" : `${levelName[block.level as DocLevel]} ${block.number}`}</span>
          <span className="block text-sm text-ink-700">{block.products > 0 && `${count(block.products, "producto")} · `}{count(block.amounts.total, "unidad", "unidades")}</span></span>
        <Status amounts={block.amounts} kind={goods.kind} />
        <ChevronDown className="size-5 shrink-0 text-brand-600 transition-transform group-open/block:rotate-180" aria-hidden="true" />
      </summary>
      <div className="pb-3">{list}</div>
    </details>
  );
}

/** Con `plain` va dentro de otra tarjeta: sin título propio. */
export function Merchandise({ pack, name, plain }: { pack: VisitPackage; /** De qué visita u orden es, para quien usa lector de pantalla. */ name: string; plain?: boolean }) {
  const { goods, documents } = pack;
  const [layout, setLayout] = useState<Layout>("factura");
  const [openId, setOpenId] = useState<string>();
  const delivery = goods.kind === "entrega";
  const shown = blocks(goods, layout);
  const cells: [string, number][] = [["facturas", countRefs(goods, "factura")], ["pedidos", countRefs(goods, "pedido")], ["albaranes", countRefs(goods, "albaran")], ["productos distintos", goods.products], ["unidades", goods.amounts.total]];
  const one: Record<string, string> = { facturas: "factura", pedidos: "pedido", albaranes: "albarán", "productos distintos": "producto", unidades: "unidad" };
  return (
    <section aria-label={`Mercancía de ${name}`} data-tour="mercancia" className={plain ? "space-y-3" : "space-y-3 rounded-2xl bg-white p-4 shadow-card sm:p-5"}>
      {!plain && <div className="flex items-center justify-between gap-2"><h3 className="text-lg font-extrabold tracking-tight">Mercancía y documentos</h3><InfoTip id="comun.consulta" /></div>}
      {delivery && (
        <dl className="grid grid-cols-6 gap-2 text-center">
          {cells.map(([k, n], i) => <div key={k} className={`flex flex-col-reverse justify-end rounded-xl bg-mist p-2 ${i < 3 ? "col-span-2" : "col-span-3"}`}><dt className="text-xs">{n === 1 ? one[k] : k}</dt><dd className="text-xl font-extrabold tabular-nums">{n}</dd></div>)}
        </dl>
      )}
      {goods.amounts.total > 0 && (delivery || goods.amounts.pending < goods.amounts.total) && <p className="text-sm font-semibold">{amountsText(goods.amounts, goods.kind)}</p>}
      {goods.docs.length > 1 && <Segmented label={`Ver la mercancía de ${name}`} value={layout} onChange={setLayout} options={[{ id: "factura", label: "Facturas" }, { id: "pedido", label: "Pedidos" }, { id: "albaran", label: "Albaranes" }, { id: "conjunta", label: "Todo" }]} />}
      <div className="space-y-2">{shown.map((block) => <BlockView key={block.id} block={block} goods={goods} pack={pack} open={goods.docs.length <= 3} onOpen={setOpenId} />)}</div>
      {documents.length > 1 && (
        <button type="button" data-tour="documentos" className={buttonClass("outline", "md", "w-full")} onClick={() => setOpenId(documents[0].id)}><FileText className="size-5" aria-hidden="true" /> Ver los {count(documents.length, "documento")}<span className="sr-only"> de {name}</span></button>
      )}
      <p className="text-xs text-ink-700">Mirar la mercancía o un documento no confirma ni cambia nada.</p>
      <DocumentViewer documents={documents} openId={openId} download={pack.download} onOpen={setOpenId} onClose={() => setOpenId(undefined)} />
    </section>
  );
}

/** Acceso a la mercancía desde mitad de un registro, sin perder lo que se ha escrito. */
export function MerchandiseButton({ pack, name }: { pack: VisitPackage; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={buttonClass("soft", "md", "w-full")} onClick={() => setOpen(true)}><PackageSearch className="size-5" aria-hidden="true" /> Ver productos y documentos</button>
      <Sheet open={open} onClose={() => setOpen(false)} title={name}><Merchandise pack={pack} name={name} /></Sheet>
    </>
  );
}
