"use client";

/** Apartados de la configuración. Los usan los asistentes, el primer acceso y el centro de configuración. */
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { RulesEditor } from "@/components/demo/RulesEditor";
import { Field, inputClass, Panel } from "@/components/demo/ui";
import { InfoTip } from "@/components/help/InfoTip";
import { buttonClass } from "@/components/ui/Button";
import { activeModules, optionById, optionsIn } from "@/features/catalog/catalog";
import { pieceText } from "@/features/catalog/summary";
import type { GroupId } from "@/features/catalog/types";
import { details, jornadas, uses } from "@/features/deliveries/assign";
import * as D from "@/features/deliveries/config";
import { folderPath, uid, workerName } from "@/features/deliveries/logic";
import { Merchandise } from "@/components/goods/Merchandise";
import { deliveryPackage, orderPackage } from "@/features/goods/documents";
import { createPickupSeed } from "@/features/pickups/seed";
import { createSeed } from "@/features/deliveries/seed";
import * as P from "@/features/pickups/config";
import type { CheckMode } from "@/features/pickups/types";
import { LaterOptions, MoreInfo, Question, useOptions } from "./Options";

const deliveryRule: D.Rule = { id: "", trigger: "completada", condition: "siempre", value: "", action: "archivar", active: true };
const pickupRule: P.Rule = { id: "", trigger: "recogida", condition: "siempre", value: "", action: "archivar", active: true };
const sectors = [{ id: "electro", label: "Electrodomésticos" }, { id: "muebles", label: "Muebles" }, { id: "alimentacion", label: "Alimentación" }, { id: "bebidas", label: "Bebidas" }, { id: "paqueteria", label: "Paquetería" }];

function useSet() {
  const { config, change } = useOptions();
  return {
    config,
    set: (part: Partial<P.PickupConfig>) => change({ ...config, ...part, modified: true }),
    setShared: (part: Partial<D.DeliveryConfig>) => change({ ...config, modified: true, shared: { ...config.shared, ...part, modified: true } }),
  };
}

/** Todas las opciones de un apartado, en su orden. `extra` añade algo propio del asistente. */
export function GroupStep({ group, extra }: { group: GroupId; extra?: React.ReactNode }) {
  const { config } = useOptions();
  if (group === "reglas") return <DeliveryRules />;
  if (group === "reglas_recogidas") return <PickupRules />;
  const questions = [...new Set(optionsIn(group, activeModules(config)).filter((o) => o.kind !== "lista").map((o) => o.question))];
  return (
    <>
      {questions.map((q) => (q === "¿Quién la recibe?" ? null : <Question key={q} group={group} question={q}>{q === "¿Cómo se ordenan las carpetas?" && <FolderExample />}{q === "¿Dónde quieres recibir la información?" && <Recipients />}</Question>))}
      <LaterOptions group={group} />
      {group === "asignacion" && <DayExample />}
      {group === "consulta" && <WorkerExample />}
      {group === "pruebas" && <OwnRequirements />}
      {group === "condiciones" && <OwnConditions />}
      {extra}
    </>
  );
}

/** Lo que verá quien reparte con lo elegido, sobre una visita de ejemplo. */
function WorkerExample() {
  const { config } = useOptions();
  const data = createPickupSeed("2027-01-15", { ...config, modules: { entregas: true, recogidas: true } });
  const pack = config.modules.entregas ? deliveryPackage(data.deliveries, config.shared, data.deliveries.stops.find((s) => s.id === "s4")!, "trabajador") : orderPackage(data, config, data.orders[0], "trabajador");
  return (
    <Panel title="Así lo verá quien reparte">
      <p className="mb-3 text-sm text-ink-500">Cambia una opción y mira el resultado. Es una visita de ejemplo.</p>
      <Merchandise pack={pack} name="la visita de ejemplo" plain />
    </Panel>
  );
}

