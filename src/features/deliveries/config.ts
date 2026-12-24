/** Configuración del módulo Entregas por empresa: opciones, plantillas y textos. */
import type { Dim, FailedOutcome, Outcome, RejectReason, Unit } from "./types";

type Option<K extends string> = { id: K; label: string; hint?: string };

export const introMethods = [
  { id: "manual", label: "Creación manual" },
  { id: "pdf", label: "Importación PDF" },
  { id: "excel", label: "Importación Excel" },
  { id: "csv", label: "Importación CSV" },
  { id: "masiva", label: "Importación masiva" },
  { id: "foto", label: "Fotografía de documentos" },
  { id: "qr", label: "Escaneo de códigos QR" },
  { id: "barras", label: "Escaneo de códigos de barras" },
  { id: "correo", label: "Recepción automática desde correo" },
  { id: "erp", label: "Integración con ERP" },
  { id: "movil", label: "Creación desde el móvil del trabajador" },
  { id: "api", label: "Creación mediante API" },
] as const satisfies readonly Option<string>[];
export type IntroMethod = (typeof introMethods)[number]["id"];

export const units: (Option<Unit> & { hint: string })[] = [
  { id: "trabajador", label: "Por trabajador", hint: "Cada persona tiene su propia lista." },
  { id: "pareja", label: "Por conductor y ayudante", hint: "Cada pareja comparte una jornada." },
  { id: "equipo", label: "Por equipo de trabajadores", hint: "Dos equipos de tres personas." },
  { id: "vehiculo", label: "Por vehículo", hint: "Las entregas van con el vehículo y su carga." },
  { id: "ruta", label: "Por ruta", hint: "Rutas con sus paradas en orden." },
  { id: "zona", label: "Por zona geográfica", hint: "Cada zona tiene sus responsables." },
];
export const unitName: Record<Unit, string> = { trabajador: "Trabajador", pareja: "Pareja", equipo: "Equipo", vehiculo: "Vehículo", ruta: "Ruta", zona: "Zona" };

export const confirmLevels = [
  { id: "general", label: "Confirmación general", hint: "Un solo botón por visita." },
  { id: "establecimiento", label: "Por establecimiento", hint: "Se revisan sus documentos y se confirma una vez." },
  { id: "pedido", label: "Por pedido" },
  { id: "factura", label: "Por factura" },
  { id: "albaran", label: "Por albarán" },
] as const satisfies readonly Option<string>[];
export type ConfirmLevel = (typeof confirmLevels)[number]["id"];

export const controlDetails = [
  { id: "producto", label: "Control individual por producto" },
  { id: "cantidades", label: "Control por cantidades" },
  { id: "serie", label: "Control por número de serie" },
  { id: "visual", label: "Comprobación visual" },
  { id: "estado", label: "Control de calidad y estado" },
  { id: "barras", label: "Verificación con código de barras" },
] as const satisfies readonly Option<string>[];
export type ControlDetail = (typeof controlDetails)[number]["id"];

export const requirements = [
  { id: "foto_albaran", label: "Foto del albarán firmado" },
  { id: "foto_factura", label: "Foto de la factura" },
  { id: "foto_mercancia", label: "Foto de la mercancía" },
  { id: "varias_fotos", label: "Varias fotografías" },
  { id: "firma", label: "Firma en pantalla" },
  { id: "receptor", label: "Nombre del receptor" },
  { id: "pin", label: "Código PIN" },
  { id: "escaneo_productos", label: "Escaneo de productos" },
  { id: "escaneo_documentos", label: "Escaneo de documentos" },
  { id: "reconocimiento", label: "Reconocimiento de documentos" },
  { id: "fecha_hora", label: "Fecha y hora" },
  { id: "ubicacion", label: "Ubicación autorizada" },
  { id: "observaciones", label: "Observaciones" },
  { id: "campos", label: "Campos personalizados" },
] as const satisfies readonly Option<string>[];
export type RequirementId = (typeof requirements)[number]["id"];
export type RequirementMode = "obligatorio" | "opcional" | "no";

export const outcomeGroups = [
  { id: "completa", label: "Entrega completa" },
  { id: "parcial", label: "Parcial o rechazada" },
  { id: "fallida", label: "No realizada" },
] as const satisfies readonly Option<string>[];
export type OutcomeGroup = (typeof outcomeGroups)[number]["id"];

