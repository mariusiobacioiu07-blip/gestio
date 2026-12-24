"use client";

import { Camera, Check, MapPin, ScanLine } from "lucide-react";
import { count } from "@/features/common/text";
import { PhotoThumb } from "@/components/demo/Evidence";
import { SignedContent, SignSlot, useSigning } from "@/components/demo/Signing";
import { Badge, Choice, Field, inputClass, NumberStepper, Panel, Segmented } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { failedOutcomes, groupOf, outcomes, rejectReasons, requirements, type ControlDetail, type RequirementId, usualNotes } from "@/features/deliveries/config";
import { hasRecordBy } from "@/features/deliveries/discrepancies";
import { docAmount, docRef, refWord, effectiveRequirements, missingRequirements, nowIso, outcomeFromLines, shopOf, uid, workerName } from "@/features/deliveries/logic";
import { emptyEvidence } from "@/features/deliveries/seed";
import { attemptNo } from "@/features/deliveries/custody";
import { knownReceivers } from "@/features/deliveries/suggest";
import { useDraft } from "@/features/common/drafts";
import type { Content, Contents, Seals } from "@/features/common/signing";
import { Autosaved, Recovered } from "@/components/demo/Autosave";
import { Suggestions } from "@/components/demo/Suggestions";
import { MerchandiseButton } from "@/components/goods/Merchandise";
import { deliveryPackage } from "@/features/goods/documents";
import { deliveryRights } from "@/features/goods/goods";
import { useDevice } from "@/features/deliveries/store";
import type { Doc, Evidence, Line, LineResult, Outcome, PhotoKind, RejectReason, Stop } from "@/features/deliveries/types";

