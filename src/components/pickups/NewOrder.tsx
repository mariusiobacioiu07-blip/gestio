"use client";

import { count } from "@/features/common/text";
import { Plus, Trash2, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { methodNames } from "@/components/deliveries/ImportSimulator";
import { Autosaved, Recovered } from "@/components/demo/Autosave";
import { PasteLines } from "@/components/demo/PasteLines";
import { useDraft } from "@/features/common/drafts";
import { usePager } from "@/components/demo/Pager";
import { ShopSelect } from "@/components/demo/ShopSelect";
import { Suggestions } from "@/components/demo/Suggestions";
import { Badge, Choice, Field, inputClass, NumberStepper, Panel } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import type { IntroMethod } from "@/features/deliveries/config";
import { baseChecks, checkModes, profileChanges } from "@/features/pickups/config";
import { amount, nowIso, plural, shopById } from "@/features/pickups/logic";
import { addOrders, draftProblem, sampleImport, type DraftLine, type OrderDraft } from "@/features/pickups/service";
import { usePickups } from "@/features/pickups/store";
import type { CheckMode, Measure } from "@/features/pickups/types";

const destinations = [
  { type: "almacen", name: "Almacén central" }, { type: "taller", name: "Taller de revisión" }, { type: "tienda", name: "Muebles Rivera" },
] as const;
type LineForm = { product: string; model: string; qty: number; measure: Measure; serials: string };
const list = (text: string) => text.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);

