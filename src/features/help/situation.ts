/**
 * Preguntas cuya respuesta depende de lo que se está viendo y de lo que hay elegido. Son reglas fijas sobre
 * el catálogo de opciones: no interpretan nada que no esté escrito en él.
 */
import { activeModules, groupOf, groupsFor, isOn, options, optionById, optionsIn, valueText } from "../catalog/catalog";
import { advise } from "../catalog/recommend";
import { listText } from "../catalog/summary";
import type { GroupId, Option } from "../catalog/types";
import type { PickupConfig } from "../pickups/config";
import { normalize, stem } from "./search";
import type { HelpContext, Place } from "./types";

export type Live = "diferencia" | "varias" | "necesito";
export type LiveChoice = { label: string; option?: string; live?: Live; group?: GroupId; article?: string };
export type LiveTurn = { text: string[]; option?: string; place?: Place; choices: LiveChoice[] };

const groupPlace = (group: GroupId): Place => ({ href: "/primer-acceso", tab: "config", group, anchor: "apartado", label: groupOf(group).title });
/** Cómo está una opción ahora mismo. */
export const stateText = (o: Option, c: PickupConfig) => (o.scopes ? o.scopes.map((s) => `${s.label.toLowerCase()}, ${valueText(o, o.read(c, s.id)).toLowerCase()}`).join("; ") : o.kind === "varias" || o.kind === "una" ? (isOn(o, c) ? "activada" : "desactivada") : valueText(o, o.read(c)).toLowerCase());
const inUse = (o: Option, c?: PickupConfig) => !c || o.modules.some((m) => c.modules[m]);
export const stateLines = (ids: string[], c?: PickupConfig) => {
  const list = c ? ids.map(optionById).filter((o) => inUse(o, c)) : [];
  return c && list.length ? [`En tu configuración ahora: ${list.map((o) => `«${o.name}», ${stateText(o, c)}`).join(". ")}.`] : [];
};

export function optionTurn(id: string, context: HelpContext): LiveTurn {
  const o = optionById(id);
  return {
    option: id, text: [o.text.short, o.text.long, ...(o.simulated ? [`Simulado: ${o.simulated}`] : []), ...stateLines([id], context.config)],
    place: context.module === "configuracion" ? groupPlace(o.group) : undefined,
    choices: [{ label: "¿Qué diferencia hay con las otras?", live: "diferencia", group: o.group, option: id }, { label: "¿Puedo elegir varias?", live: "varias", group: o.group, option: id }, { label: "¿Puedo cambiarlo después?", article: "configuracion.cambiar" }],
  };
}

export function liveTurn(live: Live, context: HelpContext, about?: string): LiveTurn {
  const { group, config } = context;
  if (live === "necesito") {
    if (!config || !context.answers || !Object.keys(context.answers).length)
      return { text: ["Depende de cómo trabajes. Con unas preguntas sobre tu empresa, Gestio te propone qué activar y te dice por qué. Tú decides.", "¿Se parece a alguna de estas situaciones?"], place: { href: "/primer-acceso", tab: "config", phase: "preguntas", anchor: "pregunta", label: "Preguntas sobre tu empresa" }, choices: [{ label: "Van dos personas por vehículo", article: "configuracion.dos-personas" }, { label: "Trabajo con papeles y WhatsApp", article: "configuracion.papel-whatsapp" }, { label: "Solo quiero recibir fotos", article: "configuracion.solo-fotos" }, { label: "Organizo por vehículo y conductor", article: "configuracion.vehiculo-conductor" }] };
    const advice = advise(context.answers);
    const best = options.filter((o) => inUse(o, config) && advice[o.id].status === "recomendado" && o.kind !== "numero").slice(0, 60);
    const missing = best.filter((o) => !isOn(o, config));
    const show = (missing.length ? missing : best.filter((o) => ["funciones", "asignacion", "control"].includes(o.group))).slice(0, 5);
    return {
      text: [missing.length ? "Por lo que has contado, te falta activar esto:" : "Tienes activado todo lo recomendado para tu empresa. Lo principal:", ...show.map((o) => `${o.name}: ${advice[o.id].why}`)],
      place: show.length ? groupPlace(show[0].group) : undefined, choices: show.map((o) => ({ label: o.name, option: o.id })),
    };
  }
  if (!group) return { text: ["¿De qué apartado?"], choices: groupsFor(config ? activeModules(config) : ["entregas", "recogidas"]).map((g) => ({ label: g.title, live, group: g.id })) };
  const all = optionsIn(group, config ? activeModules(config) : undefined).filter((o) => o.kind !== "lista");
  // Dentro de un apartado hay varias preguntas: se compara lo que compite entre sí.
  const question = about ? optionById(about).question : undefined;
  const list = question ? all.filter((o) => o.question === question) : all;
  if (live === "varias") {
    const single = [...new Set(all.filter((o) => o.kind === "una").map((o) => o.question))];
    return {
      text: [groupOf(group).choosing, ...(single.length ? [`Aquí solo admite${single.length === 1 ? "" : "n"} una elección: ${listText(single.map((q) => `«${q}»`))}.`] : []), ...(config ? [`Ahora tienes ${listText(all.filter((o) => o.kind === "varias" && isOn(o, config)).map((o) => `«${o.name}»`)) || "todo sin marcar"}.`] : [])],
      place: context.module === "configuracion" ? groupPlace(group) : undefined, choices: [{ label: "¿Qué diferencia hay entre ellas?", live: "diferencia", group }, { label: "¿Puedo cambiarlo después?", article: "configuracion.cambiar" }],
    };
  }
  const questions = [...new Set(list.map((o) => o.question))];
  if (questions.length > 1) return { text: [`En «${groupOf(group).title}» hay varias preguntas. ¿Cuál comparamos?`], choices: questions.map((q) => ({ label: q, live: "diferencia" as const, group, option: list.find((o) => o.question === q)!.id })) };
  return {
    text: [questions[0], ...list.map((o) => `${o.name}: ${o.text.short.replace(/^Permite /, "permite ")}${config && isOn(o, config) ? " (La tienes elegida.)" : ""}`)],
    place: context.module === "configuracion" ? groupPlace(group) : undefined,
    choices: [...list.slice(0, 6).map((o) => ({ label: o.name, option: o.id })), { label: "¿Puedo elegir varias?", live: "varias" as const, group, option: list[0].id }],
  };
}

