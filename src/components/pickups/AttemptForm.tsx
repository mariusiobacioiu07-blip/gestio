"use client";

import { count } from "@/features/common/text";
import { Camera, ScanLine } from "lucide-react";
import { useId, useState } from "react";
import { Suggestions } from "@/components/demo/Suggestions";
import { PhotoThumb } from "@/components/demo/Evidence";
import { SignedContent, SignSlot, useSigning, type Signing } from "@/components/demo/Signing";
import { Badge, Choice, Field, inputClass, NumberStepper, Panel, Segmented } from "@/components/demo/ui";
import { MerchandiseButton } from "@/components/goods/Merchandise";
import { orderPackage } from "@/features/goods/documents";
import { Autosaved, Recovered } from "@/components/demo/Autosave";
import { useDraft } from "@/features/common/drafts";
import type { Contents, Seals } from "@/features/common/signing";
import { knownReceivers } from "@/features/deliveries/suggest";
import { pickupRights } from "@/features/goods/goods";
import { buttonClass } from "@/components/ui/Button";
import { checkLabel, failReasons, type PickupConfig, type ProofGroup } from "@/features/pickups/config";
import { amount, conditionsFor, dayText, evaluate, isQuestion, missingProofs, nowIso, proofNames, uid } from "@/features/pickups/logic";
import { emptyPickupEvidence } from "@/features/pickups/seed";
import { usePickupDevice } from "@/features/pickups/store";
import type { Attempt, AttemptEvidence, AttemptLine, FailReason, Order, OrderLine, PickupData } from "@/features/pickups/types";
import { Conditions, productName } from "./parts";

export type AttemptTarget = { order: Order; taskId: string; visitId: string };
export type LineState = { qty: number; serials: string[]; damaged: boolean };

const photoKinds = { foto_mercancia: ["mercancia", "Foto de la mercancía"], foto_sello: ["sello", "Foto del papel sellado"] } as const;

