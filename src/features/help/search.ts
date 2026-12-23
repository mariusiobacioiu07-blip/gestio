/** Buscador local: sin conexiones y sin inteligencia artificial. Mismas palabras, misma respuesta. */
import type { Article, HelpContext } from "./types";

const stop = new Set(
  ("a al algo ante aqui asi aun bajo cada como con cual cuales cuando de del desde donde el ella ellos en entonces era es esa ese eso esta estan estar este esto estoy fue ha hace hacer hago han hasta hay he la las le les lo los mas me mi mis mucho muy nada ni o os otra otro para pero por porque pues que quien quiero se sea ser si sin sobre son su sus te tengo tiene toda todas todo todos tu tus un una uno unos y ya yo puedo puede pueden podria necesito querer dime decir explicame saber funciona sirve pasa ocurre va van q k xq pq an ago aser").split(" "),
);

export const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Raíz aproximada: quita plurales y terminaciones verbales frecuentes para unir «recogidas», «recoger» y «recogido». */
export function stem(word: string) {
  if (word.length < 5) return word.replace(/s$/, "");
  const base = word.replace(/(aciones|acion|iciones|icion|amientos|amiento|imientos|imiento|ciones|cion)$/, "").replace(/(andolo|iendolo|ando|iendo|arlo|erlo|irlo|arla|erla|irla|arlas|arlos|ados|adas|idos|idas|ado|ada|ido|ida|aron|ieron|amos|emos|imos)$/, "").replace(/(ares|ar|er|ir|es|as|os|an|en|a|e|o|s)$/, "");
  return base.length >= 3 ? base : word;
}

const words = (text: string) => normalize(text).split(" ").filter((w) => w && !stop.has(w));

/** Distancia de edición con intercambio de letras vecinas, cortada en `max`. */
export function distance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let previous: number[] = [];
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], previous[j - 2] + 1);
    }
    [previous, row] = [row, next];
  }
  return row[b.length];
}
const tolerance = (length: number) => (length < 4 ? 0 : length < 8 ? 1 : 2);

type Entry = { article: Article; fields: { weight: number; terms: Set<string> }[]; phrases: Set<string> };
export type Index = { entries: Entry[]; vocabulary: Map<string, number>; same: Map<string, string>; forms: Map<string, string> };

export function buildIndex(articles: Article[], synonyms: string[][]): Index {
  const same = new Map<string, string>();
  for (const group of synonyms) for (const word of group) same.set(stem(normalize(word)), stem(normalize(group[0])));
  const forms = new Map<string, string>();
  const terms = (text: string) => new Set(words(text).map((w) => { const t = same.get(stem(w)) ?? stem(w); forms.set(w, t); return t; }));
  const entries = articles.map((article): Entry => ({
    article,
    fields: [
      { weight: 3, terms: terms([article.question, ...article.variants].join(" ")) },
      { weight: 2.5, terms: terms(article.keywords.join(" ")) },
      { weight: 0.6, terms: terms(article.answer.join(" ")) },
    ],
    phrases: new Set([article.question, ...article.variants].map((p) => [...terms(p)].sort().join(" "))),
  }));
  const vocabulary = new Map<string, number>();
  for (const { fields } of entries) for (const term of new Set(fields.flatMap((f) => [...f.terms]))) vocabulary.set(term, (vocabulary.get(term) ?? 0) + 1);
  for (const group of synonyms) for (const word of group) forms.set(normalize(word), same.get(stem(normalize(word)))!);
  return { entries, vocabulary, same, forms };
}

/** Traduce una palabra escrita por la persona a un término conocido, aunque tenga faltas. */
export function resolve(index: Index, word: string): { term: string; exact: boolean } | undefined {
  const base = stem(word);
  const direct = index.same.get(base) ?? base;
  if (index.vocabulary.has(direct)) return { term: direct, exact: true };
  let best: { term: string; score: number } | undefined;
  for (const [form, term] of index.forms) {
    if (!index.vocabulary.has(term) || form[0] !== word[0] && form[1] !== word[1] && form[0] !== word[1]) continue;
    const max = tolerance(Math.min(form.length, word.length));
    const d = distance(word, form, max);
    if (max && d <= max && (!best || d < best.score)) best = { term, score: d };
  }
  return best && { term: best.term, exact: false };
}

export type Result = { article: Article; score: number };
export type Search = { kind: "respuesta"; results: Result[] } | { kind: "dudas"; results: Result[] } | { kind: "nada"; results: Result[] };

/**
 * Busca la respuesta. Solo contesta si la pregunta está cubierta en su mayor parte y hay una clara
 * ganadora; si no, ofrece opciones o reconoce que no lo sabe.
 */
export function search(index: Index, query: string, context: HelpContext): Search {
  // El nombre de la aplicación solo cuenta si no se ha escrito nada más.
  const all = [...new Set(words(query))];
  const typed = all.length > 1 ? all.filter((w) => w !== "gestio") : all;
  if (!typed.length) return { kind: "nada", results: [] };
  const known = typed.map((word) => ({ word, match: resolve(index, word) }));
  const total = index.entries.length;
  const idf = (term: string) => Math.log(1 + total / (index.vocabulary.get(term) ?? 1));
  const found = new Set(known.flatMap((k) => (k.match ? [k.match.term] : [])));
  const phrase = [...found].sort().join(" ");
  const coverage = known.filter((k) => k.match).length / typed.length;

  const results = index.entries
    .map(({ article, fields, phrases }): Result & { covered: number } => {
      let score = 0;
      let covered = 0;
      for (const { match } of known) {
        if (!match) continue;
        const weight = Math.max(0, ...fields.map((f) => (f.terms.has(match.term) ? f.weight : 0)));
        if (weight > 1) covered += 1;
        score += weight * idf(match.term) * (match.exact ? 1 : 0.85);
      }
      if (!score) return { article, score: 0, covered: 0 };
      if (phrases.has(phrase)) score *= 1.6;
      // La pantalla actual desempata, pero no convierte en respuesta algo que no se ha preguntado.
      if (article.module === context.module) score *= 1.25;
      else if (article.module !== "general" && context.module !== "general") score *= 0.8;
      if (article.views?.includes(context.view)) score *= 1.1;
      return { article, score, covered: covered / typed.length };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.article.id.localeCompare(b.article.id));

  const [first, second] = results;
  if (!first || coverage < 0.5 || first.covered < 0.5) return { kind: "nada", results: results.filter((r) => r.covered >= 0.34).slice(0, 3) };
  // La misma pregunta puede existir en dos módulos: gana el de la pantalla actual.
  const clear = !second || first.score >= second.score * 1.12;
  const enough = first.covered >= 0.6;
  return clear && enough ? { kind: "respuesta", results: results.slice(0, 4) } : { kind: "dudas", results: results.slice(0, 4) };
}
