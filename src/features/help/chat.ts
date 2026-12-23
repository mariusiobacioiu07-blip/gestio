/** Conversación de ayuda: respuestas preparadas, sin estado oculto. Volver atrás quita el último turno. */
import { optionById } from "../catalog/catalog";
import { normalize, search, type Index } from "./search";
import { liveTurn, optionTurn, resolveLive, stateLines, type LiveChoice, type LiveTurn } from "./situation";
import type { Article, HelpContent, HelpContext, Place, TreeOption } from "./types";

export type Choice = LiveChoice & { node?: string; tour?: string };
export type Turn = { id: number; said?: string; text: string[]; article?: Article; /** Opción del catálogo de la que se habla. */ option?: string; place?: Place; choices: Choice[]; unknown?: boolean };

export const contextRoot = (content: HelpContent, { module, view }: HelpContext) => content.roots[`${module}.${view}`] ?? content.roots[module] ?? content.roots.general;

const findArticle = (content: HelpContent, id: string) => content.articles.find((a) => a.id === id)!;
const asChoice = (o: TreeOption): Choice => ({ ...o });
const anywhere: HelpContext = { module: "general", view: "visitante" };

export function nodeTurn(content: HelpContent, nodeId: string, id: number, said?: string): Turn {
  const node = content.tree.find((n) => n.id === nodeId)!;
  return { id, said, text: [node.text], choices: node.options.map(asChoice) };
}
export function articleTurn(content: HelpContent, articleId: string, id: number, said?: string, context: HelpContext = anywhere): Turn {
  const article = findArticle(content, articleId);
  return { id, said, text: [...article.answer, ...stateLines(article.options ?? [], context.config)], article, choices: (article.related ?? []).map((r) => ({ label: findArticle(content, r).question, article: r })) };
}
const situated = (turn: LiveTurn, id: number, said?: string): Turn => ({ id, said, ...turn });
export const aboutOption = (turns: Turn[], option: string, context: HelpContext): Turn[] => [...turns, situated(optionTurn(option, context), (turns.at(-1)?.id ?? 0) + 1)];

export const startChat = (content: HelpContent, context: HelpContext): Turn[] => [nodeTurn(content, contextRoot(content, context), 1)];

export function choose(content: HelpContent, turns: Turn[], choice: Choice, context: HelpContext = anywhere): Turn[] {
  const id = (turns.at(-1)?.id ?? 0) + 1;
  if (choice.live) return [...turns, situated(liveTurn(choice.live, { ...context, group: choice.group ?? context.group }, choice.option), id, choice.label)];
  if (choice.option) return [...turns, situated(optionTurn(choice.option, context), id, choice.label)];
  if (choice.article) return [...turns, articleTurn(content, choice.article, id, choice.label, context)];
  if (choice.node) return [...turns, nodeTurn(content, choice.node, id, choice.label)];
  return turns;
}

export function ask(content: HelpContent, index: Index, turns: Turn[], question: string, context: HelpContext): Turn[] {
  const said = question.trim().slice(0, 300);
  if (!said) return turns;
  const id = (turns.at(-1)?.id ?? 0) + 1;
  // Una pregunta escrita tal cual en los contenidos tiene su respuesta, sin interpretar nada.
  const same = content.articles.filter((a) => [a.question, ...a.variants].some((q) => normalize(q) === normalize(said)));
  const literal = same.find((a) => a.module === context.module) ?? (same.length === 1 ? same[0] : undefined);
  // Al configurar, primero lo que se está viendo; en el resto, solo si no hay una respuesta escrita.
  const configuring = context.module === "configuracion" || Boolean(context.group);
  const live = resolveLive(said, context);
  // Configurando, «¿para qué sirve Recogidas?» pregunta por la opción que se tiene delante.
  if (literal && !(configuring && live && literal.module !== context.module)) return [...turns, articleTurn(content, literal.id, id, said, context)];
  // «¿Para qué sirve el control por cantidades?» nombra una opción entera: no hay duda de qué se pregunta.
  const first = configuring || (live?.option && optionById(live.option).name.trim().includes(" ")) ? live : undefined;
  if (first) return [...turns, situated(first, id, said)];
  const result = search(index, said, context);
  if (result.kind === "respuesta") return [...turns, articleTurn(content, result.results[0].article.id, id, said, context)];
  const later = result.kind === "nada" ? live : undefined;
  if (later) return [...turns, situated(later, id, said)];
  const choices: Choice[] = result.results.map((r) => ({ label: r.article.question, article: r.article.id }));
  if (result.kind === "dudas") return [...turns, { id, said, text: ["Puede referirse a varias cosas. ¿Cuál es?"], choices: [...choices, { label: "Ninguna de estas", node: contextRoot(content, context) }] }];
  return [
    ...turns,
    {
      id, said, unknown: true,
      text: ["No tengo una respuesta preparada para eso y prefiero no inventarla.", choices.length ? "Quizá te sirva algo de esto:" : "Prueba con otras palabras o elige un tema:"],
      choices: [...choices, { label: "Ver los temas de ayuda", node: contextRoot(content, context) }],
    },
  ];
}
export const back = (turns: Turn[]) => (turns.length > 1 ? turns.slice(0, -1) : turns);