export const outcomes: Record<Outcome, string> = {
  completa: "Entrega completa",
  parcial: "Entrega parcial",
  rechazada: "Entrega rechazada",
  ausente: "Cliente ausente",
  cerrado: "Establecimiento cerrado",
  direccion: "Dirección incorrecta",
  acceso: "Imposibilidad de acceso",
  cancelado: "Pedido cancelado",
  aplazada: "Entrega aplazada",
  otro: "Otro motivo",
};
export const failedOutcomes: FailedOutcome[] = ["ausente", "cerrado", "direccion", "acceso", "cancelado", "aplazada", "otro"];
/** Observaciones frecuentes de cada motivo, para no teclearlas en la calle. Las elige quien está allí: nunca se rellenan solas. */
export const usualNotes: Partial<Record<Outcome, string[]>> = {
  ausente: ["No abre nadie", "He llamado y no contesta", "Pide que se vuelva otro día"],
  cerrado: ["Persiana bajada", "Cerrado por descanso", "Cerrado por vacaciones"],
  direccion: ["El número no existe", "El cliente se ha mudado"],
  acceso: ["Calle cortada", "El vehículo no cabe", "Sin zona de descarga"],
  cancelado: ["El cliente dice que lo ha anulado"],
  aplazada: ["Pide que se vuelva otro día", "No tienen sitio hoy"],
};
export const groupOf = (outcome: Outcome): OutcomeGroup =>
  outcome === "completa" ? "completa" : outcome === "parcial" || outcome === "rechazada" ? "parcial" : "fallida";

export const rejectReasons: Record<RejectReason, string> = {
  danado: "Producto dañado",
  equivocado: "Producto equivocado",
  no_acepta: "El cliente no lo acepta",
  cancelado: "Pedido cancelado",
  duplicado: "Producto duplicado",
  referencia: "Error de referencia",
  espacio: "Falta de espacio",
  otro: "Otro motivo",
};

export const destinations = [
  { id: "panel", label: "Panel de Gestio" },
  { id: "whatsapp", label: "WhatsApp Business" },
  { id: "correo", label: "Correo electrónico" },
  { id: "drive", label: "Google Drive" },
  { id: "onedrive", label: "Microsoft OneDrive" },
  { id: "dropbox", label: "Dropbox" },
  { id: "erp", label: "ERP" },
  { id: "servidor", label: "Servidor propio" },
  { id: "api", label: "API externa" },
  { id: "webhooks", label: "Webhooks" },
] as const satisfies readonly Option<string>[];
export type DestinationId = (typeof destinations)[number]["id"];

export const fileKeys = [
  { id: "fecha", label: "Fecha" },
  { id: "trabajador", label: "Trabajador" },
  { id: "vehiculo", label: "Vehículo" },
  { id: "cliente", label: "Cliente" },
  { id: "factura", label: "Factura" },
  { id: "operacion", label: "Tipo de operación" },
] as const satisfies readonly Option<string>[];
/** Lo que la empresa puede enseñar o no a quien reparte. El producto, la cantidad y las instrucciones van aparte: ver `features/goods`. */
export const workerRights = [
  { id: "originales", label: "Documentos originales" },
  { id: "productos", label: "Detalle de los productos" },
  { id: "referencias", label: "Referencias y códigos de barras" },
  { id: "modelos", label: "Marcas y modelos" },
  { id: "series", label: "Números de serie" },
  { id: "fotos", label: "Fotografías de referencia" },
  { id: "observaciones", label: "Observaciones" },
  { id: "precios", label: "Precios e importes" },
  { id: "comerciales", label: "Datos comerciales" },
  { id: "descarga", label: "Descargar documentos" },
] as const satisfies readonly Option<string>[];
export type WorkerRight = (typeof workerRights)[number]["id"];

export type FileKey = (typeof fileKeys)[number]["id"];

export const triggers = [
  { id: "completada", label: "Entrega completada" },
  { id: "confirmada", label: "Entrega confirmada (total o parcial)" },
  { id: "parcial", label: "Entrega parcial" },
  { id: "rechazado", label: "Producto rechazado" },
  { id: "danado", label: "Producto dañado" },
  { id: "ausente", label: "Cliente ausente" },
  { id: "sin_firma", label: "Falta la firma" },
  { id: "importe", label: "Entrega superior a un importe" },
  { id: "foto_factura", label: "Factura fotografiada" },
  { id: "fin_jornada", label: "Finalización de jornada" },
] as const satisfies readonly Option<string>[];
export type TriggerId = (typeof triggers)[number]["id"];

export const conditions = [
  { id: "siempre", label: "Siempre" },
  { id: "importe_mayor", label: "Si el importe supera (€)" },
  { id: "sector", label: "Si el sector del cliente es" },
] as const satisfies readonly Option<string>[];
export type ConditionId = (typeof conditions)[number]["id"];

