"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { help } from "@/content/help/es";
import { aboutOption, contextRoot, startChat, type Turn } from "@/features/help/chat";
import type { Place } from "@/features/help/types";
import type { PickupConfig } from "@/features/pickups/config";
import { AssistantDialog } from "./Assistant";
import { Chat } from "./Chat";
import { HelpDialog } from "./HelpDialog";
import { useHelp } from "./HelpProvider";
import { bringIntoView, findAnchor, reach } from "./navigate";
import { OptionDialog } from "./OptionDialog";
import { Spotlight } from "./Spotlight";
import { TourCard } from "./TourCard";

// La conversación se conserva al cerrar el panel y se pierde al recargar.
let memory: { root: string; turns: Turn[] } | undefined;

/** Lo que se abre al pedir ayuda. Se carga aparte del resto del sitio. */
export default function HelpLayer() {
  const { active, setActive, context, now, screen } = useHelp();
  const root = contextRoot(help, context);
  const [turns, setTurns] = useState<Turn[]>(() => (memory && (memory.turns.length > 1 || memory.root === root) ? memory.turns : startChat(help, context)));
  useEffect(() => { memory = { root, turns }; }, [root, turns]);

  const asked = active?.kind === "chat" ? active.option : undefined;
  useEffect(() => {
    if (!asked) return;
    setTurns((t) => aboutOption(t, asked, now()));
    setActive({ kind: "chat", view: "preguntar" });
  }, [asked, now, setActive]);

  if (!active) return null;
  if (active.kind === "opcion") return <OptionDialog id={active.id} />;
  if (active.kind === "chat") return <Chat view={active.view} turns={turns} setTurns={setTurns} />;
  if (active.kind === "asistente") return <AssistantDialog />;
  if (active.kind === "lugar") return <GoTo place={active.place} />;
  if (active.kind === "tour") {
    const modules = (screen.current?.config as Partial<PickupConfig> | undefined)?.modules;
    const whole = help.tours.find((t) => t.id === active.id)!;
    // Los recorridos de la empresa solo enseñan lo que ha elegido.
    const tour = { ...whole, steps: whole.steps.filter((s) => !s.needs || !modules || modules[s.needs]) };
    return <TourCard tour={tour} index={Math.min(active.step, tour.steps.length - 1)} />;
  }
  const tip = help.tips.find((t) => t.id === active.id)!;
  return (
    <HelpDialog title={tip.title} onClose={() => setActive(undefined)}>
      <div className="min-h-0 space-y-4 overflow-y-auto p-4 pb-6" tabIndex={0} role="region" aria-label="Explicación">
        <p className="text-lg">{tip.what}</p>
        <section><h3 className="mb-1 font-extrabold">Qué cambia</h3>
          <dl className="space-y-2">{tip.effects.map((e) => <div key={e.option} className="rounded-xl bg-white p-3 shadow-card"><dt className="font-bold">{e.option}</dt><dd className="text-ink-700">{e.result}</dd></div>)}</dl>
        </section>
        <section><h3 className="mb-1 font-extrabold">Ejemplos</h3>
          <ul className="space-y-1">{tip.examples.map((e) => <li key={e.sector}><b>{e.sector}:</b> {e.text}</li>)}</ul>
        </section>
        <section><h3 className="mb-1 font-extrabold">Cuándo conviene</h3><p>{tip.when}</p></section>
      </div>
    </HelpDialog>
  );
}

/** «Llévame allí»: abre la pantalla y señala el sitio unos segundos. */
function GoTo({ place }: { place: Place }) {
  const { setActive, screen, goToStep } = useHelp();
  const router = useRouter();
  const [state, setState] = useState<"yendo" | "visto" | "ausente">("yendo");
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    reach(place, { screen: () => screen.current, goToStep: () => goToStep.current, push: router.push, cancelled: () => cancelled }).then((el) => {
      if (cancelled) return;
      if (el) {
        bringIntoView(el);
        if (!el.matches("button,a,input,select")) el.tabIndex = -1;
        el.focus({ preventScroll: true });
      }
      setState(el || !place.anchor ? "visto" : "ausente");
      timer = setTimeout(() => setActive(undefined), el ? 3000 : place.anchor ? 5000 : 0);
    });
    return () => { cancelled = true; clearTimeout(timer); };
  }, [place, screen, goToStep, router, setActive]);
  return (
    <>
      {state === "visto" && place.anchor && <Spotlight dim={false} target={() => findAnchor(place.anchor!)} />}
      <p role="status" className={state === "ausente" ? "fixed inset-x-4 bottom-20 z-50 mx-auto max-w-md rounded-2xl bg-ink-900 p-3 text-center font-semibold text-white" : "sr-only"}>
        {state === "yendo" ? "Abriendo…" : state === "visto" ? `Estás en: ${place.label}` : "Esa opción no está visible con la configuración o los datos actuales."}
      </p>
    </>
  );
}
