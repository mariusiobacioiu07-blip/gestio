/**
 * Modelo de Recogidas. Cuatro cosas distintas que no se deben mezclar:
 * - Orden: lo que hay que recoger. Conserva su identificador hasta que se resuelve.
 * - Visita: ir a un establecimiento un día. Reúne sus entregas y sus recogidas.
 * - Intento: lo que pasó con una orden en una visita. Una orden acumula los que hagan falta.
 * - Movimiento físico: dónde está cada unidad. Solo cambia si alguien la mueve de verdad.
 */
import type { Data as DeliveryData, Dim, FileFormat, HistoryEntry, Operation as DeliveryOperation, ProductInfo, Send, Stamp, Unit as AssignUnit } from "../deliveries/types";

/** Dónde está una unidad. Cada unidad está en un único sitio: así ninguna suma puede duplicarse. */
export type UnitState =
  | "tienda" // pendiente de recoger
  | "transito" // en el vehículo
  | "recibido" // ha llegado físicamente
  | "verificado" // comprobado en destino
  | "disputa" // dos registros dicen cosas distintas
  | "devolver" // recogida que hay que llevar de vuelta a la tienda
  | "anulado"
  | "baja"; // dada por perdida tras una decisión
export type GoodsUnit = {
  id: string;
  lineId: string;
  state: UnitState;
  /** Serie que figura en la orden. */
  serial?: string;
  /** Serie leída al recoger o al recibir. */
  seen?: string;
  attemptId?: string;
  pickedAt?: string;
  receivedAt?: string;
  receivedBy?: string;
  verifiedBy?: string;
  damaged?: boolean;
};

export type Measure = "ud" | "palé" | "saco" | "bulto";
export type OrderLine = {
  id: string;
  product: string;
  model: string;
  qty: number;
  measure: Measure;
  /** Cada unidad se identifica por su número de serie. */
  serial: boolean;
  /** El peso se confirma en destino. */
  weighed?: boolean;
  ref?: string;
  barcode?: string;
} & ProductInfo;

export type CheckMode = "obligatorio" | "opcional" | "informativo" | "no";
export type CheckId = "embalaje" | "estado" | "accesorios" | "modelo" | "serie" | "codigo" | "foto" | string;

export type Destination = { type: "almacen" | "taller" | "tienda"; name: string };

export type FailReason = "ausente" | "embalaje" | "condiciones" | "cerrado" | "negativa" | "aplazada" | "anulacion" | "otro";
export type AttemptOutcome = "completa" | "parcial" | "no_recogida";

export type ProofId = "firma_repartidor" | "firma_comercio" | "receptor" | "foto_mercancia" | "foto_sello" | "observaciones";
export type AttemptEvidence = {
  photos: ("mercancia" | "sello" | "extra")[];
  driverSignature?: string;
  shopSignature?: string;
  receiver?: string;
  /** Lo que dice la tienda. Aparece en su copia. */
  shopNotes?: string;
  /** Nota de la empresa. Nunca sale en la copia del cliente. */
  internalNotes?: string;
  suggestedDate?: string;
  /** Prueba que no se ha podido obtener y por qué. No sustituye a la prueba: queda para revisión. */
  exception?: { missing: ProofId[]; reason: string };
  /** Órdenes que cubre esta firma, cuando es una sola para varias. */
  covers?: string[];
  /** Copia de lo que tenía delante quien firmó. No cambia aunque después se decida otra cosa. */
  signed?: string[];
  /** El repartidor confirmó con su firma de otra orden de la misma visita. */
  driverAgain?: boolean;
};
export type AttemptLine = { lineId: string; qty: number; serials: string[]; damaged?: boolean };
export type Attempt = {
  id: string;
  orderId: string;
  /** Tarea que resuelve. Dos registros de la misma tarea son el mismo intento; otra tarea es otro intento. */
  taskId: string;
  visitId: string;
  at: string;
  by: string;
  outcome: AttemptOutcome;
  reason?: FailReason;
  detail?: string;
  lines: AttemptLine[];
  /** Lo que se escribió y firmó, si la oficina tuvo que corregir la cantidad que cuenta. */
  signedLines?: AttemptLine[];
  checks: Record<string, string>;
  evidence: AttemptEvidence;
  /** Unidades concretas que ha movido. */
  unitIds: string[];
  /** Registros de otra persona que coinciden: aportan pruebas, no cantidades. */
  extras?: Attempt[];
  dispute?: Dispute;
  exceptionReviewed?: { by: string; at: string };
  /** Quién iba y con qué vehículo al registrar. */
  stamp?: Stamp;
};
/** Dos registros del mismo intento que se contradicen. */
export type Dispute = {
  versions: Attempt[];
  status: "abierta" | "resuelta";
  openedAt: string;
  chosen?: number;
  resolvedBy?: string;
  resolvedAt?: string;
  reason?: string;
  /** Unidades cuyo destino depende de la decisión. */
  unitIds: string[];
};

export type Task = { id: string; visitId: string };
/** A qué espera una orden que no está en ninguna visita. */
export type Wait = { mode: "oficina" } | { mode: "proxima" } | { mode: "fecha"; date: string } | { mode: "confirmacion"; review: string };

export type Cancellation = {
  id: string;
  requester: string;
  reason: string;
  detail: string;
  at: string;
  /** Quién recoge la petición. */
  by: string;
  proof: string[];
  status: "pendiente" | "validada" | "rechazada";
  decidedBy?: string;
  decidedAt?: string;
  decision?: string;
  units?: number;
};

