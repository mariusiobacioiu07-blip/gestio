"use client";

import { Camera, Check, MapPin, ScanLine } from "lucide-react";
import { useState } from "react";
import { PhotoThumb, SignaturePad } from "@/components/demo/Evidence";
import { Badge, Choice, Field, inputClass, NumberStepper, Panel, Segmented } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { failedOutcomes, groupOf, outcomes, rejectReasons, requirements, type ControlDetail, type RequirementId } from "@/features/deliveries/config";
import { hasRecordBy } from "@/features/deliveries/discrepancies";
import { docAmount, effectiveRequirements, missingRequirements, nowIso, outcomeFromLines, shopOf, uid, workerName } from "@/features/deliveries/logic";
import { emptyEvidence } from "@/features/deliveries/seed";
import { MerchandiseButton } from "@/components/goods/Merchandise";
import { deliveryPackage } from "@/features/goods/documents";
import { deliveryRights } from "@/features/goods/goods";
import { useDevice } from "@/features/deliveries/store";
import type { Evidence, Line, LineResult, Outcome, PhotoKind, RejectReason, Stop } from "@/features/deliveries/types";

type LineState = { rejected: number; counted: number; checked: boolean; reason?: RejectReason; note?: string; photo?: boolean; seen: boolean; condition?: LineResult["condition"] };
const blank: LineState = { rejected: 0, counted: 0, checked: false, seen: false };

