"use client";

import { Printer } from "lucide-react";
import { coverText, listed } from "@/features/common/text";
import { useState } from "react";
import { PhotoThumb, Signature } from "@/components/demo/Evidence";
import { SignedCopy } from "@/components/demo/Signing";
import { Badge, Segmented } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { checkLabel, receiptChannels, type PickupConfig, type ReceiptChannel } from "@/features/pickups/config";
import { attemptFiles, attemptTitle, picksGoods, receipt } from "@/features/pickups/files";
import { amount, dayText, personName, proofNames, time } from "@/features/pickups/logic";
import type { Attempt, Order, PickupData } from "@/features/pickups/types";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex flex-wrap justify-between gap-x-3 border-b border-line py-1.5"><dt className="text-ink-500">{label}</dt><dd className="font-semibold">{children}</dd></div>;
}

type Copy = ReturnType<typeof receipt>;
const Goods = ({ lines }: { lines: Copy["lines"] }) => (
  <ul className="mt-1 space-y-1">
    {lines.map((l) => (
      <li key={l.product}>{amount(l.qty, l.measure)} · {l.product}{l.model && ` (${l.model})`}{l.serials.length > 0 && <span className="block text-ink-500">Serie: {l.serials.join(", ")}</span>}{l.damaged && <span className="block font-semibold text-amber-800">Se retira con daños visibles</span>}</li>
    ))}
  </ul>
);
const Signatures = ({ r }: { r: Copy }) => (
  <>
    <div className="mt-3 flex flex-wrap gap-4">
      {r.driverSignature && <figure><Signature value={r.driverSignature} /><figcaption className="text-xs text-ink-500">Firma del repartidor{r.driverAgain && ": la misma que ya hizo en esta visita"}</figcaption></figure>}
      {r.shopSignature && <figure><Signature value={r.shopSignature} /><figcaption className="text-xs text-ink-500">Firma del comercio{r.receiver && ` · ${r.receiver}`}</figcaption></figure>}
      {r.stamped && <PhotoThumb kind="sello" />}
    </div>
    {r.exception && <p className="mt-2 rounded-lg bg-amber-50 p-2"><b>Nota del repartidor, fuera de lo firmado.</b> Sin {proofNames(r.exception.missing)}: {r.exception.reason}</p>}
    {r.corrected && <p className="mt-2 rounded-lg bg-amber-50 p-2">Se conserva como se firmó. La oficina revisa la cantidad aparte.</p>}
    {r.covers && <p className="mt-2 rounded-lg bg-brand-50 p-2 font-semibold">{coverText(r.covers)}.</p>}
  </>
);

/** Copia para la tienda. Con retirada acredita la mercancía; sin ella, solo la visita. */
export function ReceiptPaper({ data, order, attempt }: { data: PickupData; order: Order; attempt: Attempt }) {
  const r = receipt(data, order, attempt);
  const goods = picksGoods(attempt);
  return (
    <article aria-label={r.title} className="rounded-lg border border-line bg-white p-4 text-sm shadow-card">
      <p className="text-xs font-bold tracking-wide text-ink-500 uppercase">Documento de ejemplo, sin validez</p>
      <h2 className="mt-1 text-lg font-extrabold">{r.title}</h2>
      <dl className="mt-2">
        <Row label="Orden">{r.code}</Row>
        <Row label="Referencia">{r.externalRef || "—"}</Row>
        <Row label="Fecha y hora">{dayText(r.at)} · {time(r.at)}</Row>
        <Row label="Establecimiento">{r.shop}</Row>
        <Row label="Dirección">{r.address}</Row>
        <Row label="Repartidor">{r.worker}</Row>
      </dl>
      {goods ? (
        <>
          <p className="mt-3 font-bold">Mercancía retirada</p>
          <Goods lines={r.lines} />
        </>
      ) : (
        <p className="mt-3 rounded-lg bg-mist p-2"><b>No se ha retirado ninguna mercancía.</b><br />Motivo: {r.reason}{r.detail && `. ${r.detail}`}</p>
      )}
      {r.notes && <p className="mt-2"><b>Observaciones de la tienda:</b> {r.notes}</p>}
      {r.suggestedDate && <p className="mt-2"><b>Fecha sugerida por la tienda:</b> {dayText(r.suggestedDate)}</p>}
      <Signatures r={r} />
    </article>
  );
}