type LineState = { rejected: number; counted: number; checked: boolean; reason?: RejectReason; note?: string; photo?: boolean; seen: boolean; condition?: LineResult["condition"] };
const blank: LineState = { rejected: 0, counted: 0, checked: false, seen: false };
type Draft = { reviewed: string[]; withTime: boolean; outcome: Outcome; reason: string; allReason?: RejectReason; state: Record<string, LineState>; evidence: Evidence; /** Una firma para todo o, si la empresa no admite una conjunta, una por documento. */ seals: Seals; /** Los productos correctos se han confirmado de una vez. */ joint: boolean };
const newDraft = (): Draft => ({ reviewed: [], withTime: true, outcome: "completa", reason: "", state: {}, evidence: emptyEvidence(), seals: {}, joint: false });
const photoFor: Partial<Record<PhotoKind, RequirementId>> = { albaran: "foto_albaran", factura: "foto_factura", mercancia: "foto_mercancia", extra: "varias_fotos" };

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
  const word = refWord(config.confirmLevel);
  const receivers = knownReceivers(view, shop.id);
  const draft = useDraft<Draft>(`entrega|${stop.id}|${actorId}|${view.today}|${docIds.join()}|${docIds.map((id) => attemptNo(stop, id)).join()}`, newDraft);
  const { reviewed, withTime, outcome, reason, allReason, state, evidence, joint } = draft.value;
  // Confirmadas de una vez, las unidades siguen a lo que se rechace; en cuanto se cuenta una a mano, mandan las manuales.
  const ok = (d: Draft, s: LineState, line: Line): LineState => ({ ...s, checked: true, seen: true, counted: line.qty - (d.outcome === "parcial" ? s.rejected : 0) });
  const getOf = (d: Draft, id: string) => { const s = d.state[id] ?? blank; return d.joint ? ok(d, s, lines.find((l) => l.id === id)!) : s; };
  const get = (id: string) => getOf(draft.value, id);
  const deliveredOf = (d: Draft, line: Line) => (groupOf(d.outcome) === "fallida" || d.outcome === "rechazada" ? 0 : line.qty - (d.outcome === "parcial" ? getOf(d, line.id).rejected : 0));
  const amount = docs.reduce((n, d) => n + docAmount(d), 0);
  const requirementsOf = (d: Draft) => {
    const rejectedLines = d.outcome === "parcial" ? lines.filter((l) => getOf(d, l.id).rejected > 0) : [];
    return effectiveRequirements(config, d.outcome, amount, shop.sector, {
      rejected: rejectedLines.length > 0,
      damaged: rejectedLines.some((l) => getOf(d, l.id).reason === "danado") || lines.some((l) => deliveredOf(d, l) > 0 && getOf(d, l.id).condition === "desperfecto") || (d.outcome === "rechazada" && d.allReason === "danado"),
    });
  };

  // Qué cubre cada firma. Con varios documentos se dice siempre y queda escrito en el registro.
  const signRef = (doc: Doc) => docRef(doc, config.confirmLevel);
  const signRefs = [...new Set(docs.map(signRef))];
  const apart = !config.jointSign && signRefs.length > 1;
  /** Lo que lee quien firma: resultado, documentos, productos, cantidades, series, desperfectos y observaciones. Fotos, recuentos y ubicación no. */
  const contentOf = (d: Draft, of: Doc[]): Content => {
    const failed = groupOf(d.outcome) === "fallida";
    const { modes } = requirementsOf(d);
    const why = failed ? d.reason.trim() : d.outcome === "rechazada" && d.allReason ? rejectReasons[d.allReason] : "";
    const units = (doc: Doc) => count(doc.lines.reduce((n, l) => n + l.qty, 0), "unidad", "unidades");
    const detail = seen.has("productos") || config.confirmLevel !== "general" || d.outcome === "parcial";
    return {
      text: [
        `${outcomes[d.outcome]}${why ? `: ${why}` : ""}`,
        ...of.flatMap((doc) => failed || !detail || !doc.lines.length ? [`${doc.invoiceRef}${doc.lines.length ? `: ${units(doc)}${failed || d.outcome === "rechazada" ? " sin entregar" : ""}` : ""}`] : doc.lines.map((line) => {
          const s = getOf(d, line.id);
          const done = deliveredOf(d, line);
          const rejected = line.qty - done;
          const extra = [
            rejected > 0 && done > 0 && `se ${done === 1 ? "queda" : "quedan"} ${done}`,
            rejected > 0 && `${count(rejected, "rechazada")}${d.outcome === "parcial" && s.reason ? ` (${rejectReasons[s.reason].toLowerCase()})` : ""}`,
            done > 0 && s.condition === "desperfecto" && "con desperfecto",
            d.outcome !== "rechazada" && (rejected > 0 || s.condition === "desperfecto") && s.note?.trim(),
            done > 0 && d.evidence.serials[line.id] && `serie ${d.evidence.serials[line.id]}`,
          ].filter(Boolean);
          return `${doc.invoiceRef}: ${line.qty} × ${line.name}${extra.length ? `. ${extra.join(", ")}` : ""}`;
        })),
        ...(modes.observaciones !== "no" && d.evidence.notes?.trim() ? [`Observaciones: ${d.evidence.notes.trim()}`] : []),
      ],
      who: modes.receptor !== "no" ? d.evidence.receiver : undefined,
    };
  };
  const contents = (d: Draft): Contents => (apart ? Object.fromEntries(signRefs.map((r) => [r, contentOf(d, docs.filter((doc) => signRef(doc) === r))])) : { todas: contentOf(d, docs) });
  const signing = useSigning({ value: draft.value, set: draft.set, contents, name: (id) => (id === "todas" ? "la firma" : `la firma de ${id}`) });
  const update = (change: Partial<Draft>) => signing.change((d) => ({ ...d, ...change }));
  const patch = (id: string, change: Partial<LineState>) => {
    const manual = joint && ("counted" in change || "checked" in change || "seen" in change);
    signing.change((d) => ({ ...d, joint: d.joint && !manual, state: { ...(manual ? Object.fromEntries(lines.map((l) => [l.id, get(l.id)])) : d.state), [id]: { ...(manual ? get(id) : (d.state[id] ?? blank)), ...change } } }));
  };
  const note = (change: Partial<Evidence>) => signing.change((d) => ({ ...d, evidence: { ...d.evidence, ...change } }));
  const photo = (kind: PhotoKind) => signing.change((d) => ({ ...d, evidence: { ...d.evidence, photos: [...d.evidence.photos, kind] } }));

  const group = groupOf(outcome);
  const own = outcome === "otro" && config.customOutcomes.includes(reason);
  const detailed = config.confirmLevel !== "general";
  const has = (id: ControlDetail) => detailed && config.control.includes(id);
  /** Hay comprobaciones que se pueden dar por buenas de una vez. Estado, códigos, series y pruebas van siempre aparte. */
  const wholesale = has("producto") || has("cantidades") || has("visual");
  const delivered = (line: Line) => deliveredOf(draft.value, line);
  const { modes, reasons } = requirementsOf(draft.value);
  // Si una regla depende de la foto de la factura, se ofrece aunque no sea un requisito.
  if (group !== "fallida" && modes.foto_factura === "no" && config.rules.some((r) => r.active && r.trigger === "foto_factura")) modes.foto_factura = "opcional";
  const signed: Evidence = { ...evidence, signature: apart ? (signRefs.every((r) => signing.valid(r)) ? "todas" : undefined) : signing.valid("todas")?.image };
  const scanIds = lines.filter((l) => delivered(l) > 0).map((l) => l.id);

  const problems: string[] = missingRequirements(config, modes, signed, scanIds).map((id) => apart && id === "firma" ? `Firma de ${signRefs.filter((r) => !signing.valid(r)).join(", ")}` : requirements.find((r) => r.id === id)!.label);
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
    // Cada registro lleva su firma con la copia de lo que se leía al firmar.
    const signature = (doc: Doc) => { const own = modes.firma === "no" ? undefined : signing.valid(apart ? signRef(doc) : "todas"); return { signature: own?.image, signed: own?.text }; };
    const batch = uid("lote");
    // Solo se guarda lo que esta pantalla enseña: una firma tomada antes de cambiar a «Cliente ausente» no acompaña a ese resultado.
    const shown = (id: RequirementId) => modes[id] !== "no";
    const kept: Evidence = {
      ...evidence, photos: evidence.photos.filter((p) => shown("varias_fotos") || !photoFor[p] || shown(photoFor[p])),
      signature: undefined, receiver: shown("receptor") ? evidence.receiver : undefined, pin: shown("pin") ? evidence.pin : undefined, notes: shown("observaciones") ? evidence.notes : undefined, location: shown("ubicacion") ? evidence.location : undefined,
      docScanned: shown("escaneo_documentos") ? evidence.docScanned : undefined, recognized: shown("reconocimiento") ? evidence.recognized : undefined, custom: shown("campos") ? evidence.custom : {},
      scannedLines: evidence.scannedLines.filter((id) => scanIds.includes(id)), serials: Object.fromEntries(Object.entries(evidence.serials).filter(([id]) => scanIds.includes(id))),
    };
    const record: Evidence = { ...kept, noTime: modes.fecha_hora === "no" || (modes.fecha_hora === "opcional" && !withTime) };
    enqueue({
      type: "resolve",
      stopId: stop.id,
      label: `${outcomes[outcome]} · ${shop.name}`,
      resolutions: docs.map((doc) => {
        const results: LineResult[] = doc.lines.map((line) => {
          const done = delivered(line);
          const rejected = group === "parcial" ? line.qty - done : 0;
          const s = get(line.id);
          const told = outcome === "parcial" ? rejected > 0 || s.condition === "desperfecto" : outcome === "completa" && s.condition === "desperfecto";
          return { lineId: line.id, delivered: done, rejected, reason: rejected ? (outcome === "rechazada" ? allReason : s.reason) : undefined, note: told ? s.note : undefined, photo: told ? s.photo : undefined, condition: done > 0 ? s.condition : undefined };
        });
        return { docId: doc.id, batch, outcome: doc.lines.length ? outcomeFromLines(doc, results, outcome) : outcome, reason: group === "fallida" ? reason.trim() || undefined : undefined, lines: results, by: actorId, at, evidence: { ...record, ...signature(doc), covers: signRefs.length > 1 && shown("firma") ? (apart ? [signRef(doc)] : signRefs) : undefined }, joint: (joint && group !== "fallida" && outcome !== "rechazada" && wholesale) || undefined, attempt: attemptNo(stop, doc.id) || undefined };
      }),
    });
    draft.clear();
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
      {signing.dialog}
      {/* El compañero puede haberlo registrado antes o mientras esta pantalla estaba abierta. */}
      {earlier.length > 0 && (
        <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
          {workerName(view, earlier[0].by)} ya lo ha registrado. Si coincide, se añadirán tus pruebas sin sumar cantidades. Si no, decidirá administración.
        </p>
      )}
      <Recovered draft={draft} />
      <p className="text-sm text-ink-500">{docs.map((d) => d.invoiceRef).join(" · ")}</p>
      <MerchandiseButton pack={deliveryPackage(view, config, stop, "trabajador")} name={shop.name} />
      <div data-tour="resultado"><Panel>
        <Field label="Resultado de la entrega">
          <select className={`${inputClass} min-h-13 font-bold`} value={own ? `otro:${reason}` : outcome} onChange={(e) => {
            const [next, label = ""] = e.target.value.split(/:(.*)/);
            // Cambiar el resultado no borra fotos, recuentos ni observaciones. La firma sí: era de otro resultado, y se avisa antes.
            update({ outcome: next as Outcome, reason: label || (own ? "" : reason) });
          }}>
            {(["completa", "parcial", "rechazada"] as Outcome[]).map((o) => <option key={o} value={o}>{outcomes[o]}</option>)}
            <optgroup label="No realizada">
              {failedOutcomes.map((o) => <option key={o} value={o}>{outcomes[o]}</option>)}
              {config.customOutcomes.map((label) => <option key={label} value={`otro:${label}`}>{label}</option>)}
            </optgroup>
          </select>
        </Field>
        {outcome === "rechazada" && <div className="mt-3"><ReasonSelect label="Motivo del rechazo" value={allReason} onChange={(allReason) => update({ allReason })} /></div>}
        {group === "fallida" && !own && (
          <div className="mt-3"><Field label={outcome === "otro" ? "Motivo" : "Detalle (opcional)"}><input className={inputClass} value={reason} onChange={(e) => update({ reason: e.target.value })} /></Field></div>
        )}
      </Panel></div>

      {config.confirmLevel === "establecimiento" && group !== "fallida" && (
        <Panel title="Documentos de este establecimiento">
          <div className="space-y-2">
            {docs.map((doc) => (
              <Choice key={doc.id} label={`He revisado ${doc.invoiceRef}`} hint={doc.lines.map((l) => `${l.qty} × ${l.name}`).join(", ")}
                checked={reviewed.includes(doc.id)} onChange={(on) => update({ reviewed: on ? [...reviewed, doc.id] : reviewed.filter((id) => id !== doc.id) })} />
            ))}
          </div>
        </Panel>
      )}

      {/* La entrega parcial siempre pide los productos: hay que saber qué se rechaza. */}
      {(detailed || outcome === "parcial") && group !== "fallida" && outcome !== "rechazada" && lines.length > 0 && (
        <Panel title="Productos" action={config.confirmAll && outcome === "completa" && wholesale ? (
          <button type="button" className={buttonClass("soft", "sm")} onClick={() => update({ joint: true })}>Confirmar todos</button>
        ) : undefined}>
          <ul className="divide-y divide-line">
            {lines.map((line) => {
              const s = get(line.id);
              return (
                <li key={line.id} className="space-y-2 py-3">
                  <p className="font-semibold">{line.qty} × {line.name} <span className="text-sm font-normal text-ink-500">{seen.has("referencias") && line.ref}</span></p>
                  {outcome === "parcial" && (
                    <>
                      <div className="flex items-center justify-between gap-2"><span className="text-sm">Unidades rechazadas</span><NumberStepper label={`Rechazadas de ${line.name}`} value={s.rejected} max={line.qty} onChange={(rejected) => patch(line.id, joint ? { rejected } : { rejected, counted: 0 })} /></div>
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
          {config.restOk && outcome === "parcial" && wholesale && lines.some((l) => get(l.id).rejected > 0) && lines.some((l) => delivered(l) > 0) && (
            joint
              ? <p role="status" className="rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-900">El resto está confirmado de una vez: {count(lines.reduce((n, l) => n + delivered(l), 0), "unidad", "unidades")}. Si tocas una cantidad, vuelve a ser manual.</p>
              : <button type="button" data-tour="resto-bien" className={buttonClass("primary", "md", "w-full")} onClick={() => update({ joint: true })}><Check className="size-5" aria-hidden="true" /> El resto está bien ({count(lines.reduce((n, l) => n + delivered(l), 0), "unidad", "unidades")})</button>
          )}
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
          {requirement("receptor", <><input className={inputClass} aria-label="Nombre del receptor" placeholder="Nombre de quien recibe" value={evidence.receiver ?? ""} onChange={(e) => note({ receiver: e.target.value })} />
            <Suggestions label="Quién recibió otras veces" items={receivers} value={evidence.receiver} onPick={(receiver) => note({ receiver })} /></>)}
          {requirement("pin", <Field label="PIN del cliente (ejemplo: 1234)"><input className={inputClass} inputMode="numeric" maxLength={4} value={evidence.pin ?? ""} onChange={(e) => note({ pin: e.target.value })} /></Field>)}
          {requirement("ubicacion", action(Boolean(evidence.location), evidence.location ? "Ubicación autorizada" : "Comprobar ubicación (simulada)", () => note({ location: true }), MapPin))}
          {requirement("observaciones", <><textarea className={`${inputClass} min-h-20`} aria-label="Observaciones" value={evidence.notes ?? ""} onChange={(e) => note({ notes: e.target.value })} />
            {!own && <Suggestions label="Frases frecuentes" items={usualNotes[outcome] ?? []} value={evidence.notes} onPick={(notes) => note({ notes })} />}</>)}
          {/* Después del nombre y las observaciones: quien firma tiene que poder leerlo todo antes. */}
          {requirement("firma", apart ? (
            <div className="space-y-3">
              <p className="text-sm text-ink-500">La empresa pide una firma por documento.</p>
              {signRefs.map((r) => <div key={r} role="group" aria-label={`Firma de ${r}`}><p className="mb-1 text-sm font-semibold">{word} {r}</p><SignedContent text={signing.contents[r].text} /><SignSlot signing={signing} id={r} /></div>)}
            </div>
          ) : (
            <>
              {signRefs.length > 1 && <p className="mb-2 rounded-lg bg-brand-50 p-2 text-sm" data-tour="firma-cubre"><b>Una sola firma para {signRefs.length} documentos:</b> {signRefs.join(", ")}. Enséñaselos a quien firma.</p>}
              <SignedContent text={signing.contents.todas.text} />
              <SignSlot signing={signing} id="todas" />
            </>
          ))}
          {requirement("campos", (
            <div className="space-y-2">
              {config.customFields.map((f) => <Field key={f} label={f}><input className={inputClass} value={evidence.custom[f] ?? ""} onChange={(e) => note({ custom: { ...evidence.custom, [f]: e.target.value } })} /></Field>)}
            </div>
          ))}
          {requirement("fecha_hora", modes.fecha_hora === "obligatorio"
            ? <p className="text-sm text-ink-500">Se registran automáticamente al confirmar.</p>
            : <Choice label="Incluir la fecha y hora" checked={withTime} onChange={(withTime) => update({ withTime })} />)}
        </div>
      </Panel></div>

      {problems.length > 0 && (
        <div role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-bold">Falta para poder confirmar:</p>
          <ul className="list-disc pl-5">{problems.map((p, i) => <li key={`${p}-${i}`}>{p}</li>)}</ul>
        </div>
      )}
      {lines.length > 0 && group !== "fallida" && (
        <p data-tour="vas-a-confirmar" className="rounded-xl bg-white p-3 text-sm shadow-card">
          <b>{outcome === "rechazada" ? "Vas a registrar como rechazado" : "Vas a confirmar"}:</b> {count(lines.reduce((n, l) => n + (outcome === "rechazada" ? l.qty : delivered(l)), 0), "unidad", "unidades")} de {count(lines.length, "producto")}, {docs.map((d) => d.invoiceRef).join(", ")}{outcome === "parcial" && <>. Vuelven {count(lines.reduce((n, l) => n + get(l.id).rejected, 0), "unidad", "unidades")}</>}.
        </p>
      )}
      <Autosaved draft={draft} pending="Hasta que confirmes, la entrega sigue pendiente." />
      <button type="button" data-tour="guardar" disabled={problems.length > 0} onClick={submit} className={buttonClass("primary", "lg", "w-full disabled:opacity-40")}>
        <Check className="size-6" aria-hidden="true" /> {group === "fallida" ? "Registrar resultado" : "Confirmar entrega"}
      </button>
    </div>
  );
}
