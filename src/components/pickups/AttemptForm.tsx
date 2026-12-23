"use client";

import { count } from "@/features/common/text";
import { Camera, ScanLine } from "lucide-react";
import { useId, useState } from "react";
import { PhotoThumb, SignaturePad } from "@/components/demo/Evidence";
import { Badge, Choice, Field, inputClass, NumberStepper, Panel, Segmented } from "@/components/demo/ui";
import { MerchandiseButton } from "@/components/goods/Merchandise";
import { orderPackage } from "@/features/goods/documents";
import { pickupRights } from "@/features/goods/goods";
import { buttonClass } from "@/components/ui/Button";
import { failReasons, type PickupConfig, type ProofGroup } from "@/features/pickups/config";
import { amount, conditionsFor, evaluate, isQuestion, missingProofs, nowIso, proofNames, uid } from "@/features/pickups/logic";
import { emptyPickupEvidence } from "@/features/pickups/seed";
import { usePickupDevice } from "@/features/pickups/store";
import type { Attempt, AttemptEvidence, FailReason, Order, OrderLine } from "@/features/pickups/types";
import { Conditions, productName } from "./parts";

export type AttemptTarget = { order: Order; taskId: string; visitId: string };
type LineState = { qty: number; serials: string[]; damaged: boolean };

const photoKinds = { foto_mercancia: ["mercancia", "Foto de la mercancía"], foto_sello: ["sello", "Foto del papel sellado"] } as const;