/** Cómo queda una jornada con lo elegido, sobre los datos de ejemplo. */
function DayExample() {
  const { config } = useOptions();
  const { shared } = config;
  const data = createSeed("2027-01-15", shared);
  const day = jornadas(data, shared).find((g) => g.members.length) ?? jornadas(data, shared)[0];
  const [first, second] = day.members;
  return (
    <Panel title="Así quedará una jornada">
      <dl data-tour="ejemplo-jornada" className="grid gap-x-6 gap-y-2 rounded-xl bg-mist p-3 text-sm sm:grid-cols-2">
        {shared.assignBy !== "trabajador" && <Pair k={{ ruta: "Ruta", vehiculo: "Vehículo", equipo: "Equipo", pareja: "Jornada", zona: "Zona" }[shared.assignBy]} v={day.name} />}
        {uses(shared, "conductor") ? <><Pair k="Conductor" v={first ? workerName(data, first) : "Sin elegir"} />{uses(shared, "ayudante") && <Pair k="Ayudante" v={second ? workerName(data, second) : "Sin ayudante ese día"} />}</> : <Pair k={day.members.length > 1 ? "Trabajadores" : "Trabajador"} v={day.members.map((m) => workerName(data, m)).join(", ") || "Sin elegir"} />}
        {uses(shared, "equipo") && shared.assignBy !== "equipo" && day.teamId && <Pair k="Equipo" v={data.groups.equipo.find((t) => t.id === day.teamId)?.name ?? ""} />}
        {details(data, day).filter((d) => d.dim !== shared.assignBy).map((d) => <Pair key={d.dim} k={d.label} v={d.value} />)}
        {uses(shared, "fecha") && <Pair k="Fecha" v="Un equipo para cada día, si hace falta" />}
      </dl>
      <p className="mt-2 text-sm text-ink-500">Datos ficticios. Después podrás cambiar el vehículo, las personas o la ruta en «Asignaciones» sin perder documentos ni duplicar trabajo.</p>
    </Panel>
  );
}
const Pair = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between gap-3 border-b border-line pb-1"><dt className="text-ink-500">{k}</dt><dd className="text-right font-bold">{v}</dd></div>;

function FolderExample() {
  const { config } = useOptions();
  return <p className="mt-3 rounded-xl bg-mist px-3 py-2 text-sm break-words">Ejemplo: {folderPath(config.shared, { fecha: "2027-01-15", trabajador: "Laura Vidal", vehiculo: "Furgón 1", cliente: "Muebles Rivera", factura: "F-1007", operacion: "entrega completa" }, "F-1007_firma-receptor.png")}</p>;
}

/** Título y explicación de una lista propia, tomados del catálogo. */
function ListHead({ id }: { id: string }) {
  const o = optionById(id);
  return <div className="mb-2 flex items-start justify-between gap-2"><div><h3 id={`${id}-nombre`} className="text-base font-extrabold">{o.name}</h3><p id={`${id}-texto`} className="text-sm text-ink-700">{o.text.short}</p></div><MoreInfo id={id} name={o.name} /></div>;
}

