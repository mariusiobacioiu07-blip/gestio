/** Conversación de ayuda: respuestas preparadas, sin estado oculto. Volver atrás quita el último turno. */
import { search, type Index } from "./search";
import type { Article, HelpContent, HelpContext, TreeOption } from "./types";

export type Choice = { label: string; node?: string; article?: string; tour?: string };
export type Turn = { id: number; said?: string; text: string[]; article?: Article; choices: Choice[]; unknown?: boolean };

export const contextRoot = (content: HelpContent, { module, view }: HelpContext) => content.roots[`${module}.${view}`] ?? content.roots[module] ?? content.roots.general;

const findArticle = (content: HelpContent, id: string) => content.articles.find((a) => a.id === id)!;
const asChoice = (o: TreeOption): Choice => ({ ...o });

export function nodeTurn(content: HelpContent, nodeId: string, id: number, said?: string): Turn {
  const node = content.tree.find((n) => n.id === nodeId)!;
  return { id, said, text: [node.text], choices: node.options.map(asChoice) };
}
export function articleTurn(content: HelpContent, articleId: string, id: number, said?: string): Turn {
  const article = findArticle(content, articleId);
  return { id, said, text: article.answer, article, choices: (article.related ?? []).map((r) => ({ label: findArticle(content, r).question, article: r })) };
}

export const startChat = (content: HelpContent, context: HelpContext): Turn[] => [nodeTurn(content, contextRoot(content, context), 1)];

export function choose(content: HelpContent, turns: Turn[], choice: Choice): Turn[] {
  const id = (turns.at(-1)?.id ?? 0) + 1;
  if (choice.article) return [...turns, articleTurn(content, choice.article, id, choice.label)];
  if (choice.node) return [...turns, nodeTurn(content, choice.node, id, choice.label)];
  return turns;
}

export function ask(content: HelpContent, index: Index, turns: Turn[], question: string, context: HelpContext): Turn[] {
  const said = question.trim().slice(0, 300);
  if (!said) return turns;
  const id = (turns.at(-1)?.id ?? 0) + 1;
  const result = search(index, said, context);
  if (result.kind === "respuesta") {
    const turn = articleTurn(content, result.results[0].article.id, id, said);
    return [...turns, turn];
  }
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
