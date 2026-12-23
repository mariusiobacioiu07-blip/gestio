/**
 * Contenidos de ayuda en español. Para añadir un módulo: un archivo de artículos, sus recorridos,
 * sus explicaciones y su rama en el árbol. Otro idioma sería otra carpeta con la misma forma.
 */
import { buildIndex } from "../../../features/help/search";
import type { HelpContent } from "../../../features/help/types";
import { setupArticles } from "./configuracion";
import { deliveryArticles } from "./entregas";
import { generalArticles } from "./general";
import { pickupArticles } from "./recogidas";
import { synonyms } from "./synonyms";
import { tips } from "./tips";
import { tours } from "./tours";
import { roots, tree } from "./tree";

export const help: HelpContent = { articles: [...generalArticles, ...setupArticles, ...deliveryArticles, ...pickupArticles], tours, tips, tree, roots, synonyms };
export const helpIndex = buildIndex(help.articles, synonyms);
