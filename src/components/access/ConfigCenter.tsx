"use client";

/** Configuración permanente de la empresa. Se cambia sobre un borrador y nada se aplica sin revisarlo. */
import { count, word } from "@/features/common/text";
import { Check, ListChecks, Save, Search, Trash2, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";
import { MoreInfo, OptionsProvider } from "@/components/config/Options";
import { GroupStep } from "@/components/config/steps";
import { Gaps } from "@/components/config/Gaps";
import { ConfigSummary } from "@/components/config/Summary";
import { Templates } from "@/components/config/Templates";
import { Badge, inputClass, Panel, Segmented, Sheet } from "@/components/demo/ui";
import { useHelpGroup } from "@/components/help/HelpProvider";
import { InfoTip } from "@/components/help/InfoTip";
import { buttonClass } from "@/components/ui/Button";
import { activeModules, groupOf, groupsFor, isOn, options, optionsIn } from "@/features/catalog/catalog";
import { changes, impact, type Change } from "@/features/catalog/changes";
import { advise, build, relevant } from "@/features/catalog/recommend";
import type { Access, Saved } from "@/features/catalog/storage";
import type { GroupId } from "@/features/catalog/types";
import { normalize } from "@/features/help/search";
import type { PickupConfig } from "@/features/pickups/config";
import { assignedVisits, hasWork, reconfigure } from "@/features/pickups/planning";
import { usePickups } from "@/features/pickups/store";
import { uid } from "@/features/deliveries/logic";
import { Questions } from "./Questions";
import { WorkerPreview } from "./Review";

export type ConfigView = "apartados" | "activas" | "guardadas" | "preguntas";
const beforeId = "anterior";

export function ConfigCenter({ visible, view, setView, access, current, group, setGroup, onApply, onSave, onForget, onToday }: {
  visible: boolean; view: ConfigView; setView: (view: ConfigView) => void;
  access: Access; current: PickupConfig; group: GroupId; setGroup: (id: GroupId) => void;
  onApply: (next: PickupConfig, saved: Saved[]) => void; onSave: (change: Partial<Pick<Access, "saved" | "answers">>) => void; onForget: () => void; onToday: () => void;
}) {
  const { server } = usePickups();
  const [draft, setDraft] = useState(current);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [message, setMessage] = useState("");
  const list = useMemo(() => changes(current, draft), [current, draft]);
  const advice = useMemo(() => (Object.keys(relevant(access.answers)).length ? advise(access.answers) : undefined), [access.answers]);
  const groups = groupsFor(activeModules(draft));
  const now = groups.some((g) => g.id === group) ? group : "funciones";
  const info = groupOf(now);
  useHelpGroup(visible && view === "apartados" ? now : undefined);

  const words = normalize(text).split(" ").filter(Boolean);
  const found = words.length ? options.filter((o) => { const all = normalize(`${o.name} ${o.question} ${o.text.short} ${groupOf(o.group).title}`); return words.every((w) => all.includes(w)); }).slice(0, 12) : [];
  const open = (id: GroupId) => { setGroup(id); setView("apartados"); setText(""); document.getElementById("apartado")?.scrollIntoView({ block: "start" }); };
  // El aviso está arriba: en un móvil no se vería desde el final de la página.
  const top = () => window.scrollTo({ top: 0, behavior: "instant" });
  const load = (config: PickupConfig, from: string) => { top(); setDraft(structuredClone(config)); setMessage(`${from}: cargada como borrador. Revisa los cambios antes de aplicarlos.`); };
  const at = new Date().toISOString().slice(0, 10);
  const apply = () => {
    // La que había se guarda sola: volver atrás nunca exige rehacerla.
    onApply(draft, [{ id: beforeId, name: "Configuración anterior", at, config: structuredClone(current) }, ...access.saved.filter((s) => s.id !== beforeId)]);
    setReviewing(false);
    top();
    setMessage(`${count(list.length, "cambio aplicado", "cambios aplicados")}. La anterior queda en «Guardadas» por si quieres volver.`);
  };
  const assigned = assignedVisits(server, current);
  /** Visitas que siguen con la organización anterior: solo se reorganizan si la oficina lo pide. */
  const held = assigned.filter((v) => v.org).length;
  const reorganized = current.shared.assign.join() !== draft.shared.assign.join();
  // Se calcula igual que al aplicar, para decir la verdad antes de confirmar.
  const willHold = reviewing && reorganized ? assignedVisits(reconfigure(server, current, draft), draft).filter((v) => v.org).length : 0;
  const pending = server.visits.filter((v) => hasWork(server, v)).length;

  return (
    <OptionsProvider config={draft} change={(next) => { setDraft(next); setMessage(""); }} advice={advice} compact>
      <div className="mx-auto max-w-4xl space-y-4 pb-24">
        <div data-tour="bienvenida">
          <div className="flex items-center gap-1"><h1 className="text-2xl font-extrabold tracking-tight">Configuración permanente</h1><InfoTip id="configuracion.permanente" /></div>
          <p className="mt-1 text-ink-700">Vale para todos los días hasta que la cambies. <button type="button" onClick={onToday} className="min-h-11 font-semibold text-brand-600 underline">Para decidir quién trabaja hoy, ve a Asignaciones</button></p>
          <button type="button" data-tour="asistente" className={buttonClass("soft", "sm", "mt-1 max-sm:px-3 max-sm:whitespace-normal")} onClick={() => setView("preguntas")}><ListChecks className="size-4 shrink-0" aria-hidden="true" /> No sé qué elegir: repasar las preguntas</button>
        </div>
        {message && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm font-semibold text-green-900">{message}</p>}
        {held > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-brand-50 p-3 text-sm" data-siguen={held}>
            <p className="min-w-0 flex-1 max-sm:basis-full">{count(held, "visita ya asignada sigue", "visitas ya asignadas siguen")} con {word(held, "su persona, su vehículo y su ruta", "las personas, los vehículos y las rutas de antes")}. No se {word(held, "ha", "han")} tocado.</p>
            <button type="button" className={buttonClass("soft", "sm")} onClick={onToday}>Verlas en Asignaciones</button>
          </div>
        )}
        <Panel>
          <label className="block font-bold" data-tour="buscador"><span className="mb-1 flex items-center gap-2"><Search className="size-5 text-brand-600" aria-hidden="true" /> Buscar una opción</span>
            <input type="search" className={inputClass} placeholder="Ej.: firma, ruta, WhatsApp…" value={text} onChange={(e) => setText(e.target.value)} /></label>
          {words.length > 0 && (
            <ul className="mt-2 divide-y divide-line" aria-label="Opciones encontradas">
              {found.map((o) => {
                const usable = o.modules.some((m) => draft.modules[m]);
                return <li key={o.id} className="flex items-center gap-2 py-1"><button type="button" onClick={() => open(usable ? o.group : "funciones")} className="min-h-12 min-w-0 flex-1 text-left"><b>{o.name}</b>{isOn(o, draft) && usable && <Badge tone="blue">En uso</Badge>}<span className="block text-sm text-ink-500">{usable ? groupOf(o.group).title : `Necesita activar ${o.modules.join(" o ")}`}</span></button><MoreInfo id={o.id} name={o.name} /></li>;
              })}
              {!found.length && <li className="py-3 text-ink-700">Ninguna opción contiene «{text}».</li>}
            </ul>
          )}
        </Panel>
        <div data-tour="vistas-configuracion"><Segmented label="Qué quieres ver" value={view as string} onChange={(v) => setView(v as ConfigView)} options={[{ id: "apartados", label: "Apartados" }, { id: "activas", label: "Lo que tengo activado" }, { id: "guardadas", label: `Plantillas y guardadas${access.saved.length ? ` (${access.saved.length})` : ""}` }]} /></div>

        {view === "preguntas" && (
          <Questions answers={access.answers} onChange={(answers) => onSave({ answers })} onBack={() => setView("apartados")}
            onDone={() => { load(build(access.answers), "Propuesta según tus respuestas"); setView("activas"); window.scrollTo({ top: 0, behavior: "instant" }); }} />
        )}
        {view === "apartados" && (
          <>
            <nav aria-label="Apartados de la configuración" data-tour="categorias">
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {groups.map((g) => {
                  const n = list.filter((c) => c.group === g.id).length;
                  return <li key={g.id} className="flex"><button type="button" aria-current={g.id === now ? "true" : undefined} onClick={() => open(g.id)} className="flex min-h-12 w-full items-center justify-between gap-2 rounded-xl border-2 border-line bg-white px-3 text-left font-semibold aria-[current=true]:border-brand-600 aria-[current=true]:bg-brand-50 aria-[current=true]:text-brand-700">{g.title}{n > 0 ? <Badge tone="amber">{count(n, "cambio")}</Badge> : <span className="text-sm font-normal text-ink-500">{g.id.startsWith("reglas") ? "" : optionsIn(g.id, activeModules(draft)).filter((o) => isOn(o, draft)).length || ""}</span>}</button></li>;
                })}
              </ul>
            </nav>
            <section id="apartado" data-tour="apartado" aria-labelledby="apartado-titulo" className="scroll-mt-4 space-y-4">
              <div><div className="flex items-center gap-1"><h2 id="apartado-titulo" className="text-xl font-extrabold">{info.title}</h2>{info.tip && <InfoTip id={info.tip} />}</div><p className="text-ink-700">{info.intro}</p><p className="mt-2 rounded-xl bg-brand-50 p-3 text-sm">{info.choosing}</p></div>
              <GroupStep key={now} group={now} />
            </section>
          </>
        )}
        {view === "activas" && <><Gaps answers={access.answers} /><ConfigSummary config={draft} onEdit={open} title="Tu empresa trabaja con:" /><WorkerPreview config={draft} today={server.today} /></>}
        {view === "guardadas" && (
          <>
            <Panel title="Configuraciones guardadas">
              <p className="mb-3 text-sm text-ink-500">Guarda la que ves para volver a ella. Usarla crea un borrador: no cambia nada hasta que lo apliques.</p>
              <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; onSave({ saved: [...access.saved, { id: uid("conf"), name: name.trim(), at, config: structuredClone(draft) }] }); setMessage(`Guardada: ${name.trim()}.`); setName(""); }}>
                <input className={`${inputClass} min-w-0 flex-1`} aria-label="Nombre de la configuración" placeholder="Ej.: Campaña de Navidad" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
                <button type="submit" className={buttonClass("soft", "md")}><Save className="size-4" aria-hidden="true" /> Guardar</button>
              </form>
              <ul className="mt-3 space-y-2">
                {access.saved.map((s) => <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-mist p-2 pl-3"><span className="min-w-0"><b className="break-words">{s.name}</b> <span className="text-sm text-ink-500">{s.at.split("-").reverse().join("/")}</span></span><span className="flex gap-1"><button type="button" className={buttonClass("primary", "sm")} onClick={() => load(s.config, s.name)}>Usar<span className="sr-only"> {s.name}</span></button><button type="button" aria-label={`Eliminar ${s.name}`} className="grid size-11 place-items-center" onClick={() => onSave({ saved: access.saved.filter((x) => x.id !== s.id) })}><Trash2 className="size-4" aria-hidden="true" /></button></span></li>)}
              </ul>
              {!access.saved.length && <p className="mt-2 text-sm text-ink-500">Todavía no hay ninguna.</p>}
            </Panel>
            <Panel title="Plantillas"><Templates config={draft} onChoose={(c) => load(c, "Plantilla")} onCustomize={(c) => { load(c, "Plantilla"); open("funciones"); }} /></Panel>
            <Panel title="Volver a empezar">
              <p className="mb-3 text-sm text-ink-500">Borra lo que recuerda este navegador y vuelve al primer acceso.</p>
              <div className="flex flex-wrap gap-2"><button type="button" className={buttonClass("outline", "sm")} onClick={onForget}><Trash2 className="size-4" aria-hidden="true" /> Borrar todo lo guardado</button></div>
            </Panel>
          </>
        )}
      </div>
      {list.length > 0 && (
        <div data-tour="borrador" className="sticky bottom-3 z-20 mx-auto flex max-w-4xl flex-wrap items-center gap-2 rounded-2xl bg-ink-900 p-3 pr-18 text-white shadow-float sm:pr-3">
          <p className="mr-auto text-sm font-semibold" role="status">{count(list.length, "cambio")} sin aplicar</p>
          <button type="button" className={buttonClass("primary", "sm")} onClick={() => setReviewing(true)}>Revisar cambios</button>
          <button type="button" className="inline-flex min-h-11 items-center gap-1 px-2 text-sm font-semibold underline" onClick={() => { setDraft(current); setMessage("Cambios descartados. Todo sigue como estaba."); }}><Undo2 className="size-4" aria-hidden="true" /> Descartar</button>
        </div>
      )}
      <Sheet open={reviewing} onClose={() => setReviewing(false)} title="Antes de aplicar los cambios">
        {reviewing && (
          <div className="space-y-4">
            {impact(list).map((g) => <Impact key={g.id} group={g} list={list.filter((c) => c.group === g.id)} />)}
            <p className="rounded-xl bg-green-50 p-3 text-sm text-green-900"><b>Lo que no cambia:</b> {pending === 1 ? "la visita pendiente sigue" : `las ${pending} visitas pendientes siguen`} ahí, igual que los documentos, las firmas y el historial. Cada persona conserva en su móvil lo que ya registró.</p>
            {reorganized && <p className="rounded-xl bg-brand-50 p-3 text-sm" data-tour="sin-reasignar"><b>Nada cambia de manos.</b> {willHold > 0 ? `${count(willHold, "visita ya asignada sigue", "visitas ya asignadas siguen")} con las mismas personas, vehículos y rutas que ahora.` : "Lo ya asignado sigue con las mismas personas, vehículos y rutas."} La organización nueva vale para lo que se cree después. Si quieres reorganizar lo demás, en Asignaciones podrás ver antes cómo quedaría y confirmarlo.</p>}
            <div className="flex flex-wrap gap-2"><button type="button" className={buttonClass("primary", "md")} onClick={apply}><Check className="size-5" aria-hidden="true" /> Aplicar {count(list.length, "cambio")}</button><button type="button" className={buttonClass("outline", "md")} onClick={() => setReviewing(false)}>Seguir editando</button></div>
          </div>
        )}
      </Sheet>
    </OptionsProvider>
  );
}

function Impact({ group, list }: { group: ReturnType<typeof groupOf>; list: Change[] }) {
  const effects = [["Para tus trabajadores", group.impact.workers], ["Lo que está en marcha", group.impact.active], ["A partir de ahora", group.impact.future]];
  return (
    <section className="rounded-2xl bg-white p-3 shadow-card">
      <h3 className="mb-2 font-extrabold">{group.title}</h3>
      <ul className="mb-3 space-y-1 text-sm">{list.map((c) => <li key={`${c.id}-${c.scope}`} className="break-words"><b>{c.name}{c.scope ? ` (${c.scope.toLowerCase()})` : ""}:</b> {c.before} → {c.after}</li>)}</ul>
      <dl className="space-y-1 rounded-xl bg-mist p-3 text-sm">{effects.map(([k, v]) => <div key={k}><dt className="inline font-bold">{k}: </dt><dd className="inline">{v}</dd></div>)}</dl>
    </section>
  );
}