export const actions = [
  { id: "archivar", label: "Archivar documentación" },
  { id: "justificante", label: "Enviar justificante al cliente" },
  { id: "responsable", label: "Informar al responsable" },
  { id: "devolucion", label: "Crear devolución" },
  { id: "incidencia", label: "Abrir incidencia" },
  { id: "almacen", label: "Avisar a almacén" },
  { id: "trafico", label: "Avisar a tráfico" },
  { id: "impedir", label: "Impedir la confirmación" },
  { id: "extra", label: "Exigir firma y nombre del receptor" },
  { id: "informe", label: "Generar informe" },
  { id: "drive", label: "Guardar en Drive" },
  { id: "erp", label: "Actualizar ERP" },
] as const satisfies readonly Option<string>[];
export type ActionId = (typeof actions)[number]["id"];

const confirmTriggers: TriggerId[] = ["completada", "confirmada", "parcial", "rechazado", "danado", "importe"];
/** Solo se ofrecen las combinaciones que tienen una consecuencia. */
export function actionsFor(trigger: TriggerId): ActionId[] {
  const all = actions.map((a) => a.id);
  return all.filter((action) => {
    if (action === "impedir") return trigger === "sin_firma";
    if (action === "extra") return confirmTriggers.includes(trigger);
    if (action === "devolucion") return ["parcial", "rechazado", "danado", "ausente"].includes(trigger);
    if (action === "justificante" || action === "incidencia") return trigger !== "fin_jornada";
    return true;
  });
}

export type Rule = {
  id: string;
  trigger: TriggerId;
  condition: ConditionId;
  value: string;
  action: ActionId;
  active: boolean;
};

export type TemplateId = "esencial" | "profesional" | "personalizada";

/** Condiciones para enviar sin revisión. `max` a 0 no limita el importe. */
export type AutoSend = { on: boolean; complete: boolean; undamaged: boolean; proofs: boolean; noIncidents: boolean; max: number };

export type DeliveryConfig = {
  template: TemplateId;
  modified: boolean;
  intro: IntroMethod[];
  /** Solo fotografiar y enviar, sin rutas ni pedidos previos. */
  quickOnly: boolean;
  /** Todo lo que usa la empresa para organizarse. Se combina. */
  assign: Dim[];
  /** Trabaja una sola persona: lo nuevo es suyo y no se le enseñan otras jornadas vacías. */
  solo: boolean;
  /** Lo que da nombre a cada jornada. Se deduce de `assign`: ver `leadUnit`. */
  assignBy: Unit;
  planByDate: boolean;
  autoAssign: boolean;
  allowUnassigned: boolean;
  freeOrder: boolean;
  confirmLevel: ConfirmLevel;
  control: ControlDetail[];
  confirmAll: boolean;
  /** «El resto está bien»: tras marcar lo que falla, confirma de una vez los demás productos. */
  restOk: boolean;
  /** Una sola firma vale para varios documentos del mismo establecimiento. */
  jointSign: boolean;
  /** La visita se cierra sola al registrar lo último, si no queda nada pendiente. */
  autoClose: boolean;
  /** «Ha llegado todo»: el almacén confirma de una vez lo que esperaba. */
  allArrived: boolean;
  /** Qué se hace con lo que no se entrega, si nadie decide otra cosa. */
  leftover: "almacen" | "vehiculo";
  requirements: Record<OutcomeGroup, Record<RequirementId, RequirementMode>>;
  customFields: string[];
  /** Motivos de entrega no realizada propios de la empresa. */
  customOutcomes: string[];
  /** Qué puede consultar quien reparte. Consultar nunca confirma ni cambia nada. */
  see: WorkerRight[];
  destinations: DestinationId[];
  recipients: { channel: "correo" | "whatsapp"; department: string; value: string }[];
  review: boolean;
  /** Con revisión: lo que cumpla todas estas condiciones sale sin esperar. */
  auto: AutoSend;
  fileBy: FileKey[];
  rules: Rule[];
};

function reqs(on: Partial<Record<RequirementId, RequirementMode>>) {
  return Object.fromEntries(requirements.map((r) => [r.id, on[r.id] ?? "no"])) as Record<RequirementId, RequirementMode>;
}

const rule = (id: string, trigger: TriggerId, action: ActionId, extra: Partial<Rule> = {}): Rule => ({
  id, trigger, action, condition: "siempre", value: "", active: true, ...extra,
});

