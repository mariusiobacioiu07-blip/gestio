/**
 * Catálogo central de opciones. Cada opción de Gestio existe una sola vez aquí: con su explicación, su
 * comportamiento, sus dependencias y su valor en cada plantilla. De él salen los asistentes, el centro de
 * configuración, los resúmenes, las recomendaciones y las respuestas del chat.
 */
import type { PickupConfig } from "../pickups/config";

/** Explicación de una opción, dirigida a quien decide en la empresa. */
export type Text = {
  /** Qué capacidad obtiene la empresa. Siempre visible bajo el título. */
  short: string;
  /** Qué hace exactamente. */
  long: string;
  benefit: string;
  /** Qué empresas pueden necesitarla. */
  who: string;
  /** Cómo cambia el trabajo de los empleados. */
  staff: string;
  example: string;
};
/** Piezas de una regla automática: con una frase y su consecuencia es suficiente. */
export type PieceText = { short: string; example: string };

export type GroupId = "funciones" | "entrada" | "asignacion" | "control" | "pruebas" | "consulta" | "destino" | "reglas" | "condiciones" | "justificantes" | "seguimiento" | "reglas_recogidas";
export type Kind = /** Se marca o no, junto a otras. */ "varias" | /** Solo una de su pregunta. */ "una" | /** Obligatorio, opcional… */ "nivel" | /** Un número; cero la desactiva. */ "numero" | /** Lista de textos propios. */ "lista";
export type Value = boolean | string | number;
export type Module = "entregas" | "recogidas";

export type Option = {
  id: string;
  group: GroupId;
  /** Pregunta concreta a la que responde dentro de su apartado. */
  question: string;
  name: string;
  text: Text;
  kind: Kind;
  levels?: readonly { id: string; label: string }[];
  /** Casos en los que un nivel puede ser distinto: entrega completa, parcial… */
  scopes?: readonly { id: string; label: string }[];
  modules: Module[];
  /** Poco frecuente: se muestra plegada para no saturar. */
  advanced?: boolean;
  /** No hace falta con la configuración actual: se pliega aparte, sin quitarla. */
  later?: (config: PickupConfig) => boolean;
  /** La demostración la simula: no hay conexión real. */
  simulated?: string;
  read: (config: PickupConfig, scope?: string) => Value;
  write: (config: PickupConfig, value: Value, scope?: string) => PickupConfig;
  /** Otras opciones que necesita. */
  requires?: { id: string; why: string }[];
  /** Motivo por el que no se puede cambiar ahora mismo. Nunca se cambia nada en silencio. */
  blocked?: (config: PickupConfig) => string | undefined;
  /** Dónde se nota al usarla. */
  effect: string;
  article?: string;
  tour?: string;
};
/** Funcionalidad prevista y sin desarrollar: se explica, pero no se puede activar. */
export type Planned = { id: string; name: string; short: string };

export type Group = {
  id: GroupId;
  title: string;
  /** Qué decide aquí la empresa. */
  intro: string;
  modules: Module[];
  /** Cómo se eligen sus opciones: varias a la vez, una sola… y por qué. */
  choosing: string;
  /** Qué cambia al modificarlo. */
  impact: { workers: string; active: string; future: string };
  tip?: string;
};
export type RulePiece = { id: string; kind: "suceso" | "condicion" | "accion"; module: Module; name: string; text: PieceText };
