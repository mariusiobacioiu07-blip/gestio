"use client";

import { count, coverText } from "@/features/common/text";
import { Check, Scale } from "lucide-react";
import { Fragment, useState } from "react";
import { PhotoThumb, Signature } from "@/components/demo/Evidence";
import { SignedCopy } from "@/components/demo/Signing";
import { Badge, Choice, Field, inputClass, Panel } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { useRemembered } from "@/features/common/drafts";
import { outcomes, rejectReasons } from "@/features/deliveries/config";
import { discrepanciesOf, isOpen } from "@/features/deliveries/discrepancies";
import { nowIso, resolveDiscrepancy, shopOf, time, workerName } from "@/features/deliveries/logic";
import { useDeliveries } from "@/features/deliveries/store";
import type { Discrepancy, Resolution, Stop } from "@/features/deliveries/types";

export function DiscrepanciesSection() {
  const { server } = useDeliveries();
  const all = discrepanciesOf(server);
  const open = all.filter(({ item }) => isOpen(item));
  const closed = all.filter(({ item }) => !isOpen(item));
  return (
    <div className="space-y-4">
      {!open.length && (
        <Panel title="Sin discrepancias pendientes">
          <p className="text-sm text-ink-700">Aparecen cuando dos personas registran la misma entrega con resultados distintos. Para probarlo: confirma una factura en un móvil, abre la misma entrega en el otro, pulsa «Añadir mi registro» y elige otro resultado.</p>
        </Panel>
      )}
      {open.map(({ stop, item }) => <DiscrepancyCard key={item.id} stop={stop} item={item} />)}
      {closed.length > 0 && <h2 className="pt-2 text-lg font-extrabold">Resueltas</h2>}
      {closed.map(({ stop, item }) => <DiscrepancyCard key={item.id} stop={stop} item={item} />)}
    </div>
  );
}

