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
/** Todo lo que puede formar parte de una asignación. Se combinan entre sí. */
export type Dim = "trabajador" | "conductor" | "ayudante" | "equipo" | "vehiculo" | "ruta" | "zona" | "fecha" | "turno" | "almacen" | "delegacion" | "transportista";
export type Shift = "manana" | "tarde";
/** Con quién, con qué y desde dónde se hace una jornada. Con conductores, el primero conduce y el segundo ayuda. */
export type Crew = { members: string[]; vehicleId?: string; teamId?: string; zones?: string[]; shift?: Shift; warehouseId?: string; branchId?: string; /** Empresa subcontratada que hace la jornada. Sin ella, equipo propio. */ carrierId?: string };
/** Una jornada: ruta, vehículo, pareja, equipo, zona o persona, con lo que lleve asignado. */
export type Group = Crew & { id: string; name: string; /** Cambios que solo valen un día. */ byDate?: Record<string, Partial<Crew>>; history?: HistoryEntry[] };
/** Reparto habitual guardado para reutilizarlo. */
/** Reparto guardado por la empresa. `names` permite recuperar jornadas que se añadieron a mano. */
export type Preset = { id: string; name: string; unit: Unit; groups: Record<string, Crew>; names: Record<string, string> };
/** Situación en el momento de registrar. No cambia aunque después cambien el equipo o la configuración. */
export type Stamp = { level: "general" | "establecimiento" | "pedido" | "factura" | "albaran"; group?: string; members: string[]; vehicleId?: string; shift?: Shift; warehouseId?: string; branchId?: string; /** Empresa subcontratada que hace la jornada. Sin ella, equipo propio. */ carrierId?: string; /** Dirección al registrar: cambiarla después no altera lo ya firmado. */ address?: string };

/** Formato en el que llegó un documento de fuera. */
export type FileFormat = "pdf" | "foto";
/** Datos de un producto que no siempre se tienen. Lo que falta no se muestra ni se inventa. */
export type ProductInfo = { description?: string; brand?: string; model?: string; /** Observación sobre el producto. */ note?: string; /** Hay foto de referencia. */ photo?: boolean };
export type Line = { id: string; ref: string; name: string; qty: number; price: number; barcode: string; serial: boolean; /** Series que figuran en el documento. */ serials?: string[] } & ProductInfo;
/** Condiciones acordadas con el cliente. No hacen falta para entregar. */
export type Commercial = { payment: string; agent: string };
/** Un pedido con su factura y su albarán. Una visita puede tener varios. */
export type Doc = {
  id: string; orderRef: string; invoiceRef: string; noteRef: string; lines: Line[];
  /** Documentos que llegaron de fuera. El que no está aquí no tiene original: se consulta su ficha digital. */
  files?: Partial<Record<"factura" | "pedido" | "albaran", FileFormat>>;
  /** Lo que hay que hacer al descargar. Siempre lo ve quien reparte. */
  instructions?: string;
  note?: string;
  commercial?: Commercial;
};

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
  /** Estado de lo entregado, si la empresa lo controla. */
  condition?: "bueno" | "desperfecto";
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
  /** Documentos que cubre esta firma, cuando se confirman varios a la vez: todos con una sola firma, o uno por firma. */
  covers?: string[];
  /** Copia de lo que tenía delante quien firmó. No cambia aunque después se decida otra cosa. */
  signed?: string[];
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
  stamp?: Stamp;
  /** Productos correctos confirmados de una vez con «El resto está bien» o «Confirmar todos». */
  joint?: boolean;
  /** Intentos anteriores que conocía el móvil. Distingue un registro atrasado de uno del intento actual. */
  attempt?: number;
  /** Registros de otras personas que coinciden con este: aportan pruebas, no cantidades. */
  extras?: Resolution[];
};

/** Registros contradictorios de un mismo documento. La primera versión es la que llegó antes. */
export type Discrepancy = {
  id: string;
  docId: string;
  versions: Resolution[];
  status: "abierta" | "resuelta";
  openedAt: string;
  chosen?: number;
  resolvedBy?: string;
  resolvedAt?: string;
  reason?: string;
  /** La decisión ya se ha trasladado a mercancía, reglas y envíos. */
  applied?: boolean;
  /** Archivado retirado mientras se resuelve. */
  archivedAt?: string;
  /** De un intento anterior de entrega: se conserva, pero ya no afecta al actual. */
  past?: boolean;
  history: HistoryEntry[];
};

/** Registro y suceso que originaron una consecuencia automática, para poder anularla. */
export type Origin = { batch: string; trigger: string };

export type HistoryEntry = { at: string; text: string };

