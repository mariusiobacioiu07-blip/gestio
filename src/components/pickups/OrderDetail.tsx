"use client";

import { useState } from "react";
import { Badge, Choice, Field, inputClass, Panel } from "@/components/demo/ui";
import { InfoTip } from "@/components/help/InfoTip";
import { Merchandise } from "@/components/goods/Merchandise";
import { orderPackage } from "@/features/goods/documents";
import { buttonClass } from "@/components/ui/Button";
import { attemptTitle } from "@/features/pickups/files";
import { amount, canPlan, closingBlocks, dayText, nextAction, nowIso, openDifferences, openDispute, pendingCancellation, personName, shopById, time } from "@/features/pickups/logic";
import { plan, planProblem, type PlanChoice } from "@/features/pickups/planning";
import { cancelProblem, requestCancellation } from "@/features/pickups/service";
import { usePickups } from "@/features/pickups/store";
import type { Order, UnitState } from "@/features/pickups/types";
import { closeOrder, unitSerial } from "@/features/pickups/warehouse";
import { Balance, Conditions, OrderBadge, productText, Warnings } from "./parts";
import { AttemptDocuments } from "./Receipt";
import { CancellationCard, DifferenceCard, DisputeCard } from "./Review";

/** Elección de la siguiente visita. La hace una persona; aquí no se crean viajes. */
export function PlanForm({ order }: { order: Order }) {
  const { server, office } = usePickups();
  const [mode, setMode] = useState<PlanChoice["mode"]>("proxima");
  const [date, setDate] = useState("");
  const choice: PlanChoice = mode === "fecha" ? { mode, date } : mode === "confirmacion" ? { mode, review: date } : { mode };
  const problem = planProblem(server, order, choice);
  return (
    <div className="space-y-2 text-sm" role="group" aria-label={`Próxima visita de ${order.code}`}>
      <Field label="Qué hacer con lo pendiente">
        <select className={inputClass} value={mode} onChange={(e) => setMode(e.target.value as PlanChoice["mode"])}>
          <option value="proxima">Próxima visita a esta tienda</option>
          <option value="fecha">Un día concreto</option>
          <option value="confirmacion">Esperar a que la tienda confirme</option>
          <option value="oficina">Dejar sin fecha</option>
        </select>
      </Field>
      {(mode === "fecha" || mode === "confirmacion") && <Field label={mode === "fecha" ? "Día de la visita" : "Volver a revisarlo el"}><input type="date" className={inputClass} min={mode === "fecha" && order.earliest && order.earliest > server.today ? order.earliest : server.today} value={date} onChange={(e) => setDate(e.target.value)} /></Field>}
      {problem && (date || mode === "proxima") && <p role="alert" className="font-semibold text-red-800">{problem}</p>}
      <button type="button" disabled={Boolean(problem)} className={buttonClass("primary", "sm", "disabled:opacity-50")} onClick={() => office((d) => plan(d, order.id, choice, nowIso(d.today)))}>Guardar elección<span className="sr-only"> de {order.code}</span></button>
    </div>
  );
}

const states: Record<UnitState, string> = { tienda: "En la tienda", transito: "En tránsito", recibido: "Recibida", verificado: "Verificada", disputa: "En disputa", devolver: "Por devolver a la tienda", anulado: "Anulada", baja: "Dada por perdida" };