export type Order = {
  id: string;
  code: string;
  externalRef: string;
  shopId: string;
  destination: Destination;
  contact: string;
  /** Por qué hay que recogerla. No confundir con el motivo de un intento fallido. */
  reason: string;
  lines: OrderLine[];
  units: GoodsUnit[];
  /** Condiciones propias de la orden, por encima de las de la empresa y el producto. */
  checks: Partial<Record<CheckId, CheckMode>>;
  accessories: { required: string[]; excluded: string[] };
  returnCode?: string;
  instructions?: string;
  note?: string;
  /** La orden del cliente, si llegó como archivo. Sin él se consulta la ficha digital. */
  original?: FileFormat;
  documents: string[];
  origin: "manual" | "importada" | "imprevista" | "periodica";
  /** Entrega con la que forma un intercambio. Cada una conserva su resultado. */
  exchangeRef?: string;
  /** Primera fecha en la que el cliente puede entregarla. */
  earliest?: string;
  createdAt: string;
  wait: Wait;
  task?: Task;
  /** Condición autorizada expresamente por la oficina. */
  waived: CheckId[];
  attempts: Attempt[];
  cancellations: Cancellation[];
  /** Peso confirmado en destino, en kg. */
  weight?: number;
  closedAt?: string;
  archivedAt?: string;
  history: HistoryEntry[];
};

export type Visit = {
  id: string;
  shopId: string;
  date: string;
  assigned: Partial<Record<AssignUnit, string>>;
  /** Igual que en las entregas: con qué organización se asignó, si ha cambiado después. */
  org?: Dim[];
  order: number;
  /** Entrega con la que comparte la visita. */
  stopId?: string;
  status: "prevista" | "terminada" | "cancelada" | "no_atendida";
  leftAt?: string;
  /** Se cerró sola al registrar lo último. */
  autoClosed?: boolean;
  /** Recogidas que volvieron a la oficina sin intentarse al terminar la visita. */
  skipped?: string[];
  history: HistoryEntry[];
};

/** Diferencia entre lo registrado y lo que ha llegado. No se cierra sola. */
export type Difference = {
  id: string;
  orderId: string;
  kind: "faltante" | "sobrante" | "serie" | "tras_anulacion";
  lineId?: string;
  unitIds: string[];
  product: string;
  /** Serie leída en destino. */
  found?: string;
  qty: number;
  at: string;
  by: string;
  detail: string;
  status: "abierta" | "resuelta";
  resolution?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  reason?: string;
};

/** Petición del móvil que decide la empresa: una recogida imprevista o saltarse una condición. */
export type PickupRequest = {
  id: string;
  kind: "imprevista" | "condicion";
  shopId: string;
  visitId: string;
  orderId?: string;
  checkId?: CheckId;
  product: string;
  model: string;
  qty: number;
  measure: Measure;
  serial: boolean;
  reason: string;
  photo: boolean;
  by: string;
  at: string;
  status: "pendiente" | "informacion" | "aprobada" | "rechazada";
  messages: { at: string; from: string; text: string }[];
  decidedBy?: string;
  decidedAt?: string;
};

/** Servicio periódico: cada periodo genera una orden nueva, una sola vez. */
export type Recurring = { id: string; shopId: string; name: string; line: Omit<OrderLine, "id">; everyDays: number; next: string; active: boolean };

export type RunOrigin = { attemptId: string };
export type RuleRun = { id: string; ruleId: string; at: string; text: string; origin?: RunOrigin; closed?: string };
export type Alert = { id: string; audience: "almacen" | "trafico" | "responsable" | "administracion"; text: string; at: string; orderId?: string; origin?: RunOrigin; closed?: string };
export type Incident = { id: string; orderId: string; title: string; detail: string; by: string; at: string; open: boolean; origin?: RunOrigin; solution?: string; closedBy?: string; closedAt?: string };
export type Report = { id: string; title: string; at: string; lines: string[]; origin?: RunOrigin; closed?: string };

export type Postponed = { id: string; title: string; until: string; by: string; at: string; /** Lo que decía al posponerlo: si cambia, vuelve a la lista. */ mark: string };

export type PickupData = {
  today: string;
  /** Datos completos de Entregas: mismas tiendas, personas, vehículos y visitas. */
  deliveries: DeliveryData;
  visits: Visit[];
  orders: Order[];
  requests: PickupRequest[];
  differences: Difference[];
  recurring: Recurring[];
  /** Expediente interno hacia los destinos de la empresa. */
  sends: Send[];
  /** Copias para el cliente. Separadas a propósito de lo interno. */
  receipts: Send[];
  alerts: Alert[];
  incidents: Incident[];
  reports: Report[];
  runs: RuleRun[];
  /** Avisos de la bandeja dejados para otro día. No cambian nada de lo que avisan. */
  postponed?: Postponed[];
  log: HistoryEntry[];
  /** Operaciones ya recibidas: un reenvío no vuelve a aplicarse. */
  applied: string[];
  nextCode: number;
};

export type PickupOperation = { id: string; label: string; status: "guardada" | "enviando" | "error" } & (
  | { type: "entrega"; op: DeliveryOperation }
  | { type: "attempt"; attempts: Attempt[] }
  | { type: "request"; request: PickupRequest }
  | { type: "answer"; requestId: string; text: string; by: string }
  | { type: "leave"; visitId: string; by: string }
  /** Seguía en la tienda: la visita terminada vuelve a estar abierta. */
  | { type: "reopen"; visitId: string; by: string }
  | { type: "claim"; visitId: string; unit: AssignUnit; groupId: string; by: string }
  | { type: "reorder"; visitIds: string[] }
);
