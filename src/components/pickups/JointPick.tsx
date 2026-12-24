"use client";

/** Varias recogidas de la misma tienda, un solo guardado. Cada orden conserva sus comprobaciones, su resultado y su expediente. */
import { Camera } from "lucide-react";
import { Autosaved, Recovered } from "@/components/demo/Autosave";
import { PhotoThumb } from "@/components/demo/Evidence";
import { Choice, Field, inputClass, Panel, Segmented } from "@/components/demo/ui";
import { MerchandiseButton } from "@/components/goods/Merchandise";
import { buttonClass } from "@/components/ui/Button";
import { useDraft } from "@/features/common/drafts";
import { count, listed, word } from "@/features/common/text";
import { orderPackage } from "@/features/goods/documents";
import { pickupRights } from "@/features/goods/goods";
import { conditionsFor, evaluate, isQuestion, nowIso, uid } from "@/features/pickups/logic";
import { emptyPickupEvidence } from "@/features/pickups/seed";
import { usePickupDevice } from "@/features/pickups/store";
import type { Attempt, AttemptEvidence, Order, Visit } from "@/features/pickups/types";
import { EvidenceFields, finalEvidence, known, LineFields, Problems, proofProblems, type LineState } from "./AttemptForm";
import { Conditions, productText } from "./parts";

type Item = { lines: Record<string, LineState>; checks: Record<string, string>; photos: number };
type JointDraft = { out: string[]; items: Record<string, Item>; evidence: AttemptEvidence; /** Qué órdenes y cantidades había en pantalla al firmar. */ signedFor: string };
const inShop = (order: Order, lineId?: string) => order.units.filter((u) => u.state === "tienda" && (!lineId || u.lineId === lineId)).length;
const fresh = (order: Order): Item => ({ lines: Object.fromEntries(order.lines.map((l) => [l.id, { qty: inShop(order, l.id), serials: [], damaged: false }])), checks: {}, photos: 0 });

