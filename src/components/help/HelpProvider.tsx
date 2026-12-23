"use client";

/** Punto único de la ayuda. Vive en la raíz del sitio, así que sirve a cualquier pantalla presente o futura. */
import { CircleHelp } from "lucide-react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { emptyProgress, parseProgress, progressKey, type Progress } from "@/features/help/progress";
import type { GroupId } from "@/features/catalog/types";
import type { Answers } from "@/features/help/recommend";
import type { HelpContext, ModuleId, Phase, Place, View } from "@/features/help/types";
import type { PickupConfig } from "@/features/pickups/config";

/** Lo que una pantalla cuenta a la ayuda: qué se ve y cómo moverse por ella. */
export type HelpScreen = { module: ModuleId; tab: string; goTo: (tab: string) => void; config?: unknown; applyConfig?: (config: unknown) => void;
  /** Momento del primer acceso: los recorridos avanzan cuando la persona pasa al siguiente. */
  phase?: Phase;
  answers?: Answers;
  /** Atiende un sitio sin salir de la pantalla. Devuelve falso si no es suyo. */
  visit?: (place: Partial<Place>) => boolean;
};
export type Active =
  | { kind: "chat"; view: "preguntar" | "recorridos"; /** Opción sobre la que se pregunta. */ option?: string }
  | { kind: "opcion"; id: string }
  | { kind: "tip"; id: string }
  | { kind: "tour"; id: string; step: number }
  | { kind: "asistente" }
  | { kind: "lugar"; place: Place };

type HelpValue = {
  active?: Active;
  setActive: (active?: Active) => void;
  context: HelpContext;
  /** El contexto con lo que hay en pantalla en este instante. */
  now: () => HelpContext;
  group: React.RefObject<GroupId | undefined>;
  phase?: Phase;
  screen: React.RefObject<HelpScreen | undefined>;
  goToStep: React.RefObject<((step: number) => void) | undefined>;
  register: (screen?: HelpScreen) => void;
  /** Sin definir hasta leer lo guardado en este navegador. */
  progress?: Progress;
  updateProgress: (change: (p: Progress) => Progress) => void;
};
const Context = createContext<HelpValue | null>(null);
export function useHelp() {
  const value = useContext(Context);
  if (!value) throw new Error("useHelp requiere <HelpProvider>");
  return value;
}

// Los contenidos y el buscador solo se cargan al pedir ayuda.
const HelpLayer = dynamic(() => import("./HelpLayer"), { ssr: false });

export function HelpProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [active, setActive] = useState<Active>();
  const [tab, setTab] = useState<{ module: ModuleId; tab: string; phase?: Phase }>();
  const group = useRef<GroupId | undefined>(undefined);
  const [progress, setProgress] = useState<Progress>();
  const screen = useRef<HelpScreen | undefined>(undefined);
  const goToStep = useRef<((step: number) => void) | undefined>(undefined);

  useEffect(() => {
    try { setProgress(parseProgress(localStorage.getItem(progressKey))); } catch { setProgress(emptyProgress()); }
  }, []);
  const updateProgress = useCallback((change: (p: Progress) => Progress) => setProgress((p) => {
    const next = change(p ?? emptyProgress());
    // Si el navegador no deja guardar, el recorrido funciona igual durante esta visita.
    try { localStorage.setItem(progressKey, JSON.stringify(next)); } catch { /* sin almacenamiento */ }
    return next;
  }), []);
  const register = useCallback((next?: HelpScreen) => {
    screen.current = next;
    setTab((old) => (old?.module === next?.module && old?.tab === next?.tab && old?.phase === next?.phase ? old : next && { module: next.module, tab: next.tab, phase: next.phase }));
  }, []);

  const phase = tab?.phase;
  const section = pathname.split("/")[2];
  const context = useMemo<HelpContext>(
    () => (tab ? { module: tab.module, view: tab.tab as View } : { module: section === "entregas" || section === "recogidas" ? section : "general", view: "visitante" }),
    [tab, section],
  );
  const now = useCallback((): HelpContext => {
    const config = screen.current?.config as Partial<PickupConfig> | undefined;
    return { ...context, group: group.current, answers: screen.current?.answers, config: config?.shared && config.modules ? (config as PickupConfig) : undefined };
  }, [context]);
  const value = useMemo(() => ({ active, setActive, context, now, group, phase, screen, goToStep, register, progress, updateProgress }), [active, context, now, phase, register, progress, updateProgress]);
  return (
    <Context.Provider value={value}>
      {children}
      <Launcher />
      {active && <HelpLayer />}
    </Context.Provider>
  );
}

/** Una pantalla con perspectivas se da a conocer a la ayuda. */
export function useHelpScreen(screen: HelpScreen) {
  const { register } = useHelp();
  useEffect(() => register(screen));
  useEffect(() => () => register(undefined), [register]);
}
/** Un asistente por pasos permite que la ayuda lleve a uno concreto. */
export function useHelpSteps(setStep: (step: number) => void) {
  const { goToStep } = useHelp();
  useEffect(() => {
    goToStep.current = setStep;
    return () => { goToStep.current = undefined; };
  }, [goToStep, setStep]);
}

/** Apartado de la configuración que se está viendo: «estas opciones» en el chat son las suyas. */
export function useHelpGroup(id?: GroupId) {
  const { group } = useHelp();
  useEffect(() => { group.current = id; return () => { group.current = undefined; }; }, [group, id]);
}

export function HelpButton({ className, children }: { className?: string; children: React.ReactNode }) {
  const { setActive } = useHelp();
  return <button type="button" aria-haspopup="dialog" onClick={() => setActive({ kind: "chat", view: "preguntar" })} className={className}>{children}</button>;
}

/** Botón flotante. Se aparta al bajar por la página para no tapar lo que se está usando. */
function Launcher() {
  const { active } = useHelp();
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    let calm: ReturnType<typeof setTimeout>;
    const onScroll = () => {
      const y = window.scrollY;
      const atEnd = y + window.innerHeight >= document.documentElement.scrollHeight - 40;
      if (Math.abs(y - last) > 6) setHidden(y > last && y > 80 && !atEnd);
      if (atEnd) setHidden(false);
      last = y;
      clearTimeout(calm);
      calm = setTimeout(() => setHidden(false), 1500);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); clearTimeout(calm); };
  }, []);
  if (active?.kind === "tour") return null;
  return (
    <div data-help="boton" className={`fixed right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 transition-transform duration-200 focus-within:translate-y-0 motion-reduce:transition-none sm:right-6 sm:bottom-6 ${hidden ? "translate-y-28" : ""}`}>
      <HelpButton className="flex size-13 items-center justify-center gap-2 rounded-full bg-ink-900 font-bold text-white shadow-float sm:h-13 sm:w-auto sm:px-5">
        <CircleHelp className="size-6" aria-hidden="true" /><span className="sr-only sm:not-sr-only">Ayuda</span>
      </HelpButton>
    </div>
  );
}
