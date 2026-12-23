"use client";

import { count } from "@/features/common/text";
import { ArrowLeft, Check, Footprints, Info, MapPin, Pause, Play, RotateCcw, SendHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge, Segmented } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { help, helpIndex } from "@/content/help/es";
import { ask, back, choose, startChat, type Choice, type Turn } from "@/features/help/chat";
import type { ModuleId, Status, View } from "@/features/help/types";
import { useHelp } from "./HelpProvider";
import { HelpDialog } from "./HelpDialog";

const statusText: Record<Status, string | undefined> = { disponible: undefined, simulado: "Simulado en la demostración", futuro: "Todavía no existe" };
const moduleName: Record<ModuleId, string> = { general: "La web", configuracion: "Configuración de la empresa", entregas: "Entregas", recogidas: "Recogidas" };
const viewName: Record<View, string> = { visitante: "Visitante", config: "Configuración", empresa: "Empresa", trabajador: "Trabajador", almacen: "Almacén" };

export function Chat({ view, turns, setTurns }: { view: "preguntar" | "recorridos"; turns: Turn[]; setTurns: (turns: Turn[]) => void }) {
  const { setActive, context } = useHelp();
  return (
    <HelpDialog title="Ayuda de Gestio" note="Respuestas preparadas. No contesta una persona ni una inteligencia artificial." onClose={() => setActive(undefined)}>
      <div className="px-4 pt-3">
        <Segmented label="Tipo de ayuda" value={view} onChange={(next) => setActive({ kind: "chat", view: next })} options={[{ id: "preguntar", label: "Preguntar" }, { id: "recorridos", label: "Recorridos guiados" }]} />
        <p className="mt-2 text-xs font-semibold text-ink-500">Estás en: {moduleName[context.module]}{context.view === "visitante" ? "" : ` · ${viewName[context.view]}`}</p>
      </div>
      {view === "preguntar" ? <Talk turns={turns} setTurns={setTurns} /> : <TourList />}
    </HelpDialog>
  );
}

function Talk({ turns, setTurns }: { turns: Turn[]; setTurns: (turns: Turn[]) => void }) {
  const { setActive, context, now } = useHelp();
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (turns.length > 1) end.current?.scrollIntoView({ block: "start" }); }, [turns]);
  const pick = (choice: Choice) => (choice.tour ? setActive({ kind: "tour", id: choice.tour, step: 0 }) : setTurns(choose(help, turns, choice, now())));
  const current = turns.at(-1)!;
  return (
    <>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4" role="log" aria-label="Conversación" tabIndex={0}>
        {turns.map((turn) => {
          const { article, option } = turn;
          const place = article?.place ?? turn.place;
          const now = turn === current;
          return (
            <div key={turn.id} ref={now ? end : undefined} className="space-y-2">
              {turn.said && <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-3 py-2 break-words text-white">{turn.said}</p>}
              <div className="max-w-[95%] space-y-2 rounded-2xl rounded-bl-md bg-white p-3 shadow-card">
                {article && turn.said !== article.question && <p className="font-bold">{article.question}</p>}
                {turn.text.map((t) => <p key={t}>{t}</p>)}
                {article && statusText[article.status] && <Badge tone={article.status === "futuro" ? "amber" : "blue"}>{statusText[article.status]}</Badge>}
                {(place || article?.tour || option) && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {place && <button type="button" className={buttonClass("primary", "sm")} onClick={() => setActive({ kind: "lugar", place })}><MapPin className="size-4" aria-hidden="true" /> Llévame allí<span className="sr-only">: {place.label}</span></button>}
                    {option && <button type="button" className={buttonClass("soft", "sm")} onClick={() => setActive({ kind: "opcion", id: option })}><Info className="size-4" aria-hidden="true" /> Explicación completa</button>}
                    {article?.tour && <button type="button" className={buttonClass("soft", "sm")} onClick={() => setActive({ kind: "tour", id: article.tour!, step: 0 })}><Footprints className="size-4" aria-hidden="true" /> Enséñame paso a paso</button>}
                  </div>
                )}
              </div>
              {now && turn.choices.length > 0 && (
                <ul className="flex flex-wrap gap-2" aria-label="Respuestas rápidas">
                  {turn.choices.map((c) => <li key={c.label}><button type="button" onClick={() => pick(c)} className="min-h-11 rounded-2xl border border-brand-600 bg-white px-3 py-2 text-left text-sm font-semibold text-brand-600">{c.label}</button></li>)}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      <div className="border-t border-line bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {turns.length > 1 && (
          <div className="mb-1 flex gap-4 text-sm font-semibold text-brand-600">
            <button type="button" onClick={() => setTurns(back(turns))} className="inline-flex min-h-11 items-center gap-1"><ArrowLeft className="size-4" aria-hidden="true" /> Volver atrás</button>
            <button type="button" onClick={() => setTurns(startChat(help, context))} className="inline-flex min-h-11 items-center gap-1"><RotateCcw className="size-4" aria-hidden="true" /> Empezar de nuevo</button>
          </div>
        )}
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setTurns(ask(help, helpIndex, turns, text, now())); setText(""); }}>
          <input aria-label="Escribe tu pregunta" placeholder="Escribe tu pregunta" maxLength={300} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-base" />
          <button type="submit" aria-label="Preguntar" className={buttonClass("primary", "sm")}><SendHorizontal className="size-5" aria-hidden="true" /></button>
        </form>
      </div>
    </>
  );
}

function TourList() {
  const { setActive, context, progress } = useHelp();
  const order = (["general", "configuracion", "entregas", "recogidas"] as ModuleId[]).sort((a, b) => Number(b === context.module) - Number(a === context.module));
  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4" tabIndex={0} role="region" aria-label="Lista de recorridos">
      {order.map((module) => (
        <section key={module}>
          <h3 className="mb-2 font-extrabold">{moduleName[module]}</h3>
          <ul className="space-y-2">
            {help.tours.filter((t) => t.module === module).map((tour) => {
              const saved = progress?.tours[tour.id];
              const paused = saved?.state === "pausado" && saved.step < tour.steps.length;
              const start = (step: number) => setActive({ kind: "tour", id: tour.id, step });
              return (
                <li key={tour.id} className="rounded-2xl bg-white p-3 shadow-card">
                  <p className="flex flex-wrap items-center justify-between gap-2"><b>{tour.title}</b>{saved && <Badge tone={saved.state === "hecho" ? "green" : "neutral"}>{saved.state === "hecho" ? <><Check className="size-3.5" aria-hidden="true" /> Hecho</> : paused ? <><Pause className="size-3.5" aria-hidden="true" /> Paso {saved.step + 1} de {tour.steps.length}</> : "Saltado"}</Badge>}</p>
                  <p className="mb-2 text-sm text-ink-500">{tour.summary} {count(tour.steps.length, "paso")}.</p>
                  <div className="flex flex-wrap gap-2">
                    {paused && saved.step > 0 && <button type="button" className={buttonClass("primary", "sm")} onClick={() => start(saved.step)}><Play className="size-4" aria-hidden="true" /> Continuar<span className="sr-only"> {tour.title}</span></button>}
                    <button type="button" className={buttonClass("soft", "sm")} onClick={() => start(0)}>{saved ? <><RotateCcw className="size-4" aria-hidden="true" /> Repetir</> : <><Play className="size-4" aria-hidden="true" /> Empezar</>}<span className="sr-only"> {tour.title}</span></button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
