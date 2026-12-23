import type { GroupId } from "../catalog/types";
import type { PickupConfig } from "../pickups/config";
import type { Answers } from "./recommend";

/**
 * Sistema de ayuda común a todo Gestio. Los contenidos viven en `src/content/help/<idioma>`;
 * aquí solo está su forma. Un módulo nuevo añade su archivo de contenidos y no toca nada más.
 */
export type ModuleId = "general" | "configuracion" | "entregas" | "recogidas";
/** Perspectiva de la pantalla. «visitante» es la web pública. */
export type View = "visitante" | "config" | "empresa" | "trabajador" | "almacen";

/** Lugar de la aplicación. `open` son los botones que hay que pulsar para llegar si aún no se ve. */
export type Place = { href: string; tab?: View; /** Paso del asistente de configuración. */ step?: number; /** Momento del primer acceso o apartado de la configuración. */ phase?: Phase; group?: GroupId; open?: string[]; anchor?: string; label: string };
/** Momentos del primer acceso. */
export type Phase = "entrada" | "bienvenida" | "preguntas" | "propuesta" | "ajustes" | "resumen" | "panel";

/** Distingue lo que existe, lo que la demostración simula y lo que aún no se ha hecho. */
export type Status = "disponible" | "simulado" | "futuro";

export type Article = {
  id: string;
  module: ModuleId;
  views?: View[];
  question: string;
  /** Otras formas de preguntar lo mismo. */
  variants: string[];
  keywords: string[];
  answer: string[];
  status: Status;
  place?: Place;
  tour?: string;
  related?: string[];
  /** Opciones del catálogo de las que habla: se añade cómo están ahora mismo. */
  options?: string[];
};

export type TourStep = {
  title: string;
  text: string;
  tab?: View;
  step?: number;
  phase?: Phase;
  group?: GroupId;
  /** Solo si la empresa usa esa funcionalidad. */
  needs?: "entregas" | "recogidas";
  /** Elemento que se resalta. */
  anchor?: string;
  open?: string[];
  /** Acción que se puede practicar: al hacerla, el recorrido avanza solo. */
  practice?: string;
};
export type Tour = { id: string; module: ModuleId; view: View; title: string; summary: string; href: string; steps: TourStep[] };

/** Ayuda junto a una opción. */
export type Tip = {
  id: string;
  title: string;
  what: string;
  /** Qué pasa al activarla o al elegir cada alternativa. */
  effects: { option: string; result: string }[];
  examples: { sector: string; text: string }[];
  when: string;
};

/** Árbol de decisiones: cada opción lleva a otra pregunta, a una respuesta o a un recorrido. */
export type TreeOption = { label: string; node?: string; article?: string; tour?: string };
export type TreeNode = { id: string; text: string; options: TreeOption[] };

export type HelpContent = {
  articles: Article[];
  tours: Tour[];
  tips: Tip[];
  tree: TreeNode[];
  /** Grupos de palabras que significan lo mismo. */
  synonyms: string[][];
  /** Punto de partida según el módulo y la perspectiva: «recogidas.trabajador», «recogidas» o «general». */
  roots: Record<string, string>;
};
/** Dónde está la persona y, si está configurando, qué ve y qué tiene elegido. */
export type HelpContext = { module: ModuleId; view: View; group?: GroupId; config?: PickupConfig; answers?: Answers };