export function JointPickForm({ visit, orders, member, onDone }: { visit: Visit; /** Las que quedan por recoger en esta visita. */ orders: Order[]; member: string; onDone: (attempts?: Attempt[]) => void }) {
  const { view, config, enqueue } = usePickupDevice();
  const draft = useDraft<JointDraft>(`recogidas|${visit.id}|${member}|${view.today}`, () => ({ out: [], items: {}, evidence: emptyPickupEvidence(), signedFor: "" }));
  const { out, items } = draft.value;
  const patch = (order: Order, change: (item: Item) => Item) => draft.set((d) => ({ ...d, items: { ...d.items, [order.id]: change(d.items[order.id] ?? fresh(order)) } }));
  // La foto de la mercancía es de cada orden; la firma, el sello y el nombre valen para todas.
  const shared = { ...config, proofs: { ...config.proofs, retirada: { ...config.proofs.retirada, foto_mercancia: "no" as const } } };

  // Una firma solo vale para lo que se veía al firmar. Si cambian las órdenes o las cantidades, se firma otra vez.
  const qtyOf = (order: Order) => order.lines.map((l) => (items[order.id] ?? fresh(order)).lines[l.id].qty).join("+");
  const covering = orders.filter((o) => !out.includes(o.id)).map((o) => `${o.code}:${qtyOf(o)}`).join("|");
  const stored = draft.value.evidence;
  const stale = Boolean(stored.driverSignature || stored.shopSignature) && draft.value.signedFor !== covering;
  const evidence: AttemptEvidence = stale ? { ...stored, driverSignature: undefined, shopSignature: undefined } : stored;

  const rows = orders.map((order) => {
    const item = items[order.id] ?? fresh(order);
    const record = order.lines.map((l) => ({ lineId: l.id, qty: item.lines[l.id].qty, serials: item.lines[l.id].serials.filter((s) => s?.trim()), damaged: item.lines[l.id].damaged }));
    const own: AttemptEvidence = { ...evidence, photos: [...Array.from({ length: item.photos }, () => "mercancia" as const), ...evidence.photos] };
    const { breaches, missing } = evaluate(config, order, record, item.checks, own);
    const total = record.reduce((n, l) => n + l.qty, 0);
    const damaged = record.some((l) => l.qty && l.damaged);
    const conditions = conditionsFor(config, order).filter((c) => c.mode !== "informativo");
    const photo = conditions.some((c) => c.id === "foto") || config.proofs.retirada.foto_mercancia !== "no" || record.some((l) => l.damaged);
    // Lo que no cumple se decide aparte: pedir permiso o justificar la visita. No entra en una firma conjunta.
    const stuck = breaches.length > 0 && config.onBreach !== "incidencia";
    const problems = [...missing, ...(total ? [] : ["Indica al menos una unidad"]), ...((config.proofs.retirada.foto_mercancia === "obligatorio" || damaged) && !item.photos ? [damaged ? "Una foto de los daños" : "Foto de la mercancía"] : [])];
    return { order, item, record, own, breaches, total, conditions, photo, stuck, problems: [...new Set(problems)], chosen: !out.includes(order.id) && !stuck };
  });
  const chosen = rows.filter((r) => r.chosen);
  const left = rows.filter((r) => !r.chosen);
  const codes = chosen.map((r) => r.order.code);
  const problems = [...(chosen.length ? [] : ["Elige al menos una recogida"]), ...chosen.flatMap((r) => r.problems.map((p) => `${r.order.code}: ${p.charAt(0).toLowerCase()}${p.slice(1)}`)), ...proofProblems(shared, "retirada", evidence)];

  const signs = config.proofs.retirada.firma_repartidor !== "no" || config.proofs.retirada.firma_comercio !== "no";
  const save = () => {
    const at = nowIso(view.today);
    const attempts = chosen.map(({ order, item, record, own, total }): Attempt => ({
      id: uid("int"), orderId: order.id, taskId: order.task!.id, visitId: visit.id, at, by: member, outcome: total < inShop(order) ? "parcial" : "completa",
      lines: record, checks: item.checks, evidence: { ...finalEvidence(config, "retirada", own), covers: codes.length > 1 && (own.driverSignature || own.shopSignature) ? codes : undefined }, unitIds: [],
    }));
    enqueue({ type: "attempt", attempts, label: `${count(attempts.length, "recogida")} · ${codes.join(", ")}` });
    draft.clear();
    onDone(attempts);
  };
  return (
    <>
      <Recovered draft={draft} />
      <p className="rounded-xl bg-white p-3 text-sm shadow-card">Comprueba cada recogida por separado. La firma y el guardado son uno solo. Si alguna no te la llevas, quítala: sigue pendiente en la visita.</p>
      <div className="space-y-3" data-tour="recogidas-juntas">
        {rows.map(({ order, item, breaches, conditions, photo, stuck, total }) => {
          const setChecks = (id: string, value: string) => patch(order, (i) => ({ ...i, checks: { ...i.checks, [id]: value } }));
          return (
            <section key={order.id} aria-label={`Recogida ${order.code}`} className="space-y-3 rounded-2xl bg-white p-4 shadow-card">
              <Choice label={`Recoger ${order.code}`} hint={productText(order)} checked={!out.includes(order.id)} onChange={(on) => draft.set((d) => ({ ...d, out: on ? d.out.filter((id) => id !== order.id) : [...d.out, order.id] }))} />
              {!out.includes(order.id) && (
                <>
                  {order.instructions && <p className="rounded-xl bg-brand-50 p-3 text-sm">{order.instructions}</p>}
                  <Conditions config={config} order={order} />
                  <MerchandiseButton pack={orderPackage(view, config, order, "trabajador")} name={order.code} />
                  {conditions.filter((c) => isQuestion(c.id)).map((c) => (
                    <div key={c.id}>
                      <p className="mb-1 font-semibold">{c.label}{c.mode === "opcional" && <span className="font-normal text-ink-500"> (opcional)</span>}</p>
                      <Segmented label={`${c.label} de ${order.code}`} value={item.checks[c.id] ?? ""} onChange={(value) => setChecks(c.id, value)} options={[{ id: "si", label: "Sí, cumple" }, { id: "no", label: "No cumple" }]} />
                    </div>
                  ))}
                  {conditions.some((c) => c.id === "codigo") && <Field label={`Código de devolución de ${order.code}`}><input className={inputClass} value={item.checks.codigo ?? ""} onChange={(e) => setChecks("codigo", e.target.value)} /></Field>}
                  <ul className="space-y-2">
                    {order.lines.map((l) => <LineFields key={l.id} read={[]} onTyping={() => {}} showModel={pickupRights(config, order, "trabajador").has("modelos")} order={order} line={l} state={item.lines[l.id]} needSerial={conditions.some((c) => c.id === "serie" && c.mode === "obligatorio")}
                      set={(change) => patch(order, (i) => ({ ...i, lines: { ...i.lines, [l.id]: { ...i.lines[l.id], ...change } } }))} />)}
                  </ul>
                  {total > 0 && total < inShop(order) && <p className="text-sm font-semibold">Recogida parcial: {count(inShop(order) - total, "seguirá pendiente", "seguirán pendientes")} en la tienda.</p>}
                  {photo && (
                    <div>
                      <button type="button" className={buttonClass("soft", "md", "w-full max-sm:whitespace-normal")} onClick={() => patch(order, (i) => ({ ...i, photos: i.photos + 1 }))}><Camera className="size-5" aria-hidden="true" /> Foto de {order.code}</button>
                      {item.photos > 0 && <div className="mt-2 flex flex-wrap gap-2">{Array.from({ length: item.photos }, (_, i) => <PhotoThumb key={i} kind="mercancia" />)}</div>}
                    </div>
                  )}
                  {breaches.length > 0 && (
                    <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-900"><b>No cumple: {breaches.map((b) => b.label.toLowerCase()).join(", ")}.</b> {stuck ? "Queda fuera de esta firma. Vuelve a la visita y resuélvela sola: allí puedes pedir permiso o justificarla." : "Puedes recogerla. Se abrirá una incidencia."}</p>
                  )}
                </>
              )}
            </section>
          );
        })}
      </div>
      {chosen.length > 0 && (
        <p className="rounded-xl bg-brand-50 p-3 text-sm" data-tour="firma-cubre">
          <b>{signs ? (codes.length > 1 ? `Una sola firma para ${codes.length} recogidas:` : "La firma vale para:") : "Se guarda de una vez:"}</b> {chosen.map((r) => `${r.order.code} (${productText(r.order)})`).join(", ")}{signs ? ". Enséñaselas a quien firma." : "."}
          {left.length > 0 && <span className="block font-semibold">No cubre {listed(left.map((r) => r.order.code))}: {word(left.length, "sigue pendiente", "siguen pendientes")}.</span>}
        </p>
      )}
      {stale && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">Ha cambiado lo que cubre la firma. Hay que firmar otra vez.</p>}
      <EvidenceFields {...known(view, { order: orders[0], visitId: visit.id }, member)} config={shared} group="retirada" evidence={evidence} set={(change) => draft.set((d) => ({ ...d, evidence: { ...evidence, ...change }, signedFor: covering }))} />
      <Problems list={problems} />
      <Autosaved draft={draft} pending="Hasta que guardes, todas siguen pendientes." />
      <button type="button" data-tour="guardar" className={buttonClass("primary", "lg", "w-full disabled:opacity-50")} disabled={problems.length > 0} onClick={save}>Guardar {count(chosen.length, "recogida")}</button>
      <button type="button" data-tour="volver-movil" className={buttonClass("outline", "md", "w-full")} onClick={() => onDone()}>{draft.kept ? "Volver y seguir después" : "Volver sin guardar"}</button>
    </>
  );
}