export type SendStatus = "revision" | "en_cola" | "enviado" | "error" | "sin_destinatario" | "bloqueado" | "anulado";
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
  /** Estado al que vuelve si se desbloquea. */
  heldStatus?: SendStatus;
  origin?: Origin;
  /** Visitas que resume, en los envíos de fin de jornada. */
  stopIds?: string[];
};

export type Stop = {
  id: string;
  date: string;
  establishmentId: string;
  /** A quién está asignada según cada criterio de reparto. */
  assigned: Partial<Record<Unit, string>>;
  /** Forma de organizarse con la que se asignó, si ya no es la de la empresa. Así conserva persona, vehículo y ruta. */
  org?: Dim[];
  order: number;
  docs: Doc[];
  resolutions: Record<string, Resolution>;
  discrepancies?: Discrepancy[];
  /** Resultados de intentos anteriores de los mismos documentos, con sus pruebas. */
  attempts?: Resolution[];
  /** Cuándo se programó otra vez. */
  reopenedAt?: string;
  archivedAt?: string;
  receivedAt?: string;
  quick?: boolean;
  history: HistoryEntry[];
};

export type Incident = { id: string; stopId: string; docId?: string; title: string; detail: string; by: string; at: string; open: boolean; photo?: boolean; origin?: Origin;
  /** Cómo se resolvió, quién y cuándo. */
  solution?: string; closedBy?: string; closedAt?: string;
  /** La misma incidencia comunicada por otra persona. */
  extras?: { by: string; at: string; detail: string; photo?: boolean }[] };
export type ReturnItem = {
  id: string;
  stopId: string;
  docId: string;
  lineId: string;
  product: string;
  ref: string;
  qty: number;
  reason: RejectReason;
  note?: string;
  photo?: boolean;
  status: "transito" | "recibido";
  receivedAt?: string;
  receivedBy?: string;
  /** Unidades que no aparecieron al recibirla. */
  missing?: number;
  /** Vehículo en el que va, si ha cambiado desde la entrega. */
  vehicleId?: string;
  /** Se queda en el vehículo por decisión de la empresa. */
  stays?: boolean;
  /** De un intento de entrega anterior. */
  past?: boolean;
  history?: HistoryEntry[];
};
/** Mercancía que salió a reparto y no se pudo entregar. Hay una ficha por documento, con toda su historia. */
export type Held = {
  id: string;
  stopId: string;
  docId: string;
  invoiceRef: string;
  lines: { lineId: string; product: string; qty: number }[];
  /** Por qué no se entregó la última vez. */
  reason: string;
  place: "vehiculo" | "almacen";
  vehicleId?: string;
  /** Quién responde de ella ahora. */
  keeper: string;
  /** Qué se ha decidido: que vuelva, que siga a bordo o que se entregue otra vez. */
  plan: "almacen" | "vehiculo" | "reparto";
  status: "abierta" | "entregada" | "cerrada";
  /** Número de intentos anteriores al último registrado. */
  attempt: number;
  at: string;
  missing?: { lineId: string; product: string; qty: number }[];
  history: HistoryEntry[];
};
/** Cierre de una jornada y lo que quedó sin registrar en ese momento. */
export type Closing = { id: string; unit: Unit; groupId: string; date: string; at: string; by: string; left: string[]; /** Quién lo ha visto en la oficina. */ seen?: { by: string; at: string } };
export type Alert = { id: string; audience: "almacen" | "trafico" | "responsable" | "administracion"; text: string; at: string; origin?: Origin; discrepancyId?: string;
  /** Por qué ha dejado de estar vigente. */
  closed?: string };
export type LogEntry = { id: string; at: string; text: string };
export type Report = { id: string; title: string; at: string; lines: string[]; origin?: Origin; stopIds?: string[]; closed?: string };
/** Cada vez que una regla produce una consecuencia. */
export type RuleRun = { id: string; ruleId: string; at: string; text: string; origin?: Origin; closed?: string };

export type Data = {
  today: string;
  establishments: Establishment[];
  workers: Worker[];
  /** Personas de la oficina que pueden resolver discrepancias. */
  managers: string[];
  vehicles: Vehicle[];
  groups: Record<Unit, Group[]>;
  warehouses: { id: string; name: string }[];
  branches: { id: string; name: string }[];
  /** Transportistas subcontratados. */
  carriers: { id: string; name: string }[];
  stops: Stop[];
  incidents: Incident[];
  returns: ReturnItem[];
  held: Held[];
  closings: Closing[];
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
  | { type: "end_day"; unit: Unit; groupId: string; by: string; /** Lo que esa persona vio pendiente al cerrar. */ left?: string[] }
  /** Quien la lleva dice qué hace con la mercancía no entregada. */
  | { type: "goods"; ids: string[]; to: "almacen" | "vehiculo"; vehicleId?: string; by: string }
);
