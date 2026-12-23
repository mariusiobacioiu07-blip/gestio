"use client";

/** Primer acceso de un empresario: bienvenida, preguntas, propuesta, ajustes, resumen y panel. */
import { ArrowRight, Compass, LogIn, Settings2, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { DemoShell } from "@/components/demo/DemoShell";
import { Panel, ProgressBar, Sheet } from "@/components/demo/ui";
import { templateConfig } from "@/components/config/Templates";
import { useHelp, useHelpScreen } from "@/components/help/HelpProvider";
import { buttonClass } from "@/components/ui/Button";
import { activeModules, groupsFor } from "@/features/catalog/catalog";
import { build, relevant } from "@/features/catalog/recommend";
import { configKey, parse, serialize, type Access } from "@/features/catalog/storage";
import type { GroupId } from "@/features/catalog/types";
import type { Phase, Place } from "@/features/help/types";
import { savePresets } from "@/features/deliveries/presets";
import type { PickupConfig } from "@/features/pickups/config";
import { PickupsProvider } from "@/features/pickups/store";
import { CompanyPanel } from "./CompanyPanel";
import { Proposal } from "./Proposal";
import { Questions } from "./Questions";
import { Adjust, Review } from "./Review";

const fresh = (): Access => ({ answers: {}, config: templateConfig("profesional", { entregas: true, recogidas: true }), saved: [], done: false });
const steps: { id: Phase; label: string }[] = [{ id: "bienvenida", label: "Bienvenida" }, { id: "preguntas", label: "Tu empresa" }, { id: "propuesta", label: "Propuesta" }, { id: "ajustes", label: "Ajustes" }, { id: "resumen", label: "Resumen" }];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function Demo({ today }: { today: string }) {
  const [access, setAccess] = useState<Access>(fresh);
  const [found, setFound] = useState<Access>();
  const [phase, setPhase] = useState<Phase>("entrada");
  const [group, setGroup] = useState<GroupId>("funciones");
  /** Propuesta que se hizo con unas respuestas: si nadie la ha tocado, se rehace sola al cambiarlas. */
  const [proposed, setProposed] = useState<PickupConfig>();
  const [round, setRound] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const { setActive } = useHelp();

  useEffect(() => { try { setFound(parse(localStorage.getItem(configKey))); } catch { /* sin almacenamiento */ } }, []);
  // Se recuerda la configuración, nunca lo que se hace con ella. Si el navegador no deja, todo funciona igual.
  const save = useCallback((next: Access) => { setAccess(next); try { localStorage.setItem(configKey, serialize(next)); } catch { /* sin almacenamiento */ } }, []);
  const go = (next: Phase) => {
    setPhase(next);
    requestAnimationFrame(() => { window.scrollTo({ top: 0, behavior: "instant" }); top.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true }); });
  };
  const setConfig = (config: PickupConfig) => save({ ...access, config });
  const propose = () => { const config = build(access.answers); setProposed(config); save({ ...access, config }); };
  const toProposal = () => { if (Object.keys(relevant(access.answers)).length && (!proposed ? !access.config.modified : same(proposed, access.config))) propose(); go("propuesta"); };
  const forget = () => { savePresets([]); try { localStorage.removeItem(configKey); } catch { /* sin almacenamiento */ } setAccess(fresh()); setFound(undefined); setProposed(undefined); setConfirming(false); setPhase("entrada"); };

  const visit = (place: Partial<Place>) => {
    if (phase === "panel" || !place.href?.startsWith("/primer-acceso")) return false;
    if (place.group) { const list = groupsFor(activeModules(access.config)); setGroup(list.some((g) => g.id === place.group) ? place.group : "funciones"); if (phase !== "ajustes" || group !== place.group) go("ajustes"); }
    else if (place.phase === "panel") { save({ ...access, done: true }); go("panel"); }
    else if (place.phase && place.phase !== phase) { if (place.phase === "propuesta") toProposal(); else go(place.phase); }
    return true;
  };
  const screen = { module: "configuracion" as const, tab: "config", goTo: () => {}, config: access.config, answers: access.answers, phase, visit };

  if (phase === "panel")
    return (
      <PickupsProvider key={round} today={today} config={access.config} live>
        <CompanyPanel access={access} save={save} onRestart={() => { setRound(round + 1); forget(); }} />
      </PickupsProvider>
    );
  const at = steps.findIndex((s) => s.id === phase);
  return (
    <DemoShell name="Primer acceso" backHref="/" tabs={[]} tab="" onTab={() => {}} onReset={() => setConfirming(true)} welcome={false}
      note="Demostración con datos ficticios. Este navegador recuerda tu configuración para que puedas seguir otro día. No se envía nada.">
      <ScreenHelp {...screen} />
      <div ref={top} className="mx-auto max-w-3xl space-y-4">
        {at > 0 && (
          <div>
            <ProgressBar label="Progreso de la configuración" value={at} max={steps.length} />
            <ol className="mt-1 flex justify-between text-xs font-semibold text-ink-500">{steps.slice(1).map((s) => <li key={s.id} aria-current={s.id === phase ? "step" : undefined} className="aria-[current=step]:text-brand-600">{s.label}</li>)}</ol>
          </div>
        )}
        {phase === "entrada" && (
          <Panel>
            <Title>Entra en Gestio</Title>
            <p className="mt-1 mb-4 text-ink-700">Este acceso es simulado: no hay cuentas todavía, así que no te pedimos correo ni contraseña.</p>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap" data-tour="entrada">
              {found?.done && <button type="button" className={buttonClass("primary", "lg")} onClick={() => { save(found); go("panel"); }}><LogIn className="size-5" aria-hidden="true" /> Entrar en mi panel</button>}
              {found && !found.done && <button type="button" className={buttonClass("primary", "lg")} onClick={() => { save(found); go("preguntas"); }}><LogIn className="size-5" aria-hidden="true" /> Seguir donde lo dejé</button>}
              <button type="button" className={buttonClass(found ? "outline" : "primary", "lg")} onClick={() => { if (found) forget(); go("bienvenida"); }}><LogIn className="size-5" aria-hidden="true" /> {found ? "Entrar como otra empresa nueva" : "Entrar por primera vez"}</button>
            </div>
            {found && <p className="mt-3 text-sm text-ink-500">Entrar como otra empresa borra la configuración y las asignaciones habituales guardadas en este navegador.</p>}
            {found && <button type="button" onClick={forget} className="mt-1 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-600 underline"><Trash2 className="size-4" aria-hidden="true" /> Borrar lo guardado</button>}
          </Panel>
        )}
        {phase === "bienvenida" && (
          <div data-tour="bienvenida">
          <Panel>
            <Settings2 className="mb-3 size-10 text-brand-600" aria-hidden="true" />
            <Title>Configura Gestio a tu manera.</Title>
            <p className="mt-2 text-lg text-ink-700">Selecciona únicamente las funcionalidades que necesita tu empresa. Podrás activar, desactivar o modificar cualquier opción más adelante desde Configuración.</p>
            <ul className="my-4 space-y-1 text-ink-700">
              <li><b>1.</b> Unas preguntas sobre cómo trabajas.</li><li><b>2.</b> Una propuesta con sus motivos.</li><li><b>3.</b> Tú decides qué se queda.</li>
            </ul>
            <p className="mb-4 rounded-xl bg-brand-50 p-3 text-sm">Se configura una vez y vale para todos los días. Quién trabaja en cada jornada se decide aparte, en «Asignaciones».</p>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <button type="button" className={buttonClass("primary", "lg")} onClick={() => go("preguntas")}>Empezar <ArrowRight className="size-5" aria-hidden="true" /></button>
              <button type="button" className={buttonClass("soft", "lg")} onClick={() => setActive({ kind: "tour", id: "configuracion.inicio", step: 0 })}><Compass className="size-5" aria-hidden="true" /> Empezar con guía</button>
            </div>
            <button type="button" onClick={() => go("propuesta")} className="mt-2 min-h-11 text-left text-sm font-semibold text-brand-600 underline">Prefiero elegir una plantilla sin contestar preguntas</button>
          </Panel>
          </div>
        )}
        {phase === "preguntas" && <Questions answers={access.answers} onChange={(answers) => save({ ...access, answers })} onBack={() => go("bienvenida")} onDone={toProposal} />}
        {phase === "propuesta" && (
          <Proposal access={access} stale={Object.keys(relevant(access.answers)).length > 0 && !same(build(access.answers), access.config)} onPropose={propose} onChoose={(config) => { setConfig(config); go("resumen"); }}
            onAdjust={(config) => { if (config) setConfig(config); setGroup("funciones"); go("ajustes"); }} onAccept={() => go("resumen")} onQuestions={() => go("preguntas")} onBack={() => go(Object.keys(access.answers).length ? "preguntas" : "bienvenida")} />
        )}
        {phase === "ajustes" && <Adjust access={access} group={group} setGroup={(id) => { setGroup(id); go("ajustes"); }} change={setConfig} onBack={() => go("propuesta")} onDone={() => go("resumen")} />}
        {phase === "resumen" && <Review access={access} today={today} onEdit={(id) => { setGroup(id); go("ajustes"); }} onBack={() => go("ajustes")} onDone={() => { save({ ...access, done: true }); go("panel"); }} />}
      </div>
      <Sheet open={confirming} onClose={() => setConfirming(false)} title="¿Empezar de nuevo?">
        <p className="mb-4 text-ink-700">Se borran las respuestas, la configuración y las asignaciones habituales guardadas en este navegador.</p>
        <div className="flex flex-wrap gap-2"><button type="button" className={buttonClass("primary", "md")} onClick={forget}>Sí, empezar de nuevo</button><button type="button" className={buttonClass("soft", "md")} onClick={() => setConfirming(false)}>Cancelar</button></div>
      </Sheet>
    </DemoShell>
  );
}
/** La ayuda se registra solo mientras se ve esta pantalla: el panel registra la suya. */
function ScreenHelp(screen: Parameters<typeof useHelpScreen>[0]) { useHelpScreen(screen); return null; }
/** Título que recibe el foco al cambiar de paso. */
export const Title = ({ children }: { children: React.ReactNode }) => <h1 tabIndex={-1} className="text-2xl font-extrabold tracking-tight outline-none sm:text-3xl">{children}</h1>;

/** Se monta en el navegador porque los datos de ejemplo usan la fecha de hoy. */
export function AccessDemo() {
  const [today, setToday] = useState<string>();
  useEffect(() => {
    const now = new Date();
    setToday(new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10));
  }, []);
  if (!today) return <p className="grid min-h-dvh place-items-center bg-mist font-semibold">Cargando la demostración…</p>;
  return <Demo today={today} />;
}