export function NewOrder({ onDone }: { onDone: (message: string) => void }) {
  const { server, config, dispatch } = usePickups();
  const blank = (): LineForm => ({ product: "", model: "", qty: 1, measure: profileChanges[config.profile].measure, serials: "" });
  const saved = useDraft(`alta-recogida|${server.today}`, () => ({ form: { shopId: "e1", externalRef: "", reason: "", contact: "", destination: "0", required: "", excluded: "", returnCode: "", instructions: "", earliest: "", exchangeRef: "", document: false }, lines: [blank()], checks: {} as Record<string, CheckMode | ""> }));
  const { form, lines, checks } = saved.value;
  const set = (change: Partial<typeof form>) => saved.set((d) => ({ ...d, form: { ...d.form, ...change } }));
  const setLines = (next: LineForm[]) => saved.set((d) => ({ ...d, lines: next }));
  const setChecks = (next: typeof checks) => saved.set((d) => ({ ...d, checks: next }));
  const draft: OrderDraft = {
    shopId: form.shopId, externalRef: form.externalRef, reason: form.reason, contact: form.contact, destination: destinations[Number(form.destination)],
    lines: lines.map((l): DraftLine => { const serials = list(l.serials); return { product: l.product, model: l.model, qty: l.qty, measure: l.measure, serials, serial: serials.length > 0, weighed: l.measure === "saco" }; }),
    checks: Object.fromEntries(Object.entries(checks).filter(([, mode]) => mode)) as Record<string, CheckMode>, required: list(form.required), excluded: list(form.excluded), returnCode: form.returnCode, instructions: form.instructions,
    earliest: form.earliest || undefined, exchangeRef: form.exchangeRef, documents: form.document ? ["documento_adjunto.pdf"] : [],
  };
  const problem = draftProblem(server, draft);
  // Lo que ya se sabe de esta tienda no se vuelve a escribir.
  const contacts = [...new Set(server.orders.filter((o) => o.shopId === form.shopId && o.contact).map((o) => o.contact))].slice(0, 3);
  const pastLines = new Map([...server.orders.filter((o) => o.shopId !== form.shopId), ...server.orders.filter((o) => o.shopId === form.shopId)].reverse().flatMap((o) => o.lines.map((l) => [l.product, l] as const)));
  const extraSerials = draft.lines.some((l) => l.serials.length > l.qty);
  const ready = draft.reason.trim() && draft.lines.every((l) => l.product.trim()) && !problem && !extraSerials;
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      if (!ready) return;
      const result = addOrders(server, config, [draft], nowIso(server.today), "manual");
      saved.clear();
      dispatch({ type: "office", change: () => result.data });
      onDone(`Creada: ${result.created.join(", ")}.`);
    }}>
      <Recovered draft={saved} />
      <div className="grid gap-3 sm:grid-cols-2">
        <ShopSelect label="Tienda" shops={server.deliveries.establishments} value={form.shopId} onChange={(shopId) => set({ shopId })} />
        <Field label="Destino"><select className={inputClass} value={form.destination} onChange={(e) => set({ destination: e.target.value })}>{destinations.map((d, i) => <option key={d.name} value={i}>{d.name}</option>)}</select></Field>
        <Field label="Referencia externa"><input className={inputClass} placeholder="Ej.: DEV-350" value={form.externalRef} onChange={(e) => set({ externalRef: e.target.value })} /></Field>
        <div><Field label="Contacto en la tienda"><input className={inputClass} value={form.contact} onChange={(e) => set({ contact: e.target.value })} /></Field><Suggestions label="Contactos anteriores de esta tienda" items={contacts} value={form.contact} onPick={(contact) => set({ contact })} /></div>
      </div>
      <Field label="Por qué hay que recogerlo"><input className={inputClass} value={form.reason} onChange={(e) => set({ reason: e.target.value })} /></Field>
      <datalist id="mercancia-conocida">{[...pastLines.keys()].slice(0, 40).map((p) => <option key={p} value={p} />)}</datalist>
      {lines.map((line, i) => {
        const change = (next: Partial<LineForm>) => setLines(lines.map((l, n) => (n === i ? { ...l, ...next } : l)));
        return (
          <fieldset key={i} className="space-y-3 rounded-xl border border-line bg-white p-3">
            <legend className="px-1 font-bold">Producto {i + 1}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={`Producto ${i + 1}: nombre`}><input className={inputClass} list="mercancia-conocida" value={line.product} onChange={(e) => { const product = e.target.value; const past = pastLines.get(product); change({ product, ...(past && !line.model && { model: past.model, measure: past.measure }) }); }} /></Field>
              <Field label="Modelo (opcional)"><input className={inputClass} value={line.model} onChange={(e) => change({ model: e.target.value })} /></Field>
              <NumberStepper label={`Cantidad del producto ${i + 1}`} value={line.qty} max={9999} onChange={(qty) => change({ qty: Math.max(1, qty) })} />
              <Field label="Se cuenta en"><select className={inputClass} value={line.measure} onChange={(e) => change({ measure: e.target.value as Measure })}>{Object.entries(plural).map(([id, [, many]]) => <option key={id} value={id}>{many}</option>)}</select></Field>
            </div>
            <Field label="Números de serie, separados por comas (opcional)"><input className={inputClass} value={line.serials} onChange={(e) => change({ serials: e.target.value })} /></Field>
            {lines.length > 1 && <button type="button" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-red-800" onClick={() => setLines(lines.filter((_, n) => n !== i))}><Trash2 className="size-4" aria-hidden="true" /> Quitar producto {i + 1}</button>}
          </fieldset>
        );
      })}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass("soft", "sm")} onClick={() => setLines([...lines, blank()])}><Plus className="size-4" aria-hidden="true" /> Añadir producto</button>
        <PasteLines known={[...pastLines.keys()]} onAdd={(pasted) => setLines([...lines.filter((l) => l.product.trim()), ...pasted.map((l): LineForm => { const past = pastLines.get(l.name); return { ...blank(), product: l.name, qty: l.qty, model: l.ref ?? past?.model ?? "", measure: l.measure ?? past?.measure ?? blank().measure }; })])} />
      </div>
      {lines.length > 1 && <p className="text-sm text-ink-700">{config.multiLine ? "Se creará una sola orden con varias líneas." : `Se crearán ${lines.length} órdenes, una por producto.`}</p>}
      <details className="rounded-xl bg-white p-3">
        <summary className="min-h-10 cursor-pointer py-2 font-bold">Condiciones propias y otros datos</summary>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {baseChecks.map((c) => <Field key={c.id} label={c.label}><select className={inputClass} value={checks[c.id] ?? ""} onChange={(e) => setChecks({ ...checks, [c.id]: e.target.value as CheckMode })}><option value="">Como la empresa</option>{checkModes.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></Field>)}
          <Field label="Accesorios que debe incluir"><input className={inputClass} value={form.required} onChange={(e) => set({ required: e.target.value })} /></Field>
          <Field label="Accesorios que no se recogen"><input className={inputClass} value={form.excluded} onChange={(e) => set({ excluded: e.target.value })} /></Field>
          <Field label="Código de devolución"><input className={inputClass} value={form.returnCode} onChange={(e) => set({ returnCode: e.target.value })} /></Field>
          <Field label="Primera fecha posible"><input type="date" min={server.today} className={inputClass} value={form.earliest} onChange={(e) => set({ earliest: e.target.value })} /></Field>
          <Field label="Factura con la que se intercambia"><input className={inputClass} placeholder="Ej.: F-1001" value={form.exchangeRef} onChange={(e) => set({ exchangeRef: e.target.value })} /></Field>
          <Field label="Instrucciones para el trabajador"><input className={inputClass} value={form.instructions} onChange={(e) => set({ instructions: e.target.value })} /></Field>
          <Choice checked={form.document} onChange={(document) => set({ document })} label="Adjuntar documento (simulado)" />
        </div>
      </details>
      {problem && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900">{problem.text}</p>}
      {extraSerials && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-900">Hay más números de serie que unidades.</p>}
      <Autosaved draft={saved} pending="Hasta que la crees, no existe para nadie más." />
      <button type="submit" disabled={!ready} className={buttonClass("primary", "md", "disabled:opacity-50")}>Crear</button>
    </form>
  );
}

/** Importación simulada: nada se crea hasta revisar lo dudoso y lo repetido. */
export function ImportOrders({ methods, onDone }: { methods: IntroMethod[]; onDone?: (message: string) => void }) {
  const { server, config, dispatch } = usePickups();
  const usable = methods.filter((m) => sampleImport(server, m).rows.length);
  const [method, setMethod] = useState<IntroMethod>();
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const sample = method && sampleImport(server, method);
  const rows = useMemo(() => sample?.rows.map((r, i) => ({ ...r, i, problem: draftProblem(server, r.draft) })) ?? [], [server, method]); // eslint-disable-line react-hooks/exhaustive-deps
  const page = usePager(rows.length > 20 ? [...rows].sort((a, b) => Number(Boolean(b.problem || b.doubt)) - Number(Boolean(a.problem || a.doubt))) : rows, 20);
  if (!usable.length) return <p className="text-sm text-ink-500">Solo está activada el alta manual. Activa otros métodos en Configurar.</p>;
  const valid = rows.filter((r) => !r.problem);
  const waiting = valid.filter((r) => r.doubt && !checked[r.i]);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">{usable.map((m) => <button key={m} type="button" aria-pressed={method === m} className={buttonClass(method === m ? "primary" : "soft", "sm")} onClick={() => { setMethod(m); setChecked({}); }}><Upload className="size-4" aria-hidden="true" />{methodNames[m]}</button>)}</div>
      {sample && (
        <Panel title="Revisar antes de crear">
          <p className="mb-2 text-sm text-ink-500 break-words">Origen simulado: {sample.file}</p>
          <ul className="space-y-2">
            {page.shown.map((r) => (
              <li key={r.i} className="rounded-xl border border-line p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2"><b>{r.draft.externalRef} · {amount(r.draft.lines[0].qty, r.draft.lines[0].measure)} · {r.draft.lines[0].product}</b><Badge tone={r.problem ? "neutral" : r.doubt ? "amber" : "green"}>{r.problem ? (r.problem.kind === "duplicada" ? "Repetida" : "Ya vuelve") : r.doubt ? "Dudosa" : "Nueva"}</Badge></div>
                <p>{shopById(server, r.draft.shopId).name}</p>
                {r.problem && <p className="text-ink-500">{r.problem.text} No se creará.</p>}
                {!r.problem && r.doubt && <label className="mt-1 flex min-h-11 items-center gap-2 font-semibold"><input type="checkbox" className="size-5 accent-brand-600" checked={Boolean(checked[r.i])} onChange={(e) => setChecked({ ...checked, [r.i]: e.target.checked })} />{r.doubt}. Lo he comprobado</label>}
              </li>
            ))}
          </ul>
          {page.pager}
          {onDone ? (
            <button type="button" disabled={!valid.length || waiting.length > 0} className={buttonClass("primary", "md", "mt-3 disabled:opacity-50")} onClick={() => {
              const result = addOrders(server, config, valid.map((r) => r.draft), nowIso(server.today), "importada");
              dispatch({ type: "office", change: () => result.data });
              onDone(`Creadas: ${result.created.length > 10 ? `${result.created.length} órdenes, de ${result.created[0]} a ${result.created.at(-1)}` : result.created.join(", ")}. Descartadas: ${rows.length - valid.length}.`);
            }}>Crear {count(valid.length, "orden", "órdenes")}</button>
          ) : <p className="mt-3 text-sm text-ink-500">Es una prueba: aquí no se crea nada. Hazlo de verdad en Empresa, «Importar».</p>}
        </Panel>
      )}
    </div>
  );
}
