"use client";

/** Editor de reglas «cuando → condición → acción» para cualquier funcionalidad. */
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Field, inputClass, Panel, Sheet } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { uid } from "@/features/deliveries/logic";

export type AnyRule<T extends string, C extends string, A extends string> = { id: string; trigger: T; condition: C; value: string; action: A; active: boolean };
type Item<K extends string> = { id: K; label: string };
/** Dato que necesita una condición además de elegirla. */
export type ConditionField = { label: string; type?: "number" | "text"; options?: Item<string>[] };

const label = (list: readonly Item<string>[], id: string) => list.find((x) => x.id === id)?.label ?? id;

export function RulesEditor<T extends string, C extends string, A extends string>({ rules, onChange, empty, triggers, conditions, actions, actionsFor, fields, forced, warning, explain }: {
  rules: AnyRule<T, C, A>[];
  onChange: (rules: AnyRule<T, C, A>[]) => void;
  empty: AnyRule<T, C, A>;
  triggers: readonly Item<T>[];
  conditions: readonly Item<C>[];
  actions: readonly Item<A>[];
  /** Solo se ofrecen las acciones que tienen consecuencia para cada suceso. */
  actionsFor: (trigger: T) => A[];
  fields: Partial<Record<C, ConditionField>>;
  /** Condición obligada por algunos sucesos. */
  forced?: (trigger: T, draft: AnyRule<T, C, A>) => { condition: C; value: string } | undefined;
  warning?: (rule: AnyRule<T, C, A>) => string | undefined;
  /** Qué permite cada pieza de la regla. */
  explain: (kind: "suceso" | "condicion" | "accion", id: string) => string | undefined;
}) {
  const [draft, setDraft] = useState<AnyRule<T, C, A> | null>(null);
  const save = () => {
    if (!draft) return;
    onChange(draft.id ? rules.map((r) => (r.id === draft.id ? draft : r)) : [...rules, { ...draft, id: uid("rule") }]);
    setDraft(null);
  };
  const field = draft ? fields[draft.condition] : undefined;
  return (
    <Panel title="Cuando ocurra → condición → acción" action={<button type="button" onClick={() => setDraft(empty)} className={buttonClass("soft", "sm")}><Plus className="size-4" aria-hidden="true" /> Añadir regla</button>}>
      <ul className="space-y-2">
        {rules.map((rule) => {
          const name = `${label(triggers, rule.trigger)} → ${label(actions, rule.action)}`;
          const note = warning?.(rule);
          return (
            <li key={rule.id} className={`rounded-xl border border-line p-3 ${rule.active ? "bg-white" : "bg-mist"}`}>
              <p className="font-bold">{name}</p>
              <p className="text-sm text-ink-500">{label(conditions, rule.condition)}{rule.value && ` ${rule.value}`}</p>
              <p className="text-sm text-ink-700">{explain("accion", rule.action)}</p>
              {note && <p className="text-sm font-semibold text-amber-800">{note}</p>}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" className="size-5 accent-brand-600" checked={rule.active} onChange={(e) => onChange(rules.map((r) => (r.id === rule.id ? { ...r, active: e.target.checked } : r)))} />
                  Activa<span className="sr-only">: {name}</span>
                </label>
                <button type="button" onClick={() => setDraft(rule)} className="ml-auto grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-600" aria-label={`Editar regla: ${name}`}><Pencil className="size-4" aria-hidden="true" /></button>
                <button type="button" onClick={() => onChange(rules.filter((r) => r.id !== rule.id))} className="grid size-11 place-items-center rounded-xl bg-red-50 text-red-800" aria-label={`Eliminar regla: ${name}`}><Trash2 className="size-4" aria-hidden="true" /></button>
              </div>
            </li>
          );
        })}
      </ul>
      <Sheet open={Boolean(draft)} onClose={() => setDraft(null)} title={draft?.id ? "Editar regla" : "Nueva regla"}>
        {draft && (
          <div className="space-y-3">
            <Field label="Cuando ocurra">
              <select className={inputClass} value={draft.trigger} onChange={(e) => {
                const trigger = e.target.value as T;
                const allowed = actionsFor(trigger);
                setDraft({ ...draft, trigger, action: allowed.includes(draft.action) ? draft.action : allowed[0], ...forced?.(trigger, draft) });
              }}>
                {triggers.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </Field>
            <p className="text-sm text-ink-700">{explain("suceso", draft.trigger)}</p>
            <Field label="Condición">
              <select className={inputClass} value={draft.condition} disabled={Boolean(forced?.(draft.trigger, draft))} onChange={(e) => setDraft({ ...draft, condition: e.target.value as C, value: "" })}>
                {conditions.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </Field>
            <p className="text-sm text-ink-700">{explain("condicion", draft.condition)}</p>
            {field && (
              <Field label={field.label}>
                {field.options ? (
                  <select className={inputClass} value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })}>
                    <option value="">Elige una opción</option>
                    {field.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </select>
                ) : <input type={field.type ?? "text"} min="0" className={inputClass} value={draft.value} onChange={(e) => setDraft({ ...draft, value: e.target.value })} />}
              </Field>
            )}
            <Field label="Ejecutar acción">
              <select className={inputClass} value={draft.action} onChange={(e) => setDraft({ ...draft, action: e.target.value as A })}>
                {actions.filter((a) => actionsFor(draft.trigger).includes(a.id)).map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </Field>
            <p className="text-sm text-ink-700">{explain("accion", draft.action)}</p>
            <button type="button" onClick={save} disabled={Boolean(field) && !draft.value} className={buttonClass("primary", "md", "w-full disabled:opacity-50")}>Guardar regla</button>
          </div>
        )}
      </Sheet>
    </Panel>
  );
}