const done: Record<ReceiptChannel, string> = {
  papel: "Impresión simulada: no se ha enviado nada a ninguna impresora.",
  qr: "Código de ejemplo: al leerlo no se abre nada.",
  pdf: "PDF simulado: no se ha descargado ningún archivo.",
  correo: "Se envía sola al sincronizar (simulado). Su estado está en Empresa, sección Envíos.",
  whatsapp: "Se envía sola al sincronizar (simulado). Su estado está en Empresa, sección Envíos.",
};
const buttons: Record<ReceiptChannel, string> = { papel: "Imprimir", qr: "Mostrar QR", pdf: "Descargar PDF", correo: "Correo", whatsapp: "WhatsApp" };

function DemoQr() {
  return (
    <svg viewBox="0 0 11 11" role="img" aria-label="Código QR de ejemplo" className="mt-2 size-32 rounded-lg border border-line bg-white p-2">
      {Array.from({ length: 121 }, (_, i) => [i % 11, Math.floor(i / 11)]).filter(([x, y]) => {
        const corner = (cx: number, cy: number) => x >= cx && x < cx + 3 && y >= cy && y < cy + 3 && !(x === cx + 1 && y === cy + 1);
        return corner(0, 0) || corner(8, 0) || corner(0, 8) || (x * 7 + y * 5 + x * y) % 3 === 0;
      }).map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />)}
    </svg>
  );
}

/** Formas de dar la copia a la tienda que ha elegido la empresa. */
function CopyButtons({ config }: { config: PickupConfig }) {
  const [used, setUsed] = useState<ReceiptChannel>();
  return config.receipts.length > 0 ? (
    <div>
      <p className="mb-1 text-sm font-semibold">Entregar la copia (simulado)</p>
      <div className="flex flex-wrap gap-2">
        {receiptChannels.filter((c) => config.receipts.includes(c.id)).map((c) => (
          <button key={c.id} type="button" className={buttonClass("soft", "sm")} onClick={() => setUsed(c.id)}>{c.id === "papel" && <Printer className="size-4" aria-hidden="true" />}{buttons[c.id]}</button>
        ))}
      </div>
      {used && <p role="status" className="mt-2 text-sm text-ink-700">{done[used]}</p>}
      {used === "qr" && <DemoQr />}
    </div>
  ) : <p className="text-sm text-ink-500">La empresa no ha elegido ningún canal para entregar la copia.</p>;
}

