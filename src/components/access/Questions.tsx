"use client";

import { ArrowLeft, ArrowRight, ChevronDown, HelpCircle } from "lucide-react";
import { useState } from "react";
import { Badge, Choice, Panel } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { planned } from "@/features/catalog/catalog";
import { answer, visibleQuestions } from "@/features/catalog/recommend";
import type { Answers } from "@/features/help/recommend";
import { Title } from "./Access";

/** Una pregunta por pantalla. Las siguientes dependen de lo contestado y ninguna respuesta se pierde al volver. */
export function Questions({ answers, onChange, onBack, onDone }: { answers: Answers; onChange: (a: Answers) => void; onBack: () => void; onDone: () => void }) {
  const list = visibleQuestions(answers);
  // Al volver otro día se sigue por la primera sin contestar.
  const [id, setId] = useState(() => (list.find((q) => !answers[q.id]?.length) ?? list[0]).id);
  const index = Math.max(0, list.findIndex((q) => q.id === id));
  const question = list[index];
  const chosen = answers[question.id] ?? [];
  const move = (by: number) => {
    const next = visibleQuestions(answers)[index + by];
    if (!next) return by > 0 ? onDone() : onBack();
    setId(next.id);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const pick = (option: string, on: boolean) => onChange({ ...answers, [question.id]: answer(question, chosen, option, on) });
  return (
    <div data-tour="pregunta">
      <Panel>
        <p className="mb-1 text-sm font-bold text-brand-600">Pregunta {index + 1} de {list.length}</p>
        <fieldset key={question.id} aria-describedby="porque">
          <legend><Title>{question.text}</Title></legend>
          <p id="porque" className="mt-1 mb-3 flex items-start gap-2 text-sm text-ink-700"><HelpCircle className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" /> <span><b>Por qué te lo preguntamos:</b> {question.why}{question.multiple ? " Puedes marcar varias." : ""}</span></p>
          <div className="grid gap-2 sm:grid-cols-2">
            {question.options.map((o) => <Choice key={o.id} type={question.multiple ? "checkbox" : "radio"} name={question.id} label={o.label} hint={o.hint} checked={chosen.includes(o.id)} onChange={(on) => pick(o.id, on)} />)}
          </div>
        </fieldset>
        {question.id === "gestionar" && (
          <details className="group mt-3 rounded-xl border border-line" data-tour="previstas">
            <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-3 font-semibold">Previstas, todavía no existen ({planned.length})<ChevronDown className="ml-auto size-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
            <ul className="grid gap-x-4 gap-y-2 p-3 pt-0 text-sm sm:grid-cols-2">{planned.map((p) => <li key={p.id}><b>{p.name}</b> <Badge tone="neutral">Prevista</Badge><span className="block text-ink-500">{p.short}</span></li>)}</ul>
          </details>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => move(-1)} className={buttonClass("outline", "md")}><ArrowLeft className="size-5" aria-hidden="true" /> Anterior</button>
          <button type="button" onClick={() => move(1)} className={buttonClass(chosen.length ? "primary" : "soft", "md", "ml-auto")}>{index === list.length - 1 ? "Ver mi propuesta" : chosen.length ? "Siguiente" : question.optional ? "Seguir sin marcar" : "No lo sé, seguir"} <ArrowRight className="size-5" aria-hidden="true" /></button>
        </div>
      </Panel>
      {index > 0 && <button type="button" onClick={onDone} className="mt-2 min-h-11 px-1 text-sm font-semibold text-brand-600 underline">Terminar aquí y ver la propuesta</button>}
    </div>
  );
}
