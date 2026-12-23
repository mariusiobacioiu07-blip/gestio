/**
 * Mercancía y documentos de una visita, solo para consultar. La misma información para la oficina, quien
 * reparte y el almacén: cada uno recibe lo que puede ver y nadie puede cambiar nada desde aquí.
 */
import type { WorkerRight } from "../deliveries/config";
import type { FileFormat } from "../deliveries/types";
import type { Measure } from "../pickups/types";

/** «oficina» lo ve todo; «trabajador», lo que permita la empresa y lo que le haga falta para trabajar. */
export type Audience = "oficina" | "trabajador";
/** Datos que se pueden ocultar dentro de un documento. */
export type Field = Exclude<WorkerRight, "originales" | "descarga">;

/** Dónde está cada unidad. Siempre: total = pendientes + hechas + rechazadas + sin hacer + en discrepancia. */
export type Amounts = { total: number; pending: number; done: number; rejected: number; missed: number; disputed: number };
export type LineStatus = "pendiente" | "hecho" | "parcial" | "rechazado" | "sin_hacer" | "disputa";

export type GoodsLine = {
  id: string;
  docId: string;
  /** Dos líneas con la misma clave son el mismo producto. */
  product: string;
  name: string;
  measure: Measure;
  description?: string;
  ref?: string;
  barcode?: string;
  brand?: string;
  model?: string;
  serials?: string[];
  note?: string;
  photo?: boolean;
  price?: number;
  amounts: Amounts;
  /** Lo que se anotó al registrarlo. */
  result?: string;
};
export type DocLevel = "factura" | "pedido" | "albaran";
export type GoodsDoc = {
  id: string;
  /** Números con los que se conoce. Una recogida solo tiene orden. */
  refs: Partial<Record<DocLevel | "orden", string>>;
  /** Claves de sus productos. */
  products: string[];
  amounts: Amounts;
  instructions?: string;
  note?: string;
};
export type Goods = {
  kind: "entrega" | "recogida";
  docs: GoodsDoc[];
  /** Vacío si la empresa no enseña el detalle de los productos. */
  lines: GoodsLine[];
  products: number;
  amounts: Amounts;
};

/** Trazos de una página A4 en puntos. Sirven igual para verla en pantalla y para crear el PDF. */
export type Mark =
  | { t: "text"; x: number; y: number; size: number; text: string; bold?: boolean; right?: boolean; soft?: boolean }
  | { t: "line"; x: number; y: number; to: number; strong?: boolean }
  | { t: "box"; x: number; y: number; w: number; h: number; fill?: boolean };
export type Page = { marks: Mark[] };

export type DocKind = DocLevel | "orden" | "adjunto" | "comprobante";
/** «original»: llegó de fuera. «gestio»: lo ha creado Gestio. «ficha»: no hay archivo, solo los datos. */
export type DocOrigin = "original" | "gestio" | "ficha";
export type SourceDoc = {
  id: string;
  kind: DocKind;
  number: string;
  title: string;
  origin: DocOrigin;
  format: FileFormat;
  /** Entregas u orden a las que pertenece. */
  docIds: string[];
  pages: Page[];
  file: string;
  /** Por qué no se enseña el original, si lo hay. */
  notice?: string;
};
/** Todo lo que hace falta para consultar una visita, sin nada más que pedir: se podrá guardar en el móvil para usarlo sin cobertura. */
export type VisitPackage = { goods: Goods; documents: SourceDoc[]; download: boolean };