/** Pruebas que pide la empresa para cada resultado, y la excepción razonada si alguna no se puede obtener. */
export function EvidenceFields({ config, group, evidence, set, signing, conditionPhoto, receivers, ownSignature }: { signing: Signing; /** Quién ha firmado antes en esta tienda. */ receivers: string[]; /** La firma que este repartidor ya ha hecho en esta visita. */ ownSignature?: string; config: PickupConfig; group: ProofGroup; evidence: AttemptEvidence; set: (change: Partial<AttemptEvidence>) => void; conditionPhoto?: boolean }) {
  const modes = config.proofs[group];
  const missing = missingProofs(config, group, evidence);
  const [excused, setExcused] = useState(Boolean(evidence.exception));
  const reasons = useId();
  const mark = (id: keyof typeof modes) => (modes[id] === "obligatorio" ? " (obligatorio)" : "");
  const kinds = (["foto_mercancia", "foto_sello"] as const).filter((id) => modes[id] !== "no" || (id === "foto_mercancia" && conditionPhoto));
  return (
    <Panel title="Pruebas">
      <div className="space-y-4" data-tour="pruebas">
        {kinds.length > 0 && (
          <div>
            <div className="flex flex-wrap gap-2">
              {kinds.map((id) => (
                <button key={id} type="button" className={buttonClass("soft", "md")} onClick={() => set({ photos: [...evidence.photos, photoKinds[id][0]] })}>
                  <Camera className="size-5" aria-hidden="true" /> {photoKinds[id][1]}{mark(id)}
                </button>
              ))}
            </div>
            {evidence.photos.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{evidence.photos.map((kind, i) => <PhotoThumb key={i} kind={kind} />)}</div>}
          </div>
        )}
        {modes.receptor !== "no" && <div><Field label={`Nombre de quien firma en el comercio${mark("receptor")}`}><input className={inputClass} value={evidence.receiver ?? ""} onChange={(e) => set({ receiver: e.target.value })} /></Field><Suggestions label="Personas de esta tienda" items={receivers} value={evidence.receiver} onPick={(receiver) => set({ receiver })} /></div>}
        {modes.observaciones !== "no" && <Field label={`Observaciones de la tienda${mark("observaciones")}`}><textarea className={`${inputClass} min-h-20`} value={evidence.shopNotes ?? ""} onChange={(e) => set({ shopNotes: e.target.value })} /></Field>}
        {/* Después del nombre y las observaciones: quien firma tiene que poder leerlo todo antes. */}
        {(modes.firma_repartidor !== "no" || modes.firma_comercio !== "no") && <SignedContent text={signing.contents.repartidor.text} />}
        {modes.firma_repartidor !== "no" && (
          <div role="group" aria-label="Firma del repartidor"><p className="mb-1 text-sm font-semibold">Firma del repartidor{mark("firma_repartidor")}</p><SignSlot signing={signing} id="repartidor" />{ownSignature && !evidence.driverSignature && <><button type="button" className={buttonClass("soft", "sm", "mt-2")} onClick={() => signing.sign("repartidor", ownSignature, true)}>Usar mi firma de esta visita</button><p className="mt-1 text-sm text-ink-500">Con ella confirmas lo que pone en «Qué se firma».</p></>}</div>
        )}
        {modes.firma_comercio !== "no" && (
          <div role="group" aria-label="Firma del comercio"><p className="mb-1 text-sm font-semibold">Firma del comercio{mark("firma_comercio")}</p><SignSlot signing={signing} id="comercio" /></div>
        )}
        <Field label="Nota interna (no aparece en la copia de la tienda)"><input className={inputClass} value={evidence.internalNotes ?? ""} onChange={(e) => set({ internalNotes: e.target.value })} /></Field>
        {missing.length > 0 && (
          <div className="rounded-xl bg-amber-50 p-3">
            <p className="text-sm font-semibold text-amber-900">Falta: {proofNames(missing)}.</p>
            <label className="mt-1 flex min-h-11 items-center gap-2 text-sm font-semibold">
              <input type="checkbox" className="size-5 accent-brand-600" checked={excused} onChange={(e) => { setExcused(e.target.checked); set({ exception: e.target.checked ? { missing, reason: "" } : undefined }); }} />
              No se puede obtener
            </label>
            {excused && (
              <>
                <Field label="Por qué falta">
                  <input className={inputClass} list={reasons} value={evidence.exception?.reason ?? ""} onChange={(e) => set({ exception: { missing, reason: e.target.value } })} />
                </Field>
                <datalist id={reasons}><option value="Comercio cerrado" /><option value="Se niega a firmar" /><option value="No tienen sello" /></datalist>
                <p className="mt-1 text-sm text-ink-700">Puedes terminar. La oficina lo revisará; no se crea ninguna firma.</p>
              </>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}

/** Lo que ya se sabe para no volver a escribirlo: quién firma en la tienda y la firma propia de esta misma visita. */
export function known(view: PickupData, target: { order: Order; visitId: string }, member: string) {
  const { order, visitId } = target;
  const attempts = view.orders.flatMap((o) => (o.shopId === order.shopId ? o.attempts : []));
  return {
    receivers: knownReceivers(view.deliveries, order.shopId, [...attempts.map((a) => ({ name: a.evidence.receiver, at: a.at })), { name: order.contact, at: "" }]),
    // Solo la del propio repartidor y solo en esta visita. La del comercio se pide siempre.
    ownSignature: attempts.filter((a) => a.visitId === visitId && a.by === member && a.evidence.driverSignature).at(-1)?.evidence.driverSignature,
  };
}

/* ---------- Qué firma cada parte ---------- */

export const signerNames = (id: string) => (id === "comercio" ? "la firma del comercio" : "la firma del repartidor");
/** Lo que se lleva de una orden, con sus comprobaciones. La nota interna, las fotos y las excepciones no se firman. */
export function pickedContent(order: Order, lines: AttemptLine[], checks: Record<string, string>): string[] {
  return [
    ...order.lines.map((l) => { const x = lines.find((n) => n.lineId === l.id); return `${order.code}: ${[`${amount(x?.qty ?? 0, l.measure)} · ${l.product}`, x?.qty && x.serials.length && `serie ${x.serials.join(", ")}`, x?.qty && x.damaged && "con daños"].filter(Boolean).join(", ")}`; }),
    ...Object.entries(checks).filter(([, v]) => v.trim()).map(([id, v]) => `${order.code}, ${checkLabel(id).toLowerCase()}: ${v === "si" ? "sí" : v}`),
  ];
}
/** Las dos partes leen lo mismo. El nombre de quien firma en la tienda solo identifica a la tienda. */
export function pickupContents(config: PickupConfig, group: ProofGroup, facts: string[], evidence: AttemptEvidence): Contents {
  const modes = config.proofs[group];
  const text = [...facts, ...(modes.observaciones !== "no" && evidence.shopNotes?.trim() ? [`Observaciones de la tienda: ${evidence.shopNotes.trim()}`] : []), ...(evidence.suggestedDate ? [`No volver antes del ${dayText(evidence.suggestedDate)}`] : [])];
  return { repartidor: { text }, comercio: { text, who: modes.receptor !== "no" ? evidence.receiver : undefined } };
}
/** Las pruebas con las firmas que siguen valiendo y la copia de lo firmado. */
export function sealed(evidence: AttemptEvidence, signing: Signing): AttemptEvidence {
  const [driver, shop] = [signing.valid("repartidor"), signing.valid("comercio")];
  return { ...evidence, driverSignature: driver?.image, shopSignature: shop?.image, signed: (shop ?? driver)?.text, driverAgain: driver?.again };
}

export const proofProblems = (config: PickupConfig, group: ProofGroup, evidence: AttemptEvidence) => {
  const missing = missingProofs(config, group, evidence);
  return missing.length && !evidence.exception?.reason.trim() ? [`Pruebas: ${proofNames(missing)}`] : [];
};
/** La excepción solo cuenta lo que de verdad sigue faltando al guardar. */
export function finalEvidence(config: PickupConfig, group: ProofGroup, evidence: AttemptEvidence): AttemptEvidence {
  const missing = missingProofs(config, group, evidence);
  return { ...evidence, exception: missing.length ? { missing, reason: evidence.exception!.reason.trim() } : undefined };
}

export function Problems({ list }: { list: string[] }) {
  if (!list.length) return null;
  return <div className="rounded-xl bg-mist p-3 text-sm" role="status"><p className="font-bold">Antes de guardar:</p><ul className="list-disc pl-5">{list.map((p) => <li key={p}>{p}</li>)}</ul></div>;
}

/** Qué unidades se llevan: cantidad, serie y daños. */
export function LineFields({ order, line, state, set, needSerial, showModel, read, onTyping }: { showModel: boolean; /** Series del primer registro: esas unidades ya no figuran en la tienda. */ read: string[]; onTyping: (on: boolean) => void; order: Order; line: OrderLine; state: LineState; set: (change: Partial<LineState>) => void; needSerial: boolean }) {
  const available = order.units.filter((u) => u.lineId === line.id && u.state === "tienda");
  const max = Math.max(available.length, state.qty);
  const known = [...available.map((u) => u.serial).filter((s): s is string => Boolean(s)), ...read];
  const next = known.find((s) => !state.serials.some((x) => x.trim().toUpperCase() === s.toUpperCase()));
  return (
    <li className="space-y-2 rounded-xl border border-line p-3">
      <p className="font-bold">{line.product}{line.model && showModel && <span className="font-normal text-ink-500"> · {line.model}</span>}</p>
      {max > 1 ? <NumberStepper label={`Cantidad de ${line.product}`} value={state.qty} max={max} onChange={(qty) => set({ qty, serials: state.serials.slice(0, qty) })} /> : <p className="text-sm">{amount(1, line.measure)}</p>}
      {line.serial && state.qty > 0 && (
        <div className="space-y-2">
          {Array.from({ length: state.qty }, (_, i) => (
            <Field key={i} label={`Número de serie ${i + 1}${needSerial ? "" : " (opcional)"}`}>
              <input className={inputClass} autoCapitalize="characters" onFocus={() => onTyping(true)} onBlur={() => onTyping(false)} value={state.serials[i] ?? ""} onChange={(e) => set({ serials: Array.from({ length: state.qty }, (__, n) => (n === i ? e.target.value : (state.serials[n] ?? ""))) })} />
            </Field>
          ))}
          <button type="button" className={buttonClass("soft", "sm")} disabled={!next || state.serials.filter((s) => s?.trim()).length >= state.qty}
            onClick={() => { const list = Array.from({ length: state.qty }, (_, n) => state.serials[n] ?? ""); list[list.findIndex((s) => !s.trim())] = next!; set({ serials: list }); }}>
            <ScanLine className="size-4" aria-hidden="true" /> Escanear serie (simulado)
          </button>
        </div>
      )}
      <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-5 accent-brand-600" checked={state.damaged} onChange={(e) => set({ damaged: e.target.checked })} /> Tiene daños visibles</label>
    </li>
  );
}

export function PickForm({ target, member, onDone, onFail }: { target: AttemptTarget; member: string; onDone: (attempt?: Attempt) => void; onFail: () => void }) {
  const { view, config, enqueue } = usePickupDevice();
  const { order } = target;
  const shopUnits = (id: string) => order.units.filter((u) => u.lineId === id && u.state === "tienda").length;
  // Al añadir un segundo registro, la mercancía ya no figura en la tienda: se parte de lo que dijo el primero.
  const before = order.attempts.find((a) => a.taskId === target.taskId);
  const draft = useDraft<{ lines: Record<string, LineState>; checks: Record<string, string>; evidence: AttemptEvidence; seals: Seals }>(`recogida|${order.id}|${member}|${view.today}|${order.attempts.length}`, () => ({
    lines: Object.fromEntries(order.lines.map((l) => [l.id, { qty: shopUnits(l.id) + (before?.lines.find((x) => x.lineId === l.id)?.qty ?? 0), serials: [], damaged: false }])), checks: {}, evidence: emptyPickupEvidence(), seals: {},
  }));
  const { lines, checks } = draft.value;
  const recordOf = (from: typeof lines): AttemptLine[] => order.lines.map((l) => ({ lineId: l.id, qty: from[l.id].qty, serials: from[l.id].serials.filter((s) => s?.trim()), damaged: from[l.id].damaged }));
  const signing = useSigning({ value: draft.value, set: draft.set, name: signerNames, contents: (d) => pickupContents(config, "retirada", pickedContent(order, recordOf(d.lines), d.checks), d.evidence) });
  const evidence = sealed(draft.value.evidence, signing);
  const setLines = (next: typeof lines) => signing.change((d) => ({ ...d, lines: next }));
  const setChecks = (next: typeof checks) => signing.change((d) => ({ ...d, checks: next }));
  const setEvidence = (change: (current: AttemptEvidence) => AttemptEvidence) => signing.change((d) => ({ ...d, evidence: change(d.evidence) }));
  const conditions = conditionsFor(config, order).filter((c) => c.mode !== "informativo");
  const record = recordOf(lines);
  const total = record.reduce((n, l) => n + l.qty, 0);
  const pending = order.units.filter((u) => u.state === "tienda").length;
  const [typing, setTyping] = useState(false);
  const { breaches, missing } = evaluate(config, order, record, checks, evidence, typing);
  const readBefore = (lineId: string) => before ? [...new Set([...(before.lines.find((l) => l.lineId === lineId)?.serials ?? []), ...order.units.filter((u) => u.lineId === lineId && u.attemptId === before.id).flatMap((u) => u.serial ?? [])])] : [];
  const blocked = breaches.length > 0 && config.onBreach !== "incidencia";
  const waiting = view.requests.find((r) => r.kind === "condicion" && r.orderId === order.id && ["pendiente", "informacion"].includes(r.status));
  const denied = view.requests.find((r) => r.kind === "condicion" && r.orderId === order.id && r.status === "rechazada" && r.checkId === breaches[0]?.id);
  const problems = [...missing, ...(total ? [] : ["Indica al menos una unidad"]), ...proofProblems(config, "retirada", evidence), ...(evidence.photos.length || !record.some((l) => l.qty && l.damaged) ? [] : ["Una foto de los daños"])];

  const save = () => {
    const attempt: Attempt = {
      id: uid("int"), orderId: order.id, taskId: target.taskId, visitId: target.visitId, at: nowIso(view.today), by: member, outcome: total < pending ? "parcial" : "completa",
      lines: record, checks, evidence: finalEvidence(config, "retirada", evidence), unitIds: [],
    };
    enqueue({ type: "attempt", attempts: [attempt], label: `Recogida ${order.code} · ${total} de ${Math.max(pending, total)}` });
    draft.clear();
    onDone(attempt);
  };
  return (
    <>
      {signing.dialog}
      <Recovered draft={draft} />
      <div className="space-y-3" data-tour="comprobaciones">
        <MerchandiseButton pack={orderPackage(view, config, order, "trabajador")} name={order.code} />
        <Panel title={`Recoger ${order.code}`}>
          <p className="mb-2 text-sm text-ink-500">{productName(order)} · destino: {order.destination.name}</p>
          {order.instructions && <p className="mb-2 rounded-xl bg-brand-50 p-3 text-sm">{order.instructions}</p>}
          <Conditions config={config} order={order} />
        </Panel>
        {conditions.some((c) => isQuestion(c.id) || c.id === "codigo") && (
          <Panel title="Comprobaciones">
            <ul className="space-y-3">
              {conditions.filter((c) => isQuestion(c.id)).map((c) => (
                <li key={c.id}>
                  <p className="mb-1 font-semibold">{c.label}{c.mode === "opcional" && <span className="font-normal text-ink-500"> (opcional)</span>}</p>
                  <Segmented label={c.label} value={checks[c.id] ?? ""} onChange={(value) => setChecks({ ...checks, [c.id]: value })} options={[{ id: "si", label: "Sí, cumple" }, { id: "no", label: "No cumple" }]} />
                </li>
              ))}
              {conditions.some((c) => c.id === "codigo") && <li><Field label="Código de devolución que presenta la tienda"><input className={inputClass} value={checks.codigo ?? ""} onChange={(e) => setChecks({ ...checks, codigo: e.target.value })} /></Field></li>}
            </ul>
          </Panel>
        )}
      </div>
      {breaches.length > 0 && (
        <div role="alert" className="space-y-2 rounded-2xl bg-red-50 p-4 text-sm text-red-900">
          <p className="font-bold">No cumple: {breaches.map((b) => b.label.toLowerCase()).join(", ")}.</p>
          {config.onBreach === "incidencia" && <p>Puedes recogerlo. Se abrirá una incidencia.</p>}
          {config.onBreach === "bloquear" && <p>No se puede recoger. Justifica la visita y la orden seguirá abierta.</p>}
          {config.onBreach === "autorizar" && (waiting ? <p>Autorización pedida. Mientras llega puedes continuar la jornada.</p> : denied ? <p>La oficina no lo ha autorizado. Justifica la visita.</p> : (
            <>
              <p>Hace falta que la oficina lo autorice.</p>
              <button type="button" className={buttonClass("primary", "md", "w-full")} onClick={() => {
                const line = order.lines[0];
                enqueue({ type: "request", label: `Pedir permiso · ${order.code}`, request: {
                  id: uid("per"), kind: "condicion", orderId: order.id, checkId: breaches[0].id, shopId: order.shopId, visitId: target.visitId, product: productName(order), model: line.model, qty: total, measure: line.measure, serial: line.serial,
                  reason: `no cumple «${breaches[0].label.toLowerCase()}»`, photo: evidence.photos.length > 0, by: member, at: nowIso(view.today), status: "pendiente", messages: [],
                } });
              }}>Pedir autorización</button>
            </>
          ))}
          {blocked && <button type="button" className={buttonClass("outline", "md", "w-full")} onClick={onFail}>No se ha podido recoger</button>}
        </div>
      )}
      {/* Sigue a la vista aunque algo no cumpla: aquí se corrige una serie mal leída. */}
          <Panel title="Qué te llevas">
            <ul className="space-y-2" data-tour="cantidades">
              {order.lines.map((l) => <LineFields read={readBefore(l.id)} onTyping={setTyping} showModel={pickupRights(config, order, "trabajador").has("modelos")} key={l.id} order={order} line={l} state={lines[l.id]} needSerial={conditions.some((c) => c.id === "serie" && c.mode === "obligatorio")} set={(change) => setLines({ ...lines, [l.id]: { ...lines[l.id], ...change } })} />)}
            </ul>
            {total > 0 && total < pending && <p className="mt-2 text-sm font-semibold">Recogida parcial: {count(pending - total, "seguirá pendiente", "seguirán pendientes")} en la tienda.</p>}
          </Panel>
      {!blocked && (
        <>
          <EvidenceFields {...known(view, target, member)} config={config} group="retirada" signing={signing} evidence={evidence} set={(change) => setEvidence((e) => ({ ...e, ...change }))} conditionPhoto={conditions.some((c) => c.id === "foto") || record.some((l) => l.damaged)} />
          <Problems list={problems} />
          <Autosaved draft={draft} pending="Hasta que guardes la recogida, sigue pendiente." />
          <button type="button" data-tour="guardar" className={buttonClass("primary", "lg", "w-full disabled:opacity-50")} disabled={problems.length > 0} onClick={save}>Guardar recogida</button>
        </>
      )}
      <button type="button" data-tour="volver-movil" className={buttonClass("outline", "md", "w-full")} onClick={() => onDone()}>{draft.kept ? "Volver y seguir después" : "Volver sin guardar"}</button>
    </>
  );
}

export function FailForm({ target, member, onDone }: { target: AttemptTarget; member: string; onDone: (attempt?: Attempt) => void }) {
  const { view, config, enqueue } = usePickupDevice();
  const { order } = target;
  const draft = useDraft<{ reason?: FailReason; detail: string; evidence: AttemptEvidence; seals: Seals }>(`no-recogida|${order.id}|${member}|${view.today}|${order.attempts.length}`, () => ({ detail: "", evidence: emptyPickupEvidence(), seals: {} }));
  const { reason, detail } = draft.value;
  const signing = useSigning({ value: draft.value, set: draft.set, name: signerNames, contents: (d) => pickupContents(config, "sin_retirada", [`${order.code}: no se retira nada`, ...(d.reason ? [`Motivo: ${failReasons[d.reason]}${d.detail.trim() ? `. ${d.detail.trim()}` : ""}`] : d.detail.trim() ? [d.detail.trim()] : [])], d.evidence) });
  const evidence = sealed(draft.value.evidence, signing);
  const setReason = (next: FailReason) => signing.change((d) => ({ ...d, reason: next }));
  const setDetail = (next: string) => signing.change((d) => ({ ...d, detail: next }));
  const setEvidence = (change: (current: AttemptEvidence) => AttemptEvidence) => signing.change((d) => ({ ...d, evidence: change(d.evidence) }));
  const needsDetail = reason === "otro" || reason === "condiciones" || reason === "anulacion";
  const problems = [...(reason ? [] : ["Elige el motivo"]), ...(needsDetail && !detail.trim() ? ["Explica qué ha pasado"] : []), ...proofProblems(config, "sin_retirada", evidence)];
  const save = () => {
    const attempt: Attempt = {
      id: uid("int"), orderId: order.id, taskId: target.taskId, visitId: target.visitId, at: nowIso(view.today), by: member, outcome: "no_recogida", reason, detail: detail.trim() || undefined, lines: [],
      checks: reason === "embalaje" ? { embalaje: "no" } : {}, evidence: finalEvidence(config, "sin_retirada", evidence), unitIds: [],
    };
    enqueue({ type: "attempt", attempts: [attempt], label: `No recogido ${order.code}` });
    draft.clear();
    onDone(attempt);
  };
  return (
    <>
      {signing.dialog}
      <Recovered draft={draft} />
      <MerchandiseButton pack={orderPackage(view, config, order, "trabajador")} name={order.code} />
      <Panel title={`No se ha podido recoger ${order.code}`}>
        <p className="mb-3 text-sm text-ink-500">Se cierra la tarea de hoy. La orden sigue abierta con el mismo número.</p>
        <fieldset className="space-y-2" data-tour="motivos">
          <legend className="mb-1 font-bold">Motivo</legend>
          {(Object.keys(failReasons) as FailReason[]).map((id) => <Choice key={id} type="radio" name={`motivo-${order.id}-${member}`} label={failReasons[id]} hint={id === "anulacion" ? "La oficina decide. Mientras tanto no se programan más visitas." : undefined} checked={reason === id} onChange={() => setReason(id)} />)}
        </fieldset>
        <div className="mt-3 space-y-3">
          <Field label={`Detalle${needsDetail ? "" : " (opcional)"}`}><textarea className={`${inputClass} min-h-20`} value={detail} onChange={(e) => setDetail(e.target.value)} /></Field>
          <Field label="Fecha que sugiere la tienda (opcional)"><input type="date" className={inputClass} min={view.today} value={evidence.suggestedDate ?? ""} onChange={(e) => setEvidence((v) => ({ ...v, suggestedDate: e.target.value || undefined }))} /></Field>
        </div>
      </Panel>
      <EvidenceFields {...known(view, target, member)} config={config} group="sin_retirada" signing={signing} evidence={evidence} set={(change) => setEvidence((e) => ({ ...e, ...change }))} />
      <Problems list={problems} />
      <Autosaved draft={draft} pending="Hasta que guardes la visita, sigue pendiente." />
      <button type="button" data-tour="guardar" className={buttonClass("primary", "lg", "w-full disabled:opacity-50")} disabled={problems.length > 0} onClick={save}>Guardar visita</button>
      <button type="button" data-tour="volver-movil" className={buttonClass("outline", "md", "w-full")} onClick={() => onDone()}>{draft.kept ? "Volver y seguir después" : "Volver sin guardar"}</button>
      {reason === "cerrado" && <Badge tone="amber">Si está cerrado, marca que la firma no se puede obtener</Badge>}
    </>
  );
}
