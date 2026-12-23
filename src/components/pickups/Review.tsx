"use client";

/** Lo que una persona tiene que decidir: permisos, anulaciones, registros distintos, diferencias y pruebas que faltan. */
import { count, word } from "@/features/common/text";
import { useState } from "react";
import { PhotoThumb } from "@/components/demo/Evidence";
import { Badge, Choice, Field, inputClass, Panel } from "@/components/demo/ui";
import { InfoTip } from "@/components/help/InfoTip";
import { buttonClass } from "@/components/ui/Button";
import { attemptDifferences } from "@/features/pickups/attempts";
import { attemptTitle } from "@/features/pickups/files";
import { amount, dayText, nowIso, openDispute, orderById, pendingCancellation, personName, proofNames, quantities, shopById, time } from "@/features/pickups/logic";
import { decideCancellation, decideRequest, resolveDispute, reviewException } from "@/features/pickups/service";
import { usePickups } from "@/features/pickups/store";
import type { Attempt, Difference, Order, PickupData, PickupRequest } from "@/features/pickups/types";
import { confirmReturned, resolutionsFor, resolveDifference } from "@/features/pickups/warehouse";
import { productName } from "./parts";
import { AttemptDocuments } from "./Receipt";

export const openRequests = (data: PickupData) => data.requests.filter((r) => r.status === "pendiente" || r.status === "informacion");
const exceptions = (data: PickupData) => data.orders.flatMap((order) => order.attempts.filter((a) => a.evidence.exception && !a.exceptionReviewed).map((attempt) => ({ order, attempt })));
/** Cuántas cosas esperan una decisión, sin contar los permisos. */
export const toReview = (data: PickupData) =>
  data.orders.filter((o) => pendingCancellation(o) || openDispute(o) || quantities(o).returning).length + data.differences.filter((d) => d.status === "abierta").length + exceptions(data).length;

function Who({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { server } = usePickups();
  return <Field label="Quién decide"><select className={inputClass} value={value} onChange={(e) => onChange(e.target.value)}>{server.deliveries.managers.map((m) => <option key={m}>{m}</option>)}</select></Field>;
}

/* ---------- Permisos ---------- */

export function Requests({ by }: { by?: string }) {
  const { server } = usePickups();
  const open = openRequests(server);
  const closed = server.requests.filter((r) => !open.includes(r));
  return (
    <Panel title="Permisos pedidos desde la calle" action={<InfoTip id="recogidas.imprevistas" />}>
      <p className="mb-3 text-sm text-ink-500">Aprobar permite recoger; no acredita que se haya recogido. Sin respuesta, no hay permiso.</p>
      {open.length ? <ul className="space-y-3" data-tour="permisos">{open.map((r) => <RequestCard key={r.id} request={r} by={by} />)}</ul> : <p className="text-sm text-ink-500">No hay solicitudes por decidir.</p>}
      {closed.length > 0 && (
        <details className="mt-3 text-sm"><summary className="min-h-10 cursor-pointer py-2 font-semibold">Decididas ({closed.length})</summary>
          <ul className="space-y-1">{closed.map((r) => <li key={r.id}><b>{r.product}</b> · {r.status === "aprobada" ? "Autorizada" : "No autorizada"} por {r.decidedBy}</li>)}</ul>
        </details>
      )}
    </Panel>
  );
}

function RequestCard({ request, by }: { request: PickupRequest; by?: string }) {
  const { server, office } = usePickups();
  const [text, setText] = useState("");
  const decide = (decision: "aprobar" | "rechazar" | "informacion") => { office((d) => decideRequest(d, { id: request.id, decision, by: by ?? server.deliveries.managers[1], text }, nowIso(d.today))); setText(""); };
  return (
    <li className="space-y-2 rounded-xl border border-line p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-base">{amount(request.qty, request.measure)} · {request.product}</b><Badge tone={request.status === "informacion" ? "blue" : "amber"}>{request.status === "informacion" ? "Esperando información" : "Por decidir"}</Badge></div>
      <p>{shopById(server, request.shopId).name}, {shopById(server, request.shopId).address}</p>
      <p><b>{request.kind === "condicion" ? "Recoger aunque" : "Motivo:"}</b> {request.reason}{request.model && ` · Modelo ${request.model}`}</p>
      <p className="text-ink-500">{personName(server, request.by)} · {time(request.at)}</p>
      {request.photo && <PhotoThumb kind="mercancia" />}
      {request.messages.map((m, i) => <p key={i} className="rounded-lg bg-mist p-2"><b>{m.from}:</b> {m.text}</p>)}
      <Field label="Mensaje (obligatorio para rechazar o preguntar)"><input className={inputClass} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass("primary", "sm")} onClick={() => decide("aprobar")}>Aprobar<span className="sr-only"> {request.product}</span></button>
        <button type="button" disabled={!text.trim()} className={buttonClass("outline", "sm", "disabled:opacity-50")} onClick={() => decide("rechazar")}>Rechazar<span className="sr-only"> {request.product}</span></button>
        <button type="button" disabled={!text.trim()} className={buttonClass("soft", "sm", "disabled:opacity-50")} onClick={() => decide("informacion")}>Pedir información</button>
      </div>
    </li>
  );
}