/** Apagado al empezar, con las condiciones más prudentes ya elegidas. */
const autoOff: AutoSend = { on: false, complete: true, undamaged: true, proofs: true, noIncidents: true, max: 0 };

const essential: DeliveryConfig = {
  template: "esencial",
  modified: false,
  intro: ["manual", "foto", "movil"],
  quickOnly: false,
  assign: ["trabajador", "fecha"],
  solo: false,
  assignBy: "trabajador",
  planByDate: true,
  autoAssign: false,
  allowUnassigned: false,
  freeOrder: true,
  confirmLevel: "general",
  control: [],
  confirmAll: true,
  restOk: true,
  jointSign: true,
  autoClose: true,
  allArrived: true,
  leftover: "almacen",
  requirements: {
    completa: reqs({ foto_albaran: "obligatorio", observaciones: "opcional", fecha_hora: "obligatorio" }),
    parcial: reqs({ foto_mercancia: "obligatorio", observaciones: "obligatorio", fecha_hora: "obligatorio" }),
    fallida: reqs({ observaciones: "opcional", fecha_hora: "obligatorio" }),
  },
  customFields: ["Número de bultos"],
  customOutcomes: [],
  see: workerRights.map((r) => r.id),
  destinations: ["panel", "whatsapp"],
  recipients: [{ channel: "whatsapp", department: "Oficina", value: "000 000 001 (ficticio)" }],
  review: false,
  auto: autoOff,
  fileBy: ["fecha", "cliente"],
  rules: [
    rule("r1", "completada", "archivar"),
    rule("r2", "rechazado", "devolucion"),
    rule("r3", "rechazado", "almacen"),
  ],
};

const professional: DeliveryConfig = {
  template: "profesional",
  modified: false,
  intro: ["manual", "pdf", "excel", "foto"],
  quickOnly: false,
  assign: ["conductor", "ayudante", "vehiculo", "ruta", "fecha"],
  solo: false,
  assignBy: "ruta",
  planByDate: true,
  autoAssign: false,
  allowUnassigned: false,
  freeOrder: true,
  confirmLevel: "factura",
  control: ["cantidades"],
  confirmAll: true,
  restOk: true,
  jointSign: true,
  autoClose: true,
  allArrived: true,
  leftover: "almacen",
  requirements: {
    completa: reqs({ foto_albaran: "obligatorio", firma: "obligatorio", receptor: "obligatorio", fecha_hora: "obligatorio", foto_mercancia: "opcional", observaciones: "opcional" }),
    parcial: reqs({ foto_mercancia: "obligatorio", firma: "obligatorio", receptor: "obligatorio", fecha_hora: "obligatorio", observaciones: "opcional" }),
    fallida: reqs({ foto_mercancia: "opcional", observaciones: "obligatorio", fecha_hora: "obligatorio", ubicacion: "opcional" }),
  },
  customFields: ["Número de bultos"],
  customOutcomes: ["Sin sitio para descargar"],
  see: workerRights.map((r) => r.id),
  destinations: ["panel", "correo", "drive"],
  recipients: [
    { channel: "correo", department: "Administración", value: "administracion@ejemplo.test" },
    { channel: "correo", department: "Tráfico", value: "trafico@ejemplo.test" },
  ],
  review: true,
  auto: autoOff,
  fileBy: ["fecha", "cliente", "factura"],
  rules: [
    rule("r1", "completada", "archivar"),
    rule("r2", "completada", "justificante"),
    rule("r3", "rechazado", "devolucion"),
    rule("r4", "rechazado", "almacen"),
    rule("r5", "danado", "responsable"),
    rule("r6", "parcial", "incidencia"),
    rule("r7", "ausente", "trafico"),
    rule("r8", "sin_firma", "impedir"),
    rule("r9", "importe", "extra", { condition: "importe_mayor", value: "2000" }),
    rule("r10", "fin_jornada", "informe"),
    rule("r11", "foto_factura", "drive"),
    rule("r12", "confirmada", "erp", { active: false }),
  ],
};

export const templates: { id: TemplateId; name: string; summary: string; config: DeliveryConfig }[] = [
  { id: "esencial", name: "Esencial", summary: "Para sustituir WhatsApp: foto, confirmar y enviar.", config: essential },
  { id: "profesional", name: "Profesional", summary: "Rutas, control por factura, firma y revisión en oficina.", config: professional },
  {
    id: "personalizada",
    name: "Personalizada",
    summary: "Parte de una base neutra y decide cada opción.",
    config: { ...professional, template: "personalizada", confirmLevel: "establecimiento", control: [], review: false },
  },
];

export const defaultConfig = professional;