function Comparison({ stop, item }: { stop: Stop; item: Discrepancy }) {
  const { server } = useDeliveries();
  const doc = stop.docs.find((d) => d.id === item.docId)!;
  const text = (v?: string) => v?.trim() || "—";
  const rows: { label: string; key: boolean; cell: (r: Resolution) => React.ReactNode; value: (r: Resolution) => string }[] = [
    { label: "Resultado", key: true, value: (r) => `${outcomes[r.outcome]}${r.reason ? `: ${r.reason}` : ""}`, cell: (r) => <b>{outcomes[r.outcome]}{r.reason ? `: ${r.reason}` : ""}</b> },
    ...doc.lines.map((line) => {
      const value = (r: Resolution) => {
        const l = r.lines.find((x) => x.lineId === line.id);
        return l ? `${count(l.delivered, "entregada")}, ${count(l.rejected, "rechazada")}${l.rejected && l.reason ? ` (${rejectReasons[l.reason].toLowerCase()})` : ""}` : "—";
      };
      return { label: `${line.qty} × ${line.name}`, key: true, value, cell: value };
    }),
    { label: "Receptor", key: false, value: (r) => text(r.evidence.receiver), cell: (r) => text(r.evidence.receiver) },
    { label: "Observaciones", key: false, value: (r) => text(r.evidence.notes), cell: (r) => <>{text(r.evidence.notes)}{r.lines.filter((l) => l.note).map((l) => <span key={l.lineId} className="block">{l.note}</span>)}</> },
    { label: "Fotografías", key: false, value: () => "", cell: (r) => (r.evidence.photos.length || r.lines.some((l) => l.photo) ? <span className="flex flex-wrap gap-1">{r.evidence.photos.map((p, i) => <PhotoThumb key={i} kind={p} />)}{r.lines.filter((l) => l.photo).map((l) => <PhotoThumb key={l.lineId} kind="mercancia" />)}</span> : "—") },
    { label: "Firma", key: false, value: () => "", cell: (r) => (r.evidence.signature ? <><Signature value={r.evidence.signature} /><span className="block text-xs">{coverText(r.evidence.covers)}</span>{r.evidence.signed && <SignedCopy text={r.evidence.signed} />}</> : "—") },
    { label: "Coinciden", key: false, value: () => "", cell: (r) => r.extras?.map((x) => workerName(server, x.by)).join(", ") || "Nadie más" },
  ];
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`Comparación de ${doc.invoiceRef}`}>
      <table className={`w-full table-fixed text-left text-sm [&_svg]:max-w-full ${item.versions.length > 2 ? "min-w-[34rem]" : ""}`}>
        <thead>
          <tr>
            <th className="hidden w-40 py-2 pr-2 font-semibold text-ink-500 sm:table-cell">Dato</th>
            {item.versions.map((v, i) => (
              <th key={i} className="py-2 pr-2 align-bottom">
                {workerName(server, v.by)}<span className="block text-xs font-normal text-ink-500">{v.evidence.noTime ? "Sin hora" : time(v.at)}</span>
                {item.chosen !== undefined && <Badge tone={item.chosen === i ? "green" : "neutral"}>{item.chosen === i ? "Validada" : "Descartada"}</Badge>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const differs = row.key && new Set(item.versions.map(row.value)).size > 1;
            return (
              <Fragment key={row.label}>
                {/* En el móvil el nombre del dato va encima, para ver las versiones a la vez. */}
                <tr className={`border-t border-line sm:hidden ${differs ? "bg-amber-50" : ""}`}>
                  <th colSpan={item.versions.length} className="pt-2 font-semibold text-ink-500">{row.label}{differs && <span className="text-xs text-amber-900"> · Distinto</span>}</th>
                </tr>
                <tr className={`align-top sm:border-t sm:border-line ${differs ? "bg-amber-50" : ""}`}>
                  <th scope="row" className="hidden py-2 pr-2 font-semibold text-ink-500 sm:table-cell">{row.label}{differs && <span className="block text-xs text-amber-900">Distinto</span>}</th>
                  {item.versions.map((v, i) => <td key={i} className="pt-1 pr-2 pb-2 break-words sm:pt-2">{row.cell(v)}</td>)}
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function DiscrepancyCard({ stop, item }: { stop: Stop; item: Discrepancy }) {
  const { server, config, office } = useDeliveries();
  const [chosen, setChosen] = useState<number>();
  const [by, setBy] = useRemembered("quien-decide", "");
  const [reason, setReason] = useState("");
  const doc = stop.docs.find((d) => d.id === item.docId)!;
  const open = isOpen(item);
  return (
    <Panel title={`${shopOf(server, stop).name} · ${doc.invoiceRef}`} action={<Badge tone={open ? "red" : "green"}>{open ? "Discrepancia abierta" : "Resuelta"}</Badge>}>
      {open && <p className="mb-2 text-sm text-ink-700">Hasta decidir, sus unidades no cuentan en las estadísticas, sus devoluciones no se pueden recibir y sus envíos están bloqueados.</p>}
      <Comparison stop={stop} item={item} />
      {open && (
        <form className="mt-3 space-y-3 rounded-xl bg-mist p-3" onSubmit={(e) => {
          e.preventDefault();
          if (chosen === undefined) return;
          office((d) => resolveDiscrepancy(d, config, { stopId: stop.id, id: item.id, chosen, by, reason }, nowIso(d.today)));
        }}>
          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="mb-2 font-bold">¿Qué versión es la correcta?</legend>
            {item.versions.map((v, i) => <Choice key={i} type="radio" name={item.id} label={`La de ${workerName(server, v.by)}`} hint={outcomes[v.outcome]} checked={chosen === i} onChange={() => setChosen(i)} />)}
          </fieldset>
          <Field label="Responsable que decide">
            <select required className={inputClass} value={by} onChange={(e) => setBy(e.target.value)}>
              <option value="">Elige una persona</option>
              {server.managers.map((m) => <option key={m}>{m}</option>)}
            </select>
          </Field>
          <Field label="Motivo de la decisión"><input required className={inputClass} placeholder="Ej.: confirmado por teléfono con el cliente" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <button type="submit" disabled={chosen === undefined || !by || !reason.trim()} className={buttonClass("primary", "md", "w-full disabled:opacity-50")}><Check className="size-5" aria-hidden="true" /> Validar versión</button>
        </form>
      )}
      {!open && <p className="mt-3 rounded-xl bg-green-50 p-3 text-sm text-green-900"><b>{item.resolvedBy}</b> validó la versión de <b>{workerName(server, item.versions[item.chosen!].by)}</b>. Motivo: {item.reason}</p>}
      <details className="mt-2 text-sm" open={!open}>
        <summary className="min-h-10 cursor-pointer py-2 font-semibold text-brand-600">Historial de la discrepancia</summary>
        <ol className="space-y-1">{item.history.map((h, i) => <li key={i}><span className="text-ink-500 tabular-nums">{time(h.at)}</span> · {h.text}</li>)}</ol>
      </details>
    </Panel>
  );
}

export function DiscrepancyBanner({ total, onOpen }: { total: number; onOpen: () => void }) {
  if (!total) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900">
      <span className="flex items-center gap-2"><Scale className="size-5 shrink-0" aria-hidden="true" /> Administración: {count(total, "discrepancia")} por resolver.</span>
      <button type="button" className={buttonClass("primary", "sm")} onClick={onOpen}>Comparar y decidir</button>
    </div>
  );
}
