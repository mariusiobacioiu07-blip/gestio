"use client";

import { ArrowLeft, ArrowRight, Check, Hand, Pause, SkipForward } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ProgressBar } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { withTour } from "@/features/help/progress";
import type { Tour } from "@/features/help/types";
import { useHelp } from "./HelpProvider";
import { bringIntoView, findAnchor, reach } from "./navigate";
import { Spotlight } from "./Spotlight";

/** Recorrido guiado sobre la interfaz real. «Siguiente» funciona siempre, se haya practicado o no. */
export function TourCard({ tour, index }: { tour: Tour; index: number }) {
  const { setActive, updateProgress, screen, goToStep, phase } = useHelp();
  const router = useRouter();
  const step = tour.steps[index];
  const last = index === tour.steps.length - 1;
  // Lo encontrado vale solo para su paso: al avanzar, el marco no señala ni un instante lo del anterior.
  const [found, setFound] = useState<{ step: number; how: "visto" | "ausente" }>();
  const state = found?.step === index ? found.how : "buscando";
  const title = useRef<HTMLHeadingElement>(null);

  const go = (next: number) => {
    updateProgress((p) => withTour(p, tour.id, { step: next, state: "pausado" }));
    setActive({ kind: "tour", id: tour.id, step: next });
  };
  const leave = (how: "pausado" | "hecho" | "saltado") => {
    updateProgress((p) => withTour(p, tour.id, { step: how === "pausado" ? index : 0, state: how }));
    setActive(undefined);
  };
  const actions = useRef({ go, leave });
  actions.current = { go, leave };

  // Hueco al final para que cualquier elemento pueda quedar por encima de la tarjeta.
  useEffect(() => {
    document.body.style.paddingBottom = "70dvh";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) actions.current.leave("pausado"); };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.paddingBottom = ""; document.removeEventListener("keydown", onKey); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setFound(undefined);
    title.current?.focus({ preventScroll: true });
    reach({ ...step, href: tour.href }, { screen: () => screen.current, goToStep: () => goToStep.current, push: router.push, cancelled: () => cancelled }).then((el) => {
      if (cancelled) return;
      setFound({ step: index, how: el ? "visto" : "ausente" });
      if (el) bringIntoView(el);
    });
    return () => { cancelled = true; };
    // El paso se vuelve a crear en cada pintado, pero no cambia mientras no cambie su posición.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tour.id, index, tour.href, screen, goToStep, router]);

  // Durante el primer acceso, el recorrido acompaña: si la persona pasa de fase, la explicación la sigue.
  const seen = useRef(phase);
  useEffect(() => {
    if (phase === seen.current) return;
    seen.current = phase;
    const next = tour.steps.findIndex((s, i) => i > index && s.phase === phase);
    if (step.phase && phase !== step.phase && next > 0) actions.current.go(next);
  }, [phase, tour.steps, index, step.phase]);

  // Al practicar la acción, el recorrido sigue solo.
  useEffect(() => {
    if (!step.practice || !step.anchor || last) return;
    let timer: ReturnType<typeof setTimeout>;
    const onClick = (e: MouseEvent) => {
      if (!e.isTrusted || !(e.target as Element).closest(`[data-tour="${step.anchor}"]`)) return;
      clearTimeout(timer);
      timer = setTimeout(() => actions.current.go(index + 1), 600);
    };
    document.addEventListener("click", onClick, true);
    return () => { clearTimeout(timer); document.removeEventListener("click", onClick, true); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tour.id, index, last]);

  return (
    <>
      {state === "visto" && step.anchor && <Spotlight target={() => findAnchor(step.anchor!)} />}
      <div role="dialog" aria-labelledby="recorrido-titulo" aria-describedby="recorrido-texto" data-help="recorrido"
        className="fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-50 mx-auto max-h-[60dvh] max-w-md overflow-y-auto rounded-3xl bg-white p-4 shadow-float sm:right-6 sm:bottom-6 sm:left-auto sm:w-[26rem]">
        <p className="mb-1 text-sm font-bold text-brand-600">{tour.title} · {index + 1} de {tour.steps.length}</p>
        <ProgressBar label="Progreso del recorrido" value={index + 1} max={tour.steps.length} />
        <div aria-live="polite">
          <h2 id="recorrido-titulo" ref={title} tabIndex={-1} className="mt-3 text-lg font-extrabold outline-none">{step.title}</h2>
          <p id="recorrido-texto" className="text-ink-700">{step.text}</p>
          {step.practice && state === "visto" && <p className="mt-2 flex items-start gap-2 rounded-xl bg-brand-50 p-2 text-sm font-semibold"><Hand className="size-5 shrink-0 text-brand-600" aria-hidden="true" /> {step.practice}</p>}
          {step.anchor && state === "ausente" && <p className="mt-2 rounded-xl bg-amber-50 p-2 text-sm text-amber-900">Ahora mismo no está en pantalla, por la configuración o porque ya se ha hecho. Puedes seguir.</p>}
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <button type="button" disabled={index === 0} onClick={() => go(index - 1)} className={buttonClass("outline", "sm", "disabled:opacity-40")}><ArrowLeft className="size-4" aria-hidden="true" /> Anterior</button>
          {last
            ? <button type="button" onClick={() => leave("hecho")} className={buttonClass("primary", "sm")}><Check className="size-4" aria-hidden="true" /> Finalizar</button>
            : <button type="button" onClick={() => go(index + 1)} className={buttonClass("primary", "sm")}>Siguiente <ArrowRight className="size-4" aria-hidden="true" /></button>}
        </div>
        <div className="mt-1 flex justify-between gap-2 text-sm font-semibold text-ink-700">
          <button type="button" onClick={() => leave("pausado")} className="inline-flex min-h-11 items-center gap-1"><Pause className="size-4" aria-hidden="true" /> Pausar</button>
          {!last && <button type="button" onClick={() => leave("saltado")} className="inline-flex min-h-11 items-center gap-1"><SkipForward className="size-4" aria-hidden="true" /> Saltar recorrido</button>}
        </div>
      </div>
    </>
  );
}