const empty = new Set(["por", "de", "del", "la", "el", "los", "las", "y", "o", "en", "a", "al", "con", "un", "una"]);
const roots = (text: string) => normalize(text).split(" ").filter((w) => w && !empty.has(w)).map(stem);
const names = options.map((o) => ({ option: o, words: roots(o.name) }));
/** Opciones nombradas en la pregunta, de la más concreta a la menos. */
export function namedOptions(question: string, context: HelpContext): Option[] {
  const said = new Set(roots(question));
  const found = names.filter((n) => n.words.every((w) => said.has(w))).sort((a, b) => b.words.length - a.words.length || Number(b.option.group === context.group) - Number(a.option.group === context.group));
  // «Control por cantidades» no debe arrastrar otra opción llamada solo «Cantidades».
  return found.filter((n, i) => !found.slice(0, i).some((m) => n.words.every((w) => m.words.includes(w)))).map((n) => n.option);
}
/** Palabras con las que se señala lo que hay en pantalla. */
const pointing = new Set(roots("que cual hay entre estas estos esas esos ellas ellos las otras opcion opciones alternativas diferencia diferencias diferencian distinguen distingue comparar compara se son una y otra unas todas aqui apartado pantalla me explicas puedes explicarme es"));
const asks = {
  meaning: /\b(para que (sirve|es|vale)|que (es|son|hace|hacen|significa)|como funciona|explica\w*|en que consiste)\b/,
  difference: /\b(diferencia\w*|distingu\w*|comparar?|en que se (diferencia|parece)\w*)\b/,
  several: /\b((elegir|seleccionar|marcar|activar|usar|escoger|combinar|tener) (varias|varios|mas de una?|dos|las dos|todas|muchas)|varias a la vez|se pueden combinar|puedo combinar\w*)\b/,
  need: /\b(que (necesito|necesita|me conviene|me recomiendas?|deberia (activar|elegir)|elijo|activo)|recomienda\w*|que opciones)\b.*\b(empresa|negocio|mi caso|activar|elegir)\b|^que (necesito|me conviene|elijo|me recomiendas)$/,
};

/** Respuesta situada, o nada si la pregunta no es de este tipo. `strict` exige estar configurando. */
export function resolveLive(question: string, context: HelpContext): LiveTurn | undefined {
  const q = normalize(question);
  const named = namedOptions(q, context);
  if (asks.difference.test(q)) {
    if (named.length > 1) return { text: named.slice(0, 3).map((o) => `${o.name}: ${o.text.short.replace(/^Permite /, "permite ")}`).concat(stateLines(named.slice(0, 3).map((o) => o.id), context.config)), choices: named.slice(0, 3).map((o) => ({ label: o.name, option: o.id })) };
    // «¿Qué diferencia hay entre una orden y un intento?» no habla de opciones: lo contesta el buscador.
    if (!named[0] && roots(q).some((w) => !pointing.has(w))) return undefined;
    return liveTurn("diferencia", named[0] ? { ...context, group: named[0].group } : context, named[0]?.id);
  }
  if (asks.several.test(q)) return liveTurn("varias", named[0] ? { ...context, group: named[0].group } : context);
  if (asks.need.test(q)) return liveTurn("necesito", context);
  if (named[0] && (asks.meaning.test(q) || roots(q).length === roots(named[0].name).length)) return optionTurn(named[0].id, context);
}
