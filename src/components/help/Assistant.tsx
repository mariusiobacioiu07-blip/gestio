"use client";

import { count, word } from "@/features/common/text";
import { ArrowLeft, ArrowRight, Check, ListChecks } from "lucide-react";
import { useState } from "react";
import { Badge, Choice, inputClass, Panel, ProgressBar } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { applyChoices, propose, type Answers, type Question, type Rule } from "@/features/help/recommend";
import { recommendations } from "@/features/help/recommendations";
import { HelpDialog } from "./HelpDialog";
import { useHelp } from "./HelpProvider";

export function AssistantButton() {
  const { setActive } = useHelp();
  return (
    <Panel title="¿No sabes qué elegir?">
      <p className="mb-3 text-ink-500">Responde unas preguntas sobre tu empresa y verás una propuesta explicada. No cambia nada hasta que la apliques.</p>
      <button type="button" data-tour="asistente" aria-haspopup="dialog" onClick={() => setActive({ kind: "asistente" })} className={buttonClass("soft", "md", "w-full px-3 sm:w-auto sm:px-5")}><ListChecks className="size-5" aria-hidden="true" /> Configuración recomendada</button>
    </Panel>
  );
}

export function AssistantDialog() {
  const { setActive, screen } = useHelp();
  const close = () => setActive(undefined);
  const current = screen.current;
  const module = current?.module === "entregas" || current?.module === "recogidas" ? recommendations[current.module] : undefined;
  const [config] = useState(current?.config);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [agreed, setAgreed] = useState(false);
  const [applied, setApplied] = useState<number>();
  if (!module || !current?.applyConfig || !config) return null;
  const questions: Question[] = module.questions;
  const rules = module.rules as Rule<unknown>[];
  const question = questions[index];

  if (question) {
    const answered = Boolean(answers[question.id]?.length);
    return (
      <HelpDialog wide title="Configuración recomendada" note="Reglas fijas: las mismas respuestas dan siempre la misma propuesta." onClose={close}>
        <div className="min-h-0 space-y-4 overflow-y-auto p-4">
          <div><p className="mb-1 text-sm font-bold text-brand-600">Pregunta {index + 1} de {questions.length}</p><ProgressBar label="Preguntas respondidas" value={index} max={questions.length} /></div>
          <fieldset key={question.id}>
            <legend className="mb-2 text-lg font-extrabold">{question.text}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {question.options.map((o) => <Choice key={o.id} type="radio" name={question.id} label={o.label} checked={answers[question.id]?.[0] === o.id} onChange={() => setAnswers({ ...answers, [question.id]: [o.id] })} />)}
            </div>
          </fieldset>
          <div className="flex gap-2">
            <button type="button" disabled={!index} onClick={() => setIndex(index - 1)} className={buttonClass("outline", "md", "disabled:opacity-40")}><ArrowLeft className="size-5" aria-hidden="true" /> Anterior</button>
            <button type="button" disabled={!answered} onClick={() => setIndex(index + 1)} className={buttonClass("primary", "md", "ml-auto disabled:opacity-40")}>{index === questions.length - 1 ? "Ver propuesta" : "Siguiente"} <ArrowRight className="size-5" aria-hidden="true" /></button>
          </div>
          <button type="button" onClick={close} className="min-h-11 text-sm font-semibold text-brand-600 underline">Prefiero configurarlo a mano</button>
        </div>
      </HelpDialog>
    );
  }

  const proposals = propose(rules, config, answers);
  const values = Object.fromEntries(proposals.map((p) => [p.id, chosen[p.id] ?? p.value]));
  const changes = proposals.filter((p) => values[p.id] !== p.current);
  const custom = Boolean((config as { modified?: boolean }).modified);
  const name = (p: (typeof proposals)[number], id: string) => p.options.find((o) => o.id === id)?.label ?? "Otra opción";

  if (applied !== undefined) {
    return (
      <HelpDialog wide title="Configuración aplicada" onClose={close}>
        <div className="space-y-4 p-4" role="status">
          <p className="text-lg">{count(applied, "ajuste cambiado", "ajustes cambiados")}. El resto sigue como estaba. Puedes cambiar cualquiera en Configurar.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass("primary", "md")} onClick={() => { current.goTo("trabajador"); close(); }}>Probarla</button>
            <button type="button" className={buttonClass("soft", "md")} onClick={close}>Cerrar</button>
          </div>
        </div>
      </HelpDialog>
    );
  }
  return (
    <HelpDialog wide title="Tu propuesta" note="Revisa y cambia lo que quieras antes de aplicarla." onClose={close}>
      <div className="min-h-0 space-y-3 overflow-y-auto p-4" tabIndex={0} role="region" aria-label="Propuesta">
        <ul className="space-y-3">
          {proposals.map((p) => {
            const changed = values[p.id] !== p.current;
            return (
              <li key={p.id} className="space-y-2 rounded-2xl bg-white p-3 shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-extrabold">{p.title}</h3><Badge tone={changed ? "blue" : "neutral"}>{changed ? "Cambia" : "Ya está así"}</Badge></div>
                <select aria-label={p.title} className={inputClass} value={values[p.id]} onChange={(e) => setChosen({ ...chosen, [p.id]: e.target.value })}>
                  {p.options.map((o) => <option key={o.id} value={o.id}>{o.label}{o.id === p.value ? " (recomendado)" : ""}</option>)}
                  {!p.options.some((o) => o.id === values[p.id]) && <option value={values[p.id]}>Otra opción</option>}
                </select>
                <p className="text-sm text-ink-700">{p.reason}</p>
                {changed && <p className="text-sm text-ink-500">Ahora tienes: {name(p, p.current)}.</p>}
              </li>
            );
          })}
        </ul>
        {custom && changes.length > 0 && <Choice checked={agreed} onChange={setAgreed} label={`Entiendo que se ${word(changes.length, "cambia", "cambian")} ${count(changes.length, "ajuste")} de mi configuración`} hint="Ya la habías modificado." />}
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!changes.length || (custom && !agreed)} className={buttonClass("primary", "md", "disabled:opacity-40")}
            onClick={() => { current.applyConfig!(applyChoices(rules, config, values)); setApplied(changes.length); }}><Check className="size-5" aria-hidden="true" /> {changes.length ? `Aplicar ${count(changes.length, "cambio")}` : "No hay nada que cambiar"}</button>
          <button type="button" className={buttonClass("outline", "md")} onClick={close}>Dejarlo como está</button>
        </div>
        <button type="button" onClick={() => setIndex(questions.length - 1)} className="min-h-11 text-sm font-semibold text-brand-600 underline">Cambiar mis respuestas</button>
      </div>
    </HelpDialog>
  );
}