/* ---------- Anulaciones ---------- */

export function CancellationCard({ order }: { order: Order }) {
  const { server, config, office } = usePickups();
  const request = pendingCancellation(order)!;
  const [by, setBy] = useState(server.deliveries.managers[0]);
  const [reason, setReason] = useState("");
  const q = quantities(order);
  const decide = (accept: boolean) => office((d) => decideCancellation(d, config, { orderId: order.id, accept, by, decision: reason }, nowIso(d.today)));
  return (
    <div className="space-y-2 rounded-xl border-2 border-amber-300 bg-white p-3 text-sm" role="group" aria-label={`Anulación de ${order.code}`}>
      <p className="font-bold">{order.code} · {productName(order)}: piden anularla</p>
      <p>La pide: {request.requester}. Motivo: {request.reason}.{request.detail && ` ${request.detail}`}</p>
      <p>La recogió {request.by} el {dayText(request.at)} a las {time(request.at)}. Justificante: {request.proof.join(", ") || "ninguno"}.</p>
      <p className="font-semibold">Mientras se decide no se programan más visitas.{q.transit > 0 && ` ${count(q.transit, "unidad ya va", "unidades ya van")} en el vehículo y no se ${word(q.transit, "anula", "anulan")}.`}</p>
      <Who value={by} onChange={setBy} />
      <Field label="Motivo de la decisión"><input className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      <div className="flex flex-wrap gap-2">
        {q.shop > 0 && <button type="button" disabled={!reason.trim()} className={buttonClass("primary", "sm", "disabled:opacity-50")} onClick={() => decide(true)}>Validar anulación</button>}
        <button type="button" disabled={!reason.trim()} className={buttonClass("outline", "sm", "disabled:opacity-50")} onClick={() => decide(false)}>Rechazar anulación</button>
      </div>
    </div>
  );
}

/* ---------- Registros distintos ---------- */

function versionText(order: Order, version: Attempt) {
  const lines = version.lines.filter((l) => l.qty).map((l) => `${amount(l.qty, order.lines.find((x) => x.id === l.lineId)!.measure)}${l.serials.length ? ` (${l.serials.join(", ")})` : ""}`).join(" + ");
  return `${attemptTitle(version)}${lines && `: ${lines}`}`;
}
export function DisputeCard({ order }: { order: Order }) {
  const { server, config, office } = usePickups();
  const attempt = openDispute(order)!;
  const { versions, unitIds } = attempt.dispute!;
  const [chosen, setChosen] = useState(-1);
  const [by, setBy] = useState(server.deliveries.managers[0]);
  const [reason, setReason] = useState("");
  return (
    <div className="space-y-2 rounded-xl border-2 border-red-300 bg-white p-3 text-sm" role="group" aria-label={`Registros distintos de ${order.code}`}>
      <p className="font-bold">{order.code}: los registros no coinciden</p>
      <p>Diferencias: {attemptDifferences(order, versions[0], versions.at(-1)!).join("; ")}. {unitIds.length ? `${count(unitIds.length, "unidad", "unidades")} en espera; el resto sigue su curso.` : "No afecta a ninguna unidad."}</p>
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="mb-1 font-semibold">¿Qué registro es correcto?</legend>
        {versions.map((v, i) => <Choice key={v.id} type="radio" name={`version-${attempt.id}`} label={personName(server, v.by)} hint={`${versionText(order, v)}. A las ${time(v.at)}${v.evidence.photos.length ? `, ${count(v.evidence.photos.length, "foto")}` : ""}`} checked={chosen === i} onChange={() => setChosen(i)} />)}
      </fieldset>
      <Who value={by} onChange={setBy} />
      <Field label="Motivo de la decisión"><input className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      <button type="button" disabled={chosen < 0 || !reason.trim()} className={buttonClass("primary", "sm", "disabled:opacity-50")} onClick={() => office((d) => resolveDispute(d, config, { orderId: order.id, attemptId: attempt.id, chosen, by, reason }, nowIso(d.today)))}>Dar por bueno</button>
    </div>
  );
}

/* ---------- Diferencias de recepción ---------- */