/** Pruebas que pide la empresa para cada resultado, y la excepción razonada si alguna no se puede obtener. */
function EvidenceFields({ config, group, evidence, set, conditionPhoto }: { config: PickupConfig; group: ProofGroup; evidence: AttemptEvidence; set: (change: Partial<AttemptEvidence>) => void; conditionPhoto?: boolean }) {
  const modes = config.proofs[group];
  const missing = missingProofs(config, group, evidence);
  const [excused, setExcused] = useState(false);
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
        {modes.firma_repartidor !== "no" && (
          <div role="group" aria-label="Firma del repartidor"><p className="mb-1 text-sm font-semibold">Firma del repartidor{mark("firma_repartidor")}</p><SignaturePad value={evidence.driverSignature} onChange={(driverSignature) => set({ driverSignature })} /></div>
        )}
        {modes.receptor !== "no" && <Field label={`Nombre de quien firma en el comercio${mark("receptor")}`}><input className={inputClass} value={evidence.receiver ?? ""} onChange={(e) => set({ receiver: e.target.value })} /></Field>}
        {modes.firma_comercio !== "no" && (
          <div role="group" aria-label="Firma del comercio"><p className="mb-1 text-sm font-semibold">Firma del comercio{mark("firma_comercio")}</p><SignaturePad value={evidence.shopSignature} onChange={(shopSignature) => set({ shopSignature })} /></div>
        )}
        {modes.observaciones !== "no" && <Field label={`Observaciones de la tienda${mark("observaciones")}`}><textarea className={`${inputClass} min-h-20`} value={evidence.shopNotes ?? ""} onChange={(e) => set({ shopNotes: e.target.value })} /></Field>}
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

const proofProblems = (config: PickupConfig, group: ProofGroup, evidence: AttemptEvidence) => {
  const missing = missingProofs(config, group, evidence);
  return missing.length && !evidence.exception?.reason.trim() ? [`Pruebas: ${proofNames(missing)}`] : [];
};
/** La excepción solo cuenta lo que de verdad sigue faltando al guardar. */
function finalEvidence(config: PickupConfig, group: ProofGroup, evidence: AttemptEvidence): AttemptEvidence {
  const missing = missingProofs(config, group, evidence);
  return { ...evidence, exception: missing.length ? { missing, reason: evidence.exception!.reason.trim() } : undefined };
}

function Problems({ list }: { list: string[] }) {
  if (!list.length) return null;
  return <div className="rounded-xl bg-mist p-3 text-sm" role="status"><p className="font-bold">Antes de guardar:</p><ul className="list-disc pl-5">{list.map((p) => <li key={p}>{p}</li>)}</ul></div>;
}

/** Qué unidades se llevan: cantidad, serie y daños. */
function LineFields({ order, line, state, set, needSerial, showModel }: { showModel: boolean; order: Order; line: OrderLine; state: LineState; set: (change: Partial<LineState>) => void; needSerial: boolean }) {
  const available = order.units.filter((u) => u.lineId === line.id && u.state === "tienda");
  const max = Math.max(available.length, state.qty);
  const known = available.map((u) => u.serial).filter((s): s is string => Boolean(s));
  const next = known.find((s) => !state.serials.some((x) => x.trim().toUpperCase() === s.toUpperCase()));
  return (
    <li className="space-y-2 rounded-xl border border-line p-3">
      <p className="font-bold">{line.product}{line.model && showModel && <span className="font-normal text-ink-500"> · {line.model}</span>}</p>
      {max > 1 ? <NumberStepper label={`Cantidad de ${line.product}`} value={state.qty} max={max} onChange={(qty) => set({ qty, serials: state.serials.slice(0, qty) })} /> : <p className="text-sm">{amount(1, line.measure)}</p>}
      {line.serial && state.qty > 0 && (
        <div className="space-y-2">
          {Array.from({ length: state.qty }, (_, i) => (
            <Field key={i} label={`Número de serie ${i + 1}${needSerial ? "" : " (opcional)"}`}>
              <input className={inputClass} autoCapitalize="characters" value={state.serials[i] ?? ""} onChange={(e) => set({ serials: Array.from({ length: state.qty }, (__, n) => (n === i ? e.target.value : (state.serials[n] ?? ""))) })} />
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
  const [lines, setLines] = useState<Record<string, LineState>>(() => Object.fromEntries(order.lines.map((l) => [l.id, { qty: shopUnits(l.id) + (before?.lines.find((x) => x.lineId === l.id)?.qty ?? 0), serials: [], damaged: false }])));
  const [checks, setChecks] = useState<Record<string, string>>({});
  const [evidence, setEvidence] = useState<AttemptEvidence>(emptyPickupEvidence);
  const conditions = conditionsFor(config, order).filter((c) => c.mode !== "informativo");
  const record = order.lines.map((l) => ({ lineId: l.id, qty: lines[l.id].qty, serials: lines[l.id].serials.filter((s) => s?.trim()), damaged: lines[l.id].damaged }));
  const total = record.reduce((n, l) => n + l.qty, 0);
  const pending = order.units.filter((u) => u.state === "tienda").length;
  const { breaches, missing } = evaluate(config, order, record, checks, evidence);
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
    onDone(attempt);
  };
  return (
    <>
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
      {!blocked && (
        <>
          <Panel title="Qué te llevas">
            <ul className="space-y-2" data-tour="cantidades">
              {order.lines.map((l) => <LineFields showModel={pickupRights(config, order, "trabajador").has("modelos")} key={l.id} order={order} line={l} state={lines[l.id]} needSerial={conditions.some((c) => c.id === "serie" && c.mode === "obligatorio")} set={(change) => setLines({ ...lines, [l.id]: { ...lines[l.id], ...change } })} />)}
            </ul>
            {total > 0 && total < pending && <p className="mt-2 text-sm font-semibold">Recogida parcial: {count(pending - total, "seguirá pendiente", "seguirán pendientes")} en la tienda.</p>}
          </Panel>
          <EvidenceFields config={config} group="retirada" evidence={evidence} set={(change) => setEvidence((e) => ({ ...e, ...change }))} conditionPhoto={conditions.some((c) => c.id === "foto") || record.some((l) => l.damaged)} />
          <Problems list={problems} />
          <button type="button" data-tour="guardar" className={buttonClass("primary", "lg", "w-full disabled:opacity-50")} disabled={problems.length > 0} onClick={save}>Guardar recogida</button>
        </>
      )}
      <button type="button" data-tour="volver-movil" className={buttonClass("outline", "md", "w-full")} onClick={() => onDone()}>Volver sin guardar</button>
    </>
  );
}

export function FailForm({ target, member, onDone }: { target: AttemptTarget; member: string; onDone: (attempt?: Attempt) => void }) {
  const { view, config, enqueue } = usePickupDevice();
  const { order } = target;
  const [reason, setReason] = useState<FailReason>();
  const [detail, setDetail] = useState("");
  const [evidence, setEvidence] = useState<AttemptEvidence>(emptyPickupEvidence);
  const needsDetail = reason === "otro" || reason === "condiciones" || reason === "anulacion";
  const problems = [...(reason ? [] : ["Elige el motivo"]), ...(needsDetail && !detail.trim() ? ["Explica qué ha pasado"] : []), ...proofProblems(config, "sin_retirada", evidence)];
  const save = () => {
    const attempt: Attempt = {
      id: uid("int"), orderId: order.id, taskId: target.taskId, visitId: target.visitId, at: nowIso(view.today), by: member, outcome: "no_recogida", reason, detail: detail.trim() || undefined, lines: [],
      checks: reason === "embalaje" ? { embalaje: "no" } : {}, evidence: finalEvidence(config, "sin_retirada", evidence), unitIds: [],
    };
    enqueue({ type: "attempt", attempts: [attempt], label: `No recogido ${order.code}` });
    onDone(attempt);
  };
  return (
    <>
      <MerchandiseButton pack={orderPackage(view, config, order, "trabajador")} name={order.code} />
      <Panel title={`No se ha podido recoger ${order.code}`}>
        <p className="mb-3 text-sm text-ink-500">Se cierra la tarea de hoy. La orden sigue abierta con el mismo número.</p>
        <fieldset className="space-y-2" data-tour="motivos">
          <legend className="mb-1 font-bold">Motivo</legend>
          {(Object.keys(failReasons) as FailReason[]).map((id) => <Choice key={id} type="radio" name={`motivo-${order.id}-${member}`} label={failReasons[id]} hint={id === "anulacion" ? "La oficina decide. Mientras tanto no se programan más visitas." : undefined} checked={reason === id} onChange={() => setReason(id)} />)}
        </fieldset>
        <div className="mt-3 space-y-3">
          <Field label={`Detalle${needsDetail ? "" : " (opcional)"}`}><textarea className={`${inputClass} min-h-20`} value={detail} onChange={(e) => setDetail(e.target.value)} /></Field>
          <Field label="Fecha que sugiere la tienda (opcional)"><input type="date" className={inputClass} min={view.today} value={evidence.suggestedDate ?? ""} onChange={(e) => setEvidence({ ...evidence, suggestedDate: e.target.value || undefined })} /></Field>
        </div>
      </Panel>
      <EvidenceFields config={config} group="sin_retirada" evidence={evidence} set={(change) => setEvidence((e) => ({ ...e, ...change }))} />
      <Problems list={problems} />
      <button type="button" data-tour="guardar" className={buttonClass("primary", "lg", "w-full disabled:opacity-50")} disabled={problems.length > 0} onClick={save}>Guardar visita</button>
      <button type="button" data-tour="volver-movil" className={buttonClass("outline", "md", "w-full")} onClick={() => onDone()}>Volver sin guardar</button>
      {reason === "cerrado" && <Badge tone="amber">Si está cerrado, marca que la firma no se puede obtener</Badge>}
    </>
  );
}