function ReasonSelect({ value, onChange, label }: { value?: RejectReason; onChange: (v: RejectReason) => void; label: string }) {
  return (
    <select className={inputClass} aria-label={label} value={value ?? ""} onChange={(e) => onChange(e.target.value as RejectReason)}>
      <option value="" disabled>Elige el motivo</option>
      {Object.entries(rejectReasons).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
    </select>
  );
}

export function ConfirmFlow({ stop, docIds, actorId, onDone }: { stop: Stop; docIds: string[]; actorId: string; onDone: (saved: boolean) => void }) {
  const { view, config, enqueue } = useDevice();
  const docs = stop.docs.filter((d) => docIds.includes(d.id) && !hasRecordBy(stop, d.id, actorId));
  const earlier = docs.map((d) => stop.resolutions[d.id]).filter(Boolean);
  const seen = deliveryRights(config, "trabajador");
  const lines = docs.flatMap((d) => d.lines);
  const shop = shopOf(view, stop);
  const [reviewed, setReviewed] = useState<string[]>([]);
  const [withTime, setWithTime] = useState(true);
  const [outcome, setOutcome] = useState<Outcome>("completa");
  const [reason, setReason] = useState("");
  const [allReason, setAllReason] = useState<RejectReason>();
  const [state, setState] = useState<Record<string, LineState>>({});
  const [evidence, setEvidence] = useState<Evidence>(emptyEvidence);
  const get = (id: string) => state[id] ?? blank;
  const patch = (id: string, change: Partial<LineState>) => setState((s) => ({ ...s, [id]: { ...(s[id] ?? blank), ...change } }));
  const note = (change: Partial<Evidence>) => setEvidence((e) => ({ ...e, ...change }));
  const photo = (kind: PhotoKind) => setEvidence((e) => ({ ...e, photos: [...e.photos, kind] }));

  const group = groupOf(outcome);
  const own = outcome === "otro" && config.customOutcomes.includes(reason);
  const detailed = config.confirmLevel !== "general";
  const has = (id: ControlDetail) => detailed && config.control.includes(id);
  const delivered = (line: Line) => (group === "fallida" || outcome === "rechazada" ? 0 : line.qty - (outcome === "parcial" ? get(line.id).rejected : 0));
  const amount = docs.reduce((n, d) => n + docAmount(d), 0);
  const rejectedLines = outcome === "parcial" ? lines.filter((l) => get(l.id).rejected > 0) : [];
  const { modes, reasons } = effectiveRequirements(config, outcome, amount, shop.sector, {
    rejected: rejectedLines.length > 0,
    damaged: rejectedLines.some((l) => get(l.id).reason === "danado") || lines.some((l) => delivered(l) > 0 && get(l.id).condition === "desperfecto") || (outcome === "rechazada" && allReason === "danado"),
  });
  // Si una regla depende de la foto de la factura, se ofrece aunque no sea un requisito.
  if (group !== "fallida" && modes.foto_factura === "no" && config.rules.some((r) => r.active && r.trigger === "foto_factura")) modes.foto_factura = "opcional";
  const scanIds = lines.filter((l) => delivered(l) > 0).map((l) => l.id);

  const problems: string[] = missingRequirements(config, modes, evidence, scanIds).map((id) => requirements.find((r) => r.id === id)!.label);
  if (outcome === "parcial") {
    if (!lines.some((l) => get(l.id).rejected > 0)) problems.push("Indica al menos una unidad rechazada");
    if (lines.some((l) => get(l.id).rejected > 0 && !get(l.id).reason)) problems.push("Motivo de cada rechazo");
  }
  if (outcome === "rechazada" && !allReason) problems.push("Motivo del rechazo");
  if (outcome === "otro" && !reason.trim()) problems.push("Describe el motivo");
  if (config.confirmLevel === "establecimiento" && group !== "fallida")
    for (const doc of docs.filter((d) => !reviewed.includes(d.id))) problems.push(`Revisar ${doc.invoiceRef}`);
  for (const line of lines.filter((l) => delivered(l) > 0)) {
    const s = get(line.id);
    if (has("producto") && !has("cantidades") && !s.checked) problems.push(`Marcar: ${line.name}`);
    if (has("cantidades") && s.counted !== delivered(line)) problems.push(`Contar: ${line.name} (${delivered(line)})`);
    if (has("visual") && !s.seen) problems.push(`Comprobar a la vista: ${line.name}`);
    if (has("estado") && !s.condition) problems.push(`Estado: ${line.name}`);
    if (has("estado") && s.condition === "desperfecto" && !s.note?.trim()) problems.push(`Describe el desperfecto: ${line.name}`);
    if (has("barras") && !evidence.scannedLines.includes(line.id)) problems.push(`Escanear: ${line.name}`);
    if (has("serie") && line.serial && !evidence.serials[line.id]) problems.push(`Nº de serie: ${line.name}`);
  }

  function submit() {
    const at = nowIso(view.today);
    const batch = uid("lote");
    const record: Evidence = { ...evidence, noTime: modes.fecha_hora === "no" || (modes.fecha_hora === "opcional" && !withTime) };
    enqueue({
      type: "resolve",
      stopId: stop.id,
      label: `${outcomes[outcome]} · ${shop.name}`,
      resolutions: docs.map((doc) => {
        const results: LineResult[] = doc.lines.map((line) => {
          const done = delivered(line);
          const rejected = group === "parcial" ? line.qty - done : 0;
          const s = get(line.id);
          return { lineId: line.id, delivered: done, rejected, reason: rejected ? (outcome === "rechazada" ? allReason : s.reason) : undefined, note: s.note, photo: s.photo, condition: done > 0 ? s.condition : undefined };
        });
        return { docId: doc.id, batch, outcome: doc.lines.length ? outcomeFromLines(doc, results, outcome) : outcome, reason: reason.trim() || undefined, lines: results, by: actorId, at, evidence: record };
      }),
    });
    onDone(true);
  }

  if (!docs.length) {
    return (
      <div className="space-y-3">
        <p role="status" className="rounded-xl bg-amber-50 p-3 font-semibold text-amber-900">Ya has registrado estos documentos.</p>
        <button type="button" className={buttonClass("primary", "lg", "w-full")} onClick={() => onDone(false)}>Volver</button>
      </div>
    );
  }

  const requirement = (id: RequirementId, children: React.ReactNode) =>
    modes[id] === "no" ? null : (
      <div key={id} className="py-3">
        <p className="mb-2 flex flex-wrap items-center gap-2 font-bold">
          {requirements.find((r) => r.id === id)!.label}
          <Badge tone={modes[id] === "obligatorio" ? "amber" : "neutral"}>{modes[id] === "obligatorio" ? "Obligatorio" : "Opcional"}</Badge>
        </p>
        {children}
      </div>
    );
  const action = (done: boolean, text: string, onClick: () => void, Icon = Camera) => (
    <button type="button" onClick={onClick} className={buttonClass(done ? "outline" : "soft", "md", "w-full")}>
      {done ? <Check className="size-5 text-ok" aria-hidden="true" /> : <Icon className="size-5" aria-hidden="true" />}
      {text}
    </button>
  );
  const photos = (kind: PhotoKind, id: RequirementId) =>
    requirement(id, (
      <>
        {action(evidence.photos.includes(kind), evidence.photos.includes(kind) ? "Foto hecha · hacer otra" : "Hacer foto (simulada)", () => photo(kind))}
        <div className="mt-2 flex flex-wrap gap-2">{evidence.photos.filter((p) => p === kind).map((p, i) => <PhotoThumb key={i} kind={p} />)}</div>
      </>
    ));

  return (
    <div className="space-y-3">
      {/* El compañero puede haberlo registrado antes o mientras esta pantalla estaba abierta. */}
      {earlier.length > 0 && (
        <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
          {workerName(view, earlier[0].by)} ya lo ha registrado. Si coincide, se añadirán tus pruebas sin sumar cantidades. Si no, decidirá administración.
        </p>
      )}
      <p className="text-sm text-ink-500">{docs.map((d) => d.invoiceRef).join(" · ")}</p>
      <MerchandiseButton pack={deliveryPackage(view, config, stop, "trabajador")} name={shop.name} />
      <div data-tour="resultado"><Panel>
        <Field label="Resultado de la entrega">
          <select className={`${inputClass} min-h-13 font-bold`} value={own ? `otro:${reason}` : outcome} onChange={(e) => {
            const [next, label = ""] = e.target.value.split(/:(.*)/);
            setOutcome(next as Outcome);
            setReason(label);
            setEvidence(emptyEvidence());
            setState({});
          }}>
            {(["completa", "parcial", "rechazada"] as Outcome[]).map((o) => <option key={o} value={o}>{outcomes[o]}</option>)}
            <optgroup label="No realizada">
              {failedOutcomes.map((o) => <option key={o} value={o}>{outcomes[o]}</option>)}
              {config.customOutcomes.map((label) => <option key={label} value={`otro:${label}`}>{label}</option>)}
            </optgroup>
          </select>
        </Field>
        {outcome === "rechazada" && <div className="mt-3"><ReasonSelect label="Motivo del rechazo" value={allReason} onChange={setAllReason} /></div>}
        {group === "fallida" && !own && (
          <div className="mt-3"><Field label={outcome === "otro" ? "Motivo" : "Detalle (opcional)"}><input className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} /></Field></div>
        )}
      </Panel></div>

      {config.confirmLevel === "establecimiento" && group !== "fallida" && (
        <Panel title="Documentos de este establecimiento">
          <div className="space-y-2">
            {docs.map((doc) => (
              <Choice key={doc.id} label={`He revisado ${doc.invoiceRef}`} hint={doc.lines.map((l) => `${l.qty} × ${l.name}`).join(", ")}
                checked={reviewed.includes(doc.id)} onChange={(on) => setReviewed(on ? [...reviewed, doc.id] : reviewed.filter((id) => id !== doc.id))} />
            ))}
          </div>
        </Panel>
      )}

      {/* La entrega parcial siempre pide los productos: hay que saber qué se rechaza. */}
      {(detailed || outcome === "parcial") && group !== "fallida" && outcome !== "rechazada" && lines.length > 0 && (
        <Panel title="Productos" action={config.confirmAll && outcome === "completa" && (has("producto") || has("cantidades") || has("visual")) ? (
          <button type="button" className={buttonClass("soft", "sm")} onClick={() => setState(Object.fromEntries(lines.map((l) => [l.id, { ...get(l.id), checked: true, seen: true, counted: l.qty }])))}>Confirmar todos</button>
        ) : undefined}>
          <ul className="divide-y divide-line">
            {lines.map((line) => {
              const s = get(line.id);
              return (
                <li key={line.id} className="space-y-2 py-3">
                  <p className="font-semibold">{line.qty} × {line.name} <span className="text-sm font-normal text-ink-500">{seen.has("referencias") && line.ref}</span></p>
                  {outcome === "parcial" && (
                    <>
                      <div className="flex items-center justify-between gap-2"><span className="text-sm">Unidades rechazadas</span><NumberStepper label={`Rechazadas de ${line.name}`} value={s.rejected} max={line.qty} onChange={(rejected) => patch(line.id, { rejected, counted: 0 })} /></div>
                      {s.rejected > 0 && (
                        <div className="space-y-2 rounded-xl bg-red-50 p-2">
                          <ReasonSelect label={`Motivo del rechazo de ${line.name}`} value={s.reason} onChange={(r) => patch(line.id, { reason: r })} />
                          <input className={inputClass} aria-label={`Observaciones de ${line.name}`} placeholder="Observaciones" value={s.note ?? ""} onChange={(e) => patch(line.id, { note: e.target.value })} />
                          {action(Boolean(s.photo), s.photo ? "Foto del producto añadida" : "Foto del producto (simulada)", () => patch(line.id, { photo: true }))}
                        </div>
                      )}
                    </>
                  )}
                  {delivered(line) > 0 && (
                    <>
                      {has("producto") && !has("cantidades") && <Choice label="Entregado" checked={s.checked} onChange={(checked) => patch(line.id, { checked })} />}
                      {has("visual") && (
                        <div className="flex items-center gap-3">
                          <span className="grid w-20 shrink-0 overflow-hidden rounded-lg" aria-hidden="true"><PhotoThumb kind="mercancia" /></span>
                          <div className="min-w-0 flex-1"><Choice label="Es el producto correcto" checked={s.seen} onChange={(seen) => patch(line.id, { seen })} /></div>
                        </div>
                      )}
                      {has("cantidades") && <div className="flex items-center justify-between gap-2"><span className="text-sm">Unidades contadas</span><NumberStepper label={`Contadas de ${line.name}`} value={s.counted} max={delivered(line)} onChange={(counted) => patch(line.id, { counted })} /></div>}
                      {has("estado") && (
                        <div className="space-y-2">
                          <Segmented label={`Estado de ${line.name}`} value={s.condition ?? ""} onChange={(condition) => patch(line.id, { condition: condition as "bueno" })} options={[{ id: "bueno", label: "Buen estado" }, { id: "desperfecto", label: "Con desperfecto" }]} />
                          {s.condition === "desperfecto" && (
                            <>
                              <input className={inputClass} aria-label={`Desperfecto de ${line.name}`} placeholder="Qué desperfecto tiene" value={s.note ?? ""} onChange={(e) => patch(line.id, { note: e.target.value })} />
                              {action(Boolean(s.photo), s.photo ? "Foto del desperfecto añadida" : "Foto del desperfecto (simulada)", () => patch(line.id, { photo: true }))}
                            </>
                          )}
                        </div>
                      )}
                      {has("barras") && action(evidence.scannedLines.includes(line.id), evidence.scannedLines.includes(line.id) ? "Código verificado" : "Escanear código", () => note({ scannedLines: [...evidence.scannedLines, line.id] }), ScanLine)}
                      {has("serie") && line.serial && action(Boolean(evidence.serials[line.id]), evidence.serials[line.id] ?? "Escanear nº de serie", () => note({ serials: { ...evidence.serials, [line.id]: line.serials?.join(", ") ?? `SN-DEMO-${line.id.toUpperCase()}` } }), ScanLine)}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      <div data-tour="comprobantes"><Panel title="Comprobantes">
        {reasons.map((r) => <p key={r} className="rounded-lg bg-amber-50 p-2 text-sm font-semibold text-amber-900">{r}</p>)}
        <div className="divide-y divide-line">
          {photos("albaran", "foto_albaran")}
          {photos("factura", "foto_factura")}
          {photos("mercancia", "foto_mercancia")}
          {requirement("varias_fotos", action(evidence.photos.length >= 2, `Añadir foto (${evidence.photos.length})`, () => photo("extra")))}
          {requirement("escaneo_productos", action(scanIds.every((id) => evidence.scannedLines.includes(id)), "Escanear productos", () => note({ scannedLines: scanIds }), ScanLine))}
          {requirement("escaneo_documentos", action(Boolean(evidence.docScanned), evidence.docScanned ? "Documento escaneado" : "Escanear documento", () => note({ docScanned: true }), ScanLine))}
          {requirement("reconocimiento", evidence.recognized ? (
            <p role="status" className="rounded-lg bg-green-50 p-2 text-sm font-semibold text-green-900">Asociado a {evidence.recognized}</p>
          ) : (
            <div className="space-y-2 rounded-lg bg-amber-50 p-2">
              <p className="text-sm">Se ha leído «{docs[0].invoiceRef}» con poca seguridad.</p>
              {action(false, "Confirmar documento", () => note({ recognized: docs[0].invoiceRef }), ScanLine)}
            </div>
          ))}
          {requirement("firma", <SignaturePad value={evidence.signature} onChange={(signature) => note({ signature })} />)}
          {requirement("receptor", <input className={inputClass} aria-label="Nombre del receptor" placeholder="Nombre de quien recibe" value={evidence.receiver ?? ""} onChange={(e) => note({ receiver: e.target.value })} />)}
          {requirement("pin", <Field label="PIN del cliente (ejemplo: 1234)"><input className={inputClass} inputMode="numeric" maxLength={4} value={evidence.pin ?? ""} onChange={(e) => note({ pin: e.target.value })} /></Field>)}
          {requirement("ubicacion", action(Boolean(evidence.location), evidence.location ? "Ubicación autorizada" : "Comprobar ubicación (simulada)", () => note({ location: true }), MapPin))}
          {requirement("observaciones", <textarea className={`${inputClass} min-h-20`} aria-label="Observaciones" value={evidence.notes ?? ""} onChange={(e) => note({ notes: e.target.value })} />)}
          {requirement("campos", (
            <div className="space-y-2">
              {config.customFields.map((f) => <Field key={f} label={f}><input className={inputClass} value={evidence.custom[f] ?? ""} onChange={(e) => note({ custom: { ...evidence.custom, [f]: e.target.value } })} /></Field>)}
            </div>
          ))}
          {requirement("fecha_hora", modes.fecha_hora === "obligatorio"
            ? <p className="text-sm text-ink-500">Se registran automáticamente al confirmar.</p>
            : <Choice label="Incluir la fecha y hora" checked={withTime} onChange={setWithTime} />)}
        </div>
      </Panel></div>

      {problems.length > 0 && (
        <div role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-bold">Falta para poder confirmar:</p>
          <ul className="list-disc pl-5">{problems.map((p, i) => <li key={`${p}-${i}`}>{p}</li>)}</ul>
        </div>
      )}
      <button type="button" data-tour="guardar" disabled={problems.length > 0} onClick={submit} className={buttonClass("primary", "lg", "w-full disabled:opacity-40")}>
        <Check className="size-6" aria-hidden="true" /> {group === "fallida" ? "Registrar resultado" : "Confirmar entrega"}
      </button>
    </div>
  );
}
