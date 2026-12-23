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

export type Worker = { id: string; name: string };
export type Vehicle = { id: string; name: string; plate: string };
/** Una ruta es también el equipo y el vehículo de una jornada. */
export type Route = { id: string; name: string; zone: string; driverId: string; helperId: string; vehicleId: string };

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

export type PhotoKind = "albaran" | "factura" | "mercancia" | "extra";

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
};

export type Resolution = {
  docId: string;
  outcome: Outcome;
  reason?: string;
  lines: LineResult[];
  by: string;
  at: string;
  evidence: Evidence;
};

export type HistoryEntry = { at: string; text: string };
export type DocumentState = "none" | "review" | "sent";

export type Stop = {
  id: string;
  date: string;
  establishmentId: string;
  routeId?: string;
  order: number;
  docs: Doc[];
  resolutions: Record<string, Resolution>;
  documentState: DocumentState;
  sentTo?: string;
  receivedAt?: string;
  quick?: boolean;
  history: HistoryEntry[];
};

export type Incident = { id: string; stopId: string; docId?: string; title: string; detail: string; by: string; at: string; open: boolean };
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

export type Data = {
  today: string;
  establishments: Establishment[];
  workers: Worker[];
  vehicles: Vehicle[];
  routes: Route[];
  stops: Stop[];
  incidents: Incident[];
  returns: ReturnItem[];
  alerts: Alert[];
  log: LogEntry[];
};

/** Operación registrada en el móvil, pendiente de llegar a la empresa. */
export type Operation = { id: string; label: string; status: "guardada" | "enviando" | "error" } & (
  | { type: "resolve"; stopId: string; resolutions: Resolution[] }
  | { type: "incident"; incident: Incident }
  | { type: "quick"; stop: Stop; establishment: Establishment }
  | { type: "reorder"; stopIds: string[] }
  | { type: "claim"; stopId: string; routeId: string }
  | { type: "end_day"; routeId: string; at: string }
);