const kinds: Record<Difference["kind"], string> = { faltante: "Falta mercancía", sobrante: "Sobra mercancía", serie: "Serie incorrecta", tras_anulacion: "Recogida después de anular" };
export function DifferenceCard({ item }: { item: Difference }) {
  const { server, config, office } = usePickups();
  const order = orderById(server, item.orderId)!;
  const [resolution, setResolution] = useState("");
  const [by, setBy] = useState(server.deliveries.managers[0]);
  const [reason, setReason] = useState("");
  return (
    <div className="space-y-2 rounded-xl border-2 border-red-300 bg-white p-3 text-sm" role="group" aria-label={`${kinds[item.kind]} en ${order.code}`}>
      <p className="font-bold">{kinds[item.kind]} · {order.code}</p>
      <p>{item.detail}. Lo registró {item.by} a las {time(item.at)}.</p>
      <fieldset className="grid gap-2"><legend className="mb-1 font-semibold">¿Qué ha pasado?</legend>
        {resolutionsFor(server, item).map((r) => <Choice key={r.id} type="radio" name={item.id} label={r.label} checked={resolution === r.id} onChange={() => setResolution(r.id)} />)}
      </fieldset>
      <Who value={by} onChange={setBy} />
      <Field label="Motivo de la decisión"><input className={inputClass} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      <button type="button" disabled={!resolution || !reason.trim()} className={buttonClass("primary", "sm", "disabled:opacity-50")} onClick={() => office((d) => resolveDifference(d, config, { id: item.id, resolution, by, reason }, nowIso(d.today)))}>Resolver diferencia</button>
    </div>
  );
}

function ExceptionCard({ order, attempt }: { order: Order; attempt: Attempt }) {
  const { server, config, office } = usePickups();
  return (
    <div className="space-y-2 rounded-xl border border-line bg-white p-3 text-sm" role="group" aria-label={`Prueba que falta en ${order.code}`}>
      <p className="font-bold">{order.code} · Falta {proofNames(attempt.evidence.exception!.missing)}</p>
      <p>{personName(server, attempt.by)}, {dayText(attempt.at)}: {attempt.evidence.exception!.reason}</p>
      <details><summary className="min-h-10 cursor-pointer py-2 font-semibold text-brand-600">Ver expediente</summary><AttemptDocuments data={server} config={config} order={order} attempt={attempt} internal /></details>
      <button type="button" className={buttonClass("soft", "sm")} onClick={() => office((d) => reviewException(d, order.id, attempt.id, d.deliveries.managers[0], nowIso(d.today)))}>Marcar como revisada<span className="sr-only"> {order.code}</span></button>
    </div>
  );
}

export function ReviewSection() {
  const { server, office } = usePickups();
  const cancelling = server.orders.filter(pendingCancellation);
  const disputed = server.orders.filter(openDispute);
  const differences = server.differences.filter((d) => d.status === "abierta");
  const resolved = server.differences.filter((d) => d.status === "resuelta");
  const missing = exceptions(server);
  const returning = server.orders.filter((o) => quantities(o).returning > 0);
  if (!toReview(server) && !resolved.length) return <Panel title="Por revisar"><p className="text-sm text-ink-500">No hay nada que decidir.</p></Panel>;
  return (
    <div className="space-y-4" data-tour="revisar">
      {disputed.length > 0 && <Panel title="Registros distintos" action={<InfoTip id="recogidas.discrepancias" />}><div className="space-y-3">{disputed.map((o) => <DisputeCard key={o.id} order={o} />)}</div></Panel>}
      {cancelling.length > 0 && <Panel title="Peticiones de anulación" action={<InfoTip id="recogidas.anulacion" />}><div className="space-y-3">{cancelling.map((o) => <CancellationCard key={o.id} order={o} />)}</div></Panel>}
      {differences.length > 0 && <Panel title="Diferencias de recepción" action={<InfoTip id="recogidas.recepcion" />}><div className="space-y-3">{differences.map((d) => <DifferenceCard key={d.id} item={d} />)}</div></Panel>}
      {returning.length > 0 && (
        <Panel title="Por devolver a la tienda">
          <ul className="space-y-2">{returning.map((o) => <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span><b>{o.code}</b> · {productName(o)}</span><button type="button" className={buttonClass("soft", "sm")} onClick={() => office((d) => confirmReturned(d, o.id, d.deliveries.managers[0], nowIso(d.today)))}>Confirmar devolución</button></li>)}</ul>
        </Panel>
      )}
      {missing.length > 0 && <Panel title="Pruebas que faltan"><div className="space-y-3">{missing.map((m) => <ExceptionCard key={m.attempt.id} {...m} />)}</div></Panel>}
      {resolved.length > 0 && <Panel title="Diferencias resueltas"><ul className="space-y-1 text-sm">{resolved.map((d) => <li key={d.id}><b>{orderById(server, d.orderId)!.code}</b>: {d.detail}. {d.resolution}. {d.resolvedBy}: {d.reason}</li>)}</ul></Panel>}
    </div>
  );
}