/** Un solo papel para varias recogidas guardadas a la vez. Cada una conserva además su justificante. */
export function JointReceipt({ data, config, records }: { data: PickupData; config: PickupConfig; records: { order: Order; attempt: Attempt }[] }) {
  const list = records.map(({ order, attempt }) => ({ order, attempt, r: receipt(data, order, attempt) }));
  const { r } = list[0];
  return (
    <div className="space-y-3">
      <article aria-label="Justificante conjunto de recogida" className="rounded-lg border border-line bg-white p-4 text-sm shadow-card">
        <p className="text-xs font-bold tracking-wide text-ink-500 uppercase">Documento de ejemplo, sin validez</p>
        <h2 className="mt-1 text-lg font-extrabold">Justificante conjunto de recogida</h2>
        <dl className="mt-2">
          <Row label="Órdenes">{listed(list.map((x) => x.r.code))}</Row>
          <Row label="Fecha y hora">{dayText(r.at)} · {time(r.at)}</Row>
          <Row label="Establecimiento">{r.shop}</Row>
          <Row label="Repartidor">{r.worker}</Row>
        </dl>
        {list.map(({ order, attempt, r: own }) => (
          <section key={order.id} className="mt-3">
            <h3 className="font-bold">{own.code}{own.externalRef && ` · ${own.externalRef}`}{attempt.outcome === "parcial" && " · parcial"}</h3>
            <Goods lines={own.lines} />
          </section>
        ))}
        {r.notes && <p className="mt-2"><b>Observaciones de la tienda:</b> {r.notes}</p>}
        <Signatures r={r} />
      </article>
      <CopyButtons config={config} />
      <details className="rounded-2xl bg-white p-3 shadow-card">
        <summary className="flex min-h-11 cursor-pointer items-center font-bold">Justificante de cada orden</summary>
        <div className="space-y-3 pt-2">{list.map(({ order, attempt }) => <ReceiptPaper key={order.id} data={data} order={order} attempt={attempt} />)}</div>
      </details>
    </div>
  );
}

/** Documentos de un intento: la copia de la tienda y, para la empresa, el expediente completo. */
export function AttemptDocuments({ data, config, order, attempt, internal }: { data: PickupData; config: PickupConfig; order: Order; attempt: Attempt; internal: boolean }) {
  const [view, setView] = useState<"tienda" | "interno">("tienda");
  const records = [attempt, ...(attempt.extras ?? [])];
  return (
    <div className="space-y-3">
      {internal && <Segmented label="Documento" value={view} onChange={setView} options={[{ id: "tienda", label: "Copia de la tienda" }, { id: "interno", label: "Expediente interno" }]} />}
      {view === "tienda" ? (
        <>
          <ReceiptPaper data={data} order={order} attempt={attempt} />
          <CopyButtons config={config} />
        </>
      ) : (
        <div className="space-y-3 text-sm">
          <p><b>{attemptTitle(attempt)}</b> · {dayText(attempt.at)} {time(attempt.at)}</p>
          {records.map((r, i) => (
            <div key={r.id} className="rounded-xl bg-white p-3 shadow-card">
              <p className="font-bold">{personName(data, r.by)}{i > 0 && <> <Badge>Registro adicional: no suma cantidades</Badge></>}</p>
              {Object.entries(r.checks).filter(([, v]) => v).map(([id, value]) => <p key={id}>{checkLabel(id)}: {value === "si" ? "sí" : value}</p>)}
              {r.detail && <p>Detalle: {r.detail}</p>}
              {r.evidence.shopNotes && <p>Observaciones de la tienda: {r.evidence.shopNotes}</p>}
              {r.evidence.internalNotes && <p className="rounded-lg bg-amber-50 p-2">Nota interna, no sale en la copia de la tienda: {r.evidence.internalNotes}</p>}
              <div className="mt-2 flex flex-wrap gap-3">
                {r.evidence.photos.map((kind, n) => <PhotoThumb key={n} kind={kind} />)}
                {r.evidence.driverSignature && <Signature value={r.evidence.driverSignature} />}
                {r.evidence.shopSignature && <Signature value={r.evidence.shopSignature} />}
              </div>
              {r.evidence.signed && <SignedCopy text={r.evidence.signed} />}
              {r.evidence.exception && <p className="mt-2 rounded-lg bg-amber-50 p-2">Falta {proofNames(r.evidence.exception.missing)}. Motivo: {r.evidence.exception.reason}</p>}
            </div>
          ))}
          <div>
            <p className="font-bold">Archivos del expediente</p>
            <ul className="mt-1 space-y-1 rounded-xl bg-mist p-2 text-xs break-all">{records.flatMap((r, i) => attemptFiles(data, config, order, r).filter((f) => !i || /firma|\.jpg/.test(f))).map((f) => <li key={f}>{f}</li>)}</ul>
          </div>
        </div>
      )}
    </div>
  );
}