export function TagEditor({ id, label, placeholder, values, onChange }: { id: string; label: string; placeholder: string; values: string[]; onChange: (values: string[]) => void }) {
  const [text, setText] = useState("");
  const title = optionById(id).name;
  return (
    <div data-opcion={id}>
      <ListHead id={id} />
      <ul className="flex flex-wrap gap-2">
        {values.map((value) => <li key={value}><button type="button" onClick={() => onChange(values.filter((v) => v !== value))} aria-label={`Quitar ${value}`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-mist px-3 text-left text-sm font-semibold">{value} <Trash2 className="size-4 shrink-0" aria-hidden="true" /></button></li>)}
      </ul>
      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const value = text.trim(); if (value && !values.includes(value)) onChange([...values, value]); setText(""); }}>
        <input className={inputClass} aria-label={label} placeholder={placeholder} maxLength={80} value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className={buttonClass("soft", "sm")}>Añadir<span className="sr-only">: {title}</span></button>
      </form>
    </div>
  );
}

function Recipients() {
  const { config, setShared } = useSet();
  const { shared } = config;
  const [draft, setDraft] = useState<D.DeliveryConfig["recipients"][number]>({ channel: "correo", department: "", value: "" });
  if (!shared.destinations.includes("correo") && !shared.destinations.includes("whatsapp")) return null;
  return (
    <div className="mt-5" data-opcion="destino.destinatarios">
      <ListHead id="destino.destinatarios" />
      <ul className="space-y-2">
        {shared.recipients.map((r, i) => (
          <li key={`${r.value}-${i}`} className="flex items-center justify-between gap-2 rounded-xl bg-mist px-3 py-2 text-sm">
            <span className="min-w-0 break-words"><b>{r.department}</b> · {r.channel === "correo" ? "Correo" : "WhatsApp"} · {r.value}</span>
            <button type="button" aria-label={`Quitar ${r.department}`} onClick={() => setShared({ recipients: shared.recipients.filter((_, n) => n !== i) })} className="grid size-11 shrink-0 place-items-center"><Trash2 className="size-4" aria-hidden="true" /></button>
          </li>
        ))}
      </ul>
      <form className="mt-2 grid gap-2 sm:grid-cols-[9rem_1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); if (draft.department.trim() && draft.value.trim()) { setShared({ recipients: [...shared.recipients, draft] }); setDraft({ ...draft, department: "", value: "" }); } }}>
        <select className={inputClass} aria-label="Canal" value={draft.channel} onChange={(e) => setDraft({ ...draft, channel: e.target.value as "correo" | "whatsapp" })}><option value="correo">Correo</option><option value="whatsapp">WhatsApp</option></select>
        <input className={inputClass} aria-label="Departamento" placeholder="Departamento" value={draft.department} onChange={(e) => setDraft({ ...draft, department: e.target.value })} />
        <input className={inputClass} aria-label="Dirección o número (ficticio)" placeholder="Dato ficticio" value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} />
        <button type="submit" className={buttonClass("soft", "sm")}>Añadir</button>
      </form>
    </div>
  );
}

function OwnRequirements() {
  const { config, setShared } = useSet();
  return (
    <Panel title="¿Necesitas algo propio?" className="space-y-5">
      <TagEditor id="prueba.propios" values={config.shared.customFields} onChange={(customFields) => setShared({ customFields })} label="Nombre del nuevo campo" placeholder="Ej.: Temperatura de entrega" />
      <TagEditor id="prueba.motivos" values={config.shared.customOutcomes} onChange={(customOutcomes) => setShared({ customOutcomes })} label="Nombre del nuevo resultado" placeholder="Ej.: Sin sitio para descargar" />
    </Panel>
  );
}