export function OrderDetail({ order }: { order: Order }) {
  const { server, config, office } = usePickups();
  const shop = shopById(server, order.shopId);
  const blocks = closingBlocks(server, order);
  const [cancelling, setCancelling] = useState(false);
  const rows: [string, string][] = [
    ["Origen", `${shop.name}, ${shop.address}`], ["Destino", order.destination.name], ["Contacto", `${order.contact || "—"} · ${shop.phone}`], ["Referencia externa", order.externalRef || "—"],
    ["Motivo de la recogida", order.reason], ["Creada", dayText(order.createdAt)], ["Primera fecha posible", order.earliest ? dayText(order.earliest) : "Cualquiera"], ["Documentos", order.documents.join(", ") || "Ninguno"],
    ...(order.exchangeRef ? [["Intercambio con", order.exchangeRef] as [string, string]] : []),
  ];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2"><OrderBadge data={server} order={order} /><span className="text-sm font-semibold">{nextAction(server, config, order)}</span></div>
      <Warnings data={server} config={config} order={order} />
      {openDispute(order) && <DisputeCard order={order} />}
      {pendingCancellation(order) && <CancellationCard order={order} />}
      {openDifferences(server, order.id).map((d) => <DifferenceCard key={d.id} item={d} />)}
      <Panel title={productText(order)}>
        <Balance order={order} />
        <ul className="mt-3 divide-y divide-line text-sm">
          {order.units.map((u) => <li key={u.id} className="flex flex-wrap justify-between gap-2 py-1.5"><span>{order.lines.find((l) => l.id === u.lineId)!.product}{unitSerial(u) && ` · ${unitSerial(u)}`}{u.damaged && " · con daños"}</span><b>{states[u.state]}</b></li>)}
        </ul>
        {order.weight !== undefined && <p className="mt-2 text-sm">Peso confirmado en destino: {order.weight.toLocaleString("es-ES")} kg</p>}
      </Panel>
      <Merchandise pack={orderPackage(server, config, order, "oficina")} name={order.code} />
      <Panel title="Datos de la orden">
        <dl className="space-y-1 text-sm">{rows.map(([k, v]) => <div key={k} className="grid gap-x-3 sm:grid-cols-[11rem_1fr]"><dt className="text-ink-500">{k}</dt><dd className="font-semibold break-words">{v}</dd></div>)}</dl>
        <div className="mt-3"><Conditions config={config} order={order} /></div>
      </Panel>
      {canPlan(order) && <Panel title="Siguiente visita" action={<InfoTip id="recogidas.reprogramar" />}><PlanForm order={order} /></Panel>}
      <Panel title={`Intentos (${order.attempts.length})`}>
        {!order.attempts.length && <p className="text-sm text-ink-500">Todavía no se ha intentado.</p>}
        <ol className="relative max-h-96 space-y-2 overflow-y-auto" tabIndex={0} aria-label={`Intentos de ${order.code}`}>
          {[...order.attempts].reverse().map((a) => (
            <li key={a.id} className="rounded-xl border border-line p-3 text-sm">
              <p><b>{dayText(a.at)} · {attemptTitle(a)}</b></p>
              <p className="text-ink-500">{personName(server, a.by)} a las {time(a.at)}{(a.extras?.length ?? 0) > 0 && ` · también lo registró ${a.extras!.map((e) => personName(server, e.by)).join(", ")}`}</p>
              {a.dispute && <Badge tone={a.dispute.status === "abierta" ? "red" : "neutral"}>{a.dispute.versions.length} versiones conservadas</Badge>}
              <details><summary className="min-h-10 cursor-pointer py-2 font-semibold text-brand-600">Documentos</summary><AttemptDocuments data={server} config={config} order={order} attempt={a} internal /></details>
            </li>
          ))}
        </ol>
      </Panel>
      {!order.closedAt && (
        <Panel title="Cerrar o anular">
          <p className="text-sm">{blocks.length ? `Para cerrarla falta resolver: ${blocks.join(", ")}.` : "Todo está resuelto."}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" disabled={blocks.length > 0} className={buttonClass("primary", "sm", "disabled:opacity-50")} onClick={() => office((d) => closeOrder(d, order.id, d.deliveries.managers[0], nowIso(d.today)))}>Cerrar orden</button>
            {!cancelProblem(order) && !cancelling && <button type="button" className={buttonClass("outline", "sm")} onClick={() => setCancelling(true)}>El cliente pide anularla</button>}
          </div>
          {cancelProblem(order) && !pendingCancellation(order) && <p className="mt-2 text-sm text-ink-500">{cancelProblem(order)}</p>}
          {cancelling && !cancelProblem(order) && <CancelForm order={order} onDone={() => setCancelling(false)} />}
        </Panel>
      )}
      {order.cancellations.filter((c) => c.status !== "pendiente").map((c) => (
        <p key={c.id} className="rounded-xl bg-white p-3 text-sm shadow-card"><b>Anulación {c.status}</b> por {c.decidedBy}{c.units ? `, ${amount(c.units, order.lines[0].measure)}` : ""}: {c.decision}. La pidió {c.requester} ({c.reason}).</p>
      ))}
      <Panel title="Historial"><ol className="max-h-72 space-y-1 overflow-y-auto text-sm" tabIndex={0} aria-label={`Historial de ${order.code}`}>{[...order.history].reverse().map((h, i) => <li key={i}><span className="text-ink-500 tabular-nums">{dayText(h.at)} {time(h.at)}</span> · {h.text}</li>)}</ol></Panel>
    </div>
  );
}

function CancelForm({ order, onDone }: { order: Order; onDone: () => void }) {
  const { office } = usePickups();
  const [form, setForm] = useState({ requester: "", reason: "", detail: "", proof: [] as string[] });
  return (
    <form className="mt-3 space-y-3 rounded-xl bg-mist p-3" onSubmit={(e) => { e.preventDefault(); office((d) => requestCancellation(d, { ...form, orderId: order.id, by: d.deliveries.managers[0] }, nowIso(d.today))); onDone(); }}>
      <Field label="Quién lo pide"><input required className={inputClass} value={form.requester} onChange={(e) => setForm({ ...form, requester: e.target.value })} /></Field>
      <Field label="Motivo"><input required className={inputClass} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Field>
      <Field label="Detalle (opcional)"><input className={inputClass} value={form.detail} onChange={(e) => setForm({ ...form, detail: e.target.value })} /></Field>
      <fieldset className="grid gap-2 sm:grid-cols-3"><legend className="mb-1 text-sm font-semibold">Justificante disponible</legend>
        {["Correo del cliente", "Llamada anotada", "Documento firmado"].map((p) => <Choice key={p} label={p} checked={form.proof.includes(p)} onChange={(on) => setForm({ ...form, proof: on ? [...form.proof, p] : form.proof.filter((x) => x !== p) })} />)}
      </fieldset>
      <button type="submit" className={buttonClass("primary", "sm")}>Registrar petición</button>
    </form>
  );
}
