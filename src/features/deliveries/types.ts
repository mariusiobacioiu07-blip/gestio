/** Modelo del módulo Entregas. Lo comparten la demostración y, en el futuro, los servicios reales. */

export type Sector = "electro" | "muebles" | "alimentacion" | "bebidas" | "paqueteria" | "otro";

export type Establishment = {
  id: string;
  name: string;
  address: string;
  phone: string;
  zone: string;
  sector: Sector;
  notes: string;
};

export type Worker = { id: string; name: string; vehicleId: string };
export type Vehicle = { id: string; name: string; plate: string };

/** Criterio principal de reparto. Cada uno organiza el trabajo en grupos distintos. */
export type Unit = "trabajador" | "pareja" | "equipo" | "vehiculo" | "ruta" | "zona";
/** Quién comparte una jornada: una persona, una pareja, un equipo, la dotación de un vehículo, una ruta o una zona. */
export type Group = { id: string; name: string; members: string[]; vehicleId?: string };

export type Line = { id: string; ref: string; name: string; qty: number; price: number; barcode: string; serial: boolean };
/** Un pedido con su factura y su albarán. Una visita puede tener varios. */
export type Doc = { id: string; orderRef: string; invoiceRef: string; noteRef: string; lines: Line[] };

export type FailedOutcome = "ausente" | "cerrado" | "direccion" | "acceso" | "cancelado" | "aplazada" | "otro";
export type Outcome = "completa" | "parcial" | "rechazada" | FailedOutcome;

export type RejectReason =
  | "danado" | "equivocado" | "no_acepta" | "cancelado" | "duplicado" | "referencia" | "espacio" | "otro";

export type LineResult = {
  lineId: string;
  delivered: number;
  rejected: number;
  reason?: RejectReason;
  note?: string;
  photo?: boolean;
};

export type PhotoKind = "albaran" | "factura" | "mercancia" | "extra" | "documento";

export type Evidence = {
  photos: PhotoKind[];
  signature?: string;
  receiver?: string;
  pin?: string;
  scannedLines: string[];
  serials: Record<string, string>;
  docScanned?: boolean;
  recognized?: string;
  location?: boolean;
  notes?: string;
  custom: Record<string, string>;
  /** La fecha y hora son opcionales y no se han querido incluir. */
  noTime?: boolean;
};

export type Resolution = {
  docId: string;
  /** Documentos confirmados a la vez comparten lote y, por tanto, archivos. */
  batch: string;
  outcome: Outcome;
  reason?: string;
  lines: LineResult[];
  by: string;
  at: string;
  evidence: Evidence;
};

export type HistoryEntry = { at: string; text: string };

export type SendStatus = "revision" | "en_cola" | "enviado" | "error" | "sin_destinatario";
/** Envío simulado de archivos a un destino. */
export type Send = {
  id: string;
  stopId?: string;
  batch: string;
  destination: string;
  recipient: string;
  subject: string;
  files: string[];
  status: SendStatus;
  at: string;
  history: HistoryEntry[];
};

export type Stop = {
  id: string;
  date: string;
  establishmentId: string;
  /** A quién está asignada según cada criterio de reparto. */
  assigned: Partial<Record<Unit, string>>;
  order: number;
  docs: Doc[];
  resolutions: Record<string, Resolution>;
  archivedAt?: string;
  receivedAt?: string;
  quick?: boolean;
  history: HistoryEntry[];
};

export type Incident = { id: string; stopId: string; docId?: string; title: string; detail: string; by: string; at: string; open: boolean; photo?: boolean };
export type ReturnItem = {
  id: string;
  stopId: string;
  docId: string;
  product: string;
  ref: string;
  qty: number;
  reason: RejectReason;
  note?: string;
  photo?: boolean;
  status: "transito" | "recibido";
  receivedAt?: string;
};
export type Alert = { id: string; audience: "almacen" | "trafico" | "responsable"; text: string; at: string };
export type LogEntry = { id: string; at: string; text: string };
export type Report = { id: string; title: string; at: string; lines: string[] };
/** Cada vez que una regla produce una consecuencia. */
export type RuleRun = { id: string; ruleId: string; at: string; text: string };

export type Data = {
  today: string;
  establishments: Establishment[];
  workers: Worker[];
  vehicles: Vehicle[];
  groups: Record<Unit, Group[]>;
  stops: Stop[];
  incidents: Incident[];
  returns: ReturnItem[];
  alerts: Alert[];
  log: LogEntry[];
  sends: Send[];
  reports: Report[];
  runs: RuleRun[];
};

/** Operación registrada en el móvil, pendiente de llegar a la empresa. */
export type Operation = { id: string; label: string; status: "guardada" | "enviando" | "error" } & (
  | { type: "resolve"; stopId: string; resolutions: Resolution[] }
  | { type: "incident"; incident: Incident }
  /** Entrega creada en el móvil: confirmada si es un envío rápido, pendiente si es un alta. */
  | { type: "add"; stop: Stop; establishment: Establishment }
  | { type: "reorder"; stopIds: string[] }
  | { type: "claim"; stopId: string; unit: Unit; groupId: string; by: string }
  | { type: "end_day"; unit: Unit; groupId: string; by: string }
);