function OwnConditions() {
  const { config, set } = useSet();
  const [rule, setRule] = useState({ product: "", check: "embalaje", mode: "obligatorio" as CheckMode });
  const all = [...P.baseChecks.map((c) => ({ id: c.id as string, label: c.label })), ...config.customChecks.map((c) => ({ id: c, label: c }))];
  const mode = (id: string) => P.checkModes.find((m) => m.id === id)?.label ?? id;
  return (
    <Panel title="¿Necesitas algo propio?" className="space-y-5">
      <TagEditor id="condicion.propias" values={config.customChecks} label="Nombre de la condición" placeholder="Ej.: Vaciado de agua"
        onChange={(customChecks) => set({ customChecks, checks: Object.fromEntries([...Object.entries(config.checks).filter(([id]) => P.baseChecks.some((c) => c.id === id) || customChecks.includes(id)), ...customChecks.filter((c) => !config.checks[c]).map((c) => [c, "obligatorio"])]) })} />
      {config.customChecks.length > 0 && (
        <ul className="space-y-2">
          {config.customChecks.map((c) => <li key={c}><Field label={`Exigencia de «${c}»`}><select className={inputClass} value={config.checks[c] ?? "no"} onChange={(e) => set({ checks: { ...config.checks, [c]: e.target.value as CheckMode } })}>{P.checkModes.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></Field></li>)}
        </ul>
      )}
      <div data-opcion="condicion.productos">
        <ListHead id="condicion.productos" />
        <ul className="space-y-2">{config.productRules.map((r) => <li key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-mist px-3 py-2 text-sm"><span className="min-w-0 break-words">Si contiene «{r.product}»: <b>{P.checkLabel(r.check)}</b>, {mode(r.mode).toLowerCase()}</span><button type="button" aria-label={`Quitar excepción de ${r.product}`} className="grid size-11 shrink-0 place-items-center" onClick={() => set({ productRules: config.productRules.filter((x) => x.id !== r.id) })}><Trash2 className="size-4" aria-hidden="true" /></button></li>)}</ul>
        <form className="mt-2 grid items-end gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); if (rule.product.trim()) { set({ productRules: [...config.productRules, { ...rule, product: rule.product.trim(), id: uid("prd") }] }); setRule({ ...rule, product: "" }); } }}>
          <Field label="El producto contiene"><input className={inputClass} placeholder="Ej.: televisor" value={rule.product} onChange={(e) => setRule({ ...rule, product: e.target.value })} /></Field>
          <Field label="Condición"><select className={inputClass} value={rule.check} onChange={(e) => setRule({ ...rule, check: e.target.value })}>{all.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></Field>
          <Field label="Se exige"><select className={inputClass} value={rule.mode} onChange={(e) => setRule({ ...rule, mode: e.target.value as CheckMode })}>{P.checkModes.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</select></Field>
          <button type="submit" className={buttonClass("soft", "md")}><Plus className="size-4" aria-hidden="true" /> Añadir<span className="sr-only"> excepción</span></button>
        </form>
        <p className="mt-2 text-sm text-ink-500">Lo que diga cada orden manda sobre la empresa y sobre estas excepciones.</p>
      </div>
    </Panel>
  );
}

const explain = (module: "entregas" | "recogidas") => (kind: "suceso" | "condicion" | "accion", id: string) => { const t = pieceText(module, kind, id); return t && `${t.short} Ejemplo: ${t.example}`; };

function DeliveryRules() {
  const { config, setShared } = useSet();
  const { rules, requirements } = config.shared;
  const signatureForced = (requirements.completa.firma === "obligatorio" && requirements.parcial.firma === "obligatorio") || rules.some((r) => r.active && r.action === "impedir" && r.condition === "siempre");
  return (
    <RulesEditor rules={rules} onChange={(next) => setShared({ rules: next })} empty={deliveryRule} triggers={D.triggers} conditions={D.conditions} actions={D.actions} actionsFor={D.actionsFor} explain={explain("entregas")}
      fields={{ importe_mayor: { label: "Importe en euros", type: "number" }, sector: { label: "Sector", options: sectors } }}
      // «Superior a un importe» necesita el importe; el fin de jornada no depende de una entrega.
      forced={(trigger, draft) =>
        trigger === "importe" ? { condition: "importe_mayor", value: draft.condition === "importe_mayor" ? draft.value : "2000" }
        : trigger === "fin_jornada" ? { condition: "siempre", value: "" }
        : undefined}
      warning={(rule) => (rule.active && rule.trigger === "sin_firma" && rule.action !== "impedir" && signatureForced ? "No llegará a ejecutarse: con esta configuración no se puede confirmar sin firma." : undefined)} />
  );
}
function PickupRules() {
  const { config, set } = useSet();
  return (
    <>
      <div className="flex items-center justify-between gap-2"><p className="text-sm text-ink-700">Las reglas se ejecutan al llegar los datos a la empresa.</p><InfoTip id="recogidas.reglas" /></div>
      <RulesEditor rules={config.rules} onChange={(rules) => set({ rules })} empty={pickupRule} triggers={P.triggers} conditions={P.conditions} actions={P.actions} actionsFor={P.actionsFor} explain={explain("recogidas")}
        fields={{ intentos: { label: "Número de intentos fallidos", type: "number" }, producto: { label: "Texto del producto" } }} />
    </>
  );
}
