/**
 * Configuración recomendada: reglas fijas, sin inteligencia artificial. Las mismas respuestas dan
 * siempre la misma propuesta, cada una con su motivo, y nada se aplica hasta que la persona lo decide.
 */
export type Question = { id: string; text: string; options: { id: string; label: string; hint?: string }[]; multiple?: boolean };
export type Answers = Record<string, string[]>;
export type Rule<C> = {
  id: string;
  title: string;
  options: { id: string; label: string }[];
  recommend: (answers: Answers) => { value: string; reason: string };
  /** Valor actual, para comparar antes de cambiar nada. */
  read: (config: C) => string;
  write: (config: C, value: string) => C;
};
export type Proposal = { id: string; title: string; options: { id: string; label: string }[]; value: string; reason: string; current: string };

export const has = (answers: Answers, question: string, option: string) => (answers[question] ?? []).includes(option);
export const unanswered = (questions: Question[], answers: Answers) => questions.filter((q) => !q.multiple && !answers[q.id]?.length);

export const propose = <C,>(rules: Rule<C>[], config: C, answers: Answers): Proposal[] =>
  rules.map((rule) => ({ id: rule.id, title: rule.title, options: rule.options, current: rule.read(config), ...rule.recommend(answers) }));

/** Aplica solo lo elegido. Lo que no está en la propuesta se queda como estaba. */
export const applyChoices = <C,>(rules: Rule<C>[], config: C, choices: Record<string, string>): C =>
  rules.reduce((next, rule) => (choices[rule.id] === undefined || choices[rule.id] === rule.read(next) ? next : rule.write(next, choices[rule.id])), config);
