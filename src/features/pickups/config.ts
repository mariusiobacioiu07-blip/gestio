/** Configuración de Recogidas por empresa. Lo común con Entregas (reparto, destinos…) se hereda, no se repite. */
import { defaultConfig as deliveryDefault, templates as deliveryTemplates, type DeliveryConfig } from "../deliveries/config";
import type { CheckMode, FailReason, Measure, ProofId } from "./types";

type Option<K extends string> = { id: K; label: string; hint?: string };

export const profiles = [
  { id: "reparto", label: "Mercancía general", hint: "Una orden por producto, con serie si la tiene." },
  { id: "paqueteria", label: "Paquetería", hint: "Exige el código de devolución." },
  { id: "electro", label: "Electrodomésticos y electrónica", hint: "Revisión a la vista y foto. La serie, solo si la pides." },
  { id: "muebles", label: "Muebles", hint: "Pide que estén preparados para retirar." },
  { id: "reparacion", label: "Maquinaria y equipos", hint: "Accesorios y estado, también con destino a taller." },
  { id: "pales", label: "Palés y envases", hint: "Por cantidad, sin series." },
  { id: "lavanderia", label: "Textil en sacos", hint: "Por sacos, con peso confirmado en destino." },
] as const satisfies readonly Option<string>[];
export type ProfileId = (typeof profiles)[number]["id"];

export const baseChecks = [
  { id: "embalaje", label: "Embalaje original", hint: "La tienda debe tenerlo preparado." },
  { id: "estado", label: "Sin daños ni uso", hint: "Compara el estado con lo que exige la orden." },
  { id: "accesorios", label: "Accesorios requeridos", hint: "Los que indique cada orden." },
  { id: "modelo", label: "Modelo comprobado", hint: "Coincide con el de la orden." },
  { id: "serie", label: "Número de serie", hint: "Solo en productos con serie." },
  { id: "codigo", label: "Código de devolución", hint: "El que presenta la tienda." },
  { id: "foto", label: "Foto de la mercancía", hint: "Antes de cargarla." },
] as const satisfies readonly Option<string>[];

export const checkModes: Option<CheckMode>[] = [
  { id: "obligatorio", label: "Obligatorio" }, { id: "opcional", label: "Opcional" }, { id: "informativo", label: "Solo informar" }, { id: "no", label: "No" },
];

export const breachModes = [
  { id: "bloquear", label: "Impedir la recogida", hint: "Solo se puede justificar la visita." },
  { id: "autorizar", label: "Pedir autorización", hint: "La oficina decide si se recoge igualmente." },
  { id: "incidencia", label: "Recoger con incidencia", hint: "Se recoge y queda abierta una incidencia." },
] as const satisfies readonly Option<string>[];
export type BreachMode = (typeof breachModes)[number]["id"];

export const unplannedModes = [
  { id: "prohibido", label: "Prohibidas", hint: "El móvil no ofrece esta opción." },
  { id: "autorizacion", label: "Con autorización previa", hint: "El trabajador la pide y espera respuesta." },
  { id: "permitido", label: "Permitidas", hint: "El trabajador crea la orden y la recoge." },
] as const satisfies readonly Option<string>[];
export type UnplannedMode = (typeof unplannedModes)[number]["id"];

export const failReasons: Record<FailReason, string> = {
  ausente: "Producto ausente",
  embalaje: "Falta el embalaje exigido",
  condiciones: "No cumple las condiciones",
  cerrado: "Comercio cerrado",
  negativa: "La tienda se niega a entregarlo",
  aplazada: "La tienda pide aplazarlo",
  anulacion: "El cliente pide anular la recogida",
  otro: "Otro motivo",
};

export const proofs = [
  { id: "firma_repartidor", label: "Firma del repartidor" },
  { id: "firma_comercio", label: "Firma del comercio" },
  { id: "receptor", label: "Nombre de quien firma en el comercio" },
  { id: "foto_mercancia", label: "Foto de la mercancía" },
  { id: "foto_sello", label: "Foto del papel sellado" },
  { id: "observaciones", label: "Observaciones de la tienda" },
] as const satisfies readonly Option<ProofId>[];
export type ProofMode = "obligatorio" | "opcional" | "no";
export type ProofGroup = "retirada" | "sin_retirada";
export const proofGroups = [
  { id: "retirada", label: "Se retira mercancía" },
  { id: "sin_retirada", label: "No se retira nada" },
] as const satisfies readonly Option<ProofGroup>[];

export const receiptChannels = [
  { id: "papel", label: "Impresión" },
  { id: "qr", label: "Código QR" },
  { id: "pdf", label: "PDF" },
  { id: "correo", label: "Correo de la tienda" },
  { id: "whatsapp", label: "WhatsApp de la tienda" },
] as const satisfies readonly Option<string>[];
export type ReceiptChannel = (typeof receiptChannels)[number]["id"];

export const triggers = [
  { id: "recogida", label: "Recogida completa" },
  { id: "parcial", label: "Recogida parcial" },
  { id: "no_recogida", label: "No se ha podido recoger" },
  { id: "ausente", label: "Producto ausente" },
  { id: "embalaje", label: "Falta el embalaje" },
  { id: "cerrado", label: "Comercio cerrado" },
  { id: "danado", label: "Mercancía dañada" },
  { id: "excepcion", label: "Falta una prueba" },
  { id: "recibida", label: "Recibida en destino" },
  { id: "diferencia", label: "Diferencia en la recepción" },
] as const satisfies readonly Option<string>[];
export type TriggerId = (typeof triggers)[number]["id"];
export const conditions = [
  { id: "siempre", label: "Siempre" },
  { id: "intentos", label: "Si los intentos fallidos llegan a" },
  { id: "producto", label: "Si el producto contiene" },
] as const satisfies readonly Option<string>[];
export type ConditionId = (typeof conditions)[number]["id"];
export const actions = [
  { id: "archivar", label: "Archivar documentación" },
  { id: "responsable", label: "Informar al responsable" },
  { id: "trafico", label: "Avisar a tráfico" },
  { id: "almacen", label: "Avisar a almacén" },
  { id: "incidencia", label: "Abrir incidencia" },
  { id: "informe", label: "Generar informe" },
  { id: "drive", label: "Guardar en Drive" },
  { id: "erp", label: "Actualizar ERP" },
] as const satisfies readonly Option<string>[];
export type ActionId = (typeof actions)[number]["id"];
/** En la recepción ya no hay expediente de visita que enviar. */
export const actionsFor = (trigger: TriggerId): ActionId[] =>
  actions.map((a) => a.id).filter((a) => !(["recibida", "diferencia"].includes(trigger) && (a === "drive" || a === "erp")));
export type Rule = { id: string; trigger: TriggerId; condition: ConditionId; value: string; action: ActionId; active: boolean };

export type TemplateId = "esencial" | "profesional" | "personalizada";
export type ProductRule = { id: string; product: string; check: string; mode: CheckMode };

export type PickupConfig = {
  template: TemplateId;
  modified: boolean;
  /** Funcionalidades que usa la empresa. Las demostraciones de cada módulo muestran solo la suya. */
  modules: { entregas: boolean; recogidas: boolean };
  profile: ProfileId;
  /** Entrada, reparto, destinos, revisión y carpetas: los mismos ajustes que en Entregas. */
  shared: DeliveryConfig;
  multiLine: boolean;
  recurring: boolean;
  checks: Record<string, CheckMode>;
  /** Condiciones propias de la empresa. */
  customChecks: string[];
  productRules: ProductRule[];
  onBreach: BreachMode;
  proofs: Record<ProofGroup, Record<ProofId, ProofMode>>;
  receipts: ReceiptChannel[];
  /** Varias recogidas de la misma tienda se guardan de una vez, con una sola firma. */
  jointPickups: boolean;
  /** Quién elige la siguiente visita tras un intento fallido. */
  reprogram: "oficina" | "automatica";
  /** Avisos. Cero los desactiva. Ninguno cancela ni pausa nada. */
  warnDays: number;
  warnAttempts: number;
  warnSame: number;
  unplanned: UnplannedMode;
  /** El almacén también puede autorizar. */
  warehouseApproves: boolean;
  control: "simple" | "doble";
  verifySerial: boolean;
  /** Días en el vehículo antes de avisar. Cero lo desactiva. */
  transitDays: number;
  rules: Rule[];
};

const noChecks = Object.fromEntries(baseChecks.map((c) => [c.id, "no"])) as Record<string, CheckMode>;
const noProofs = Object.fromEntries(proofs.map((p) => [p.id, "no"])) as Record<ProofId, ProofMode>;
const rule = (id: string, trigger: TriggerId, action: ActionId, extra: Partial<Rule> = {}): Rule => ({ id, trigger, action, condition: "siempre", value: "", active: true, ...extra });

const professional: PickupConfig = {
  template: "profesional",
  modified: false,
  modules: { entregas: true, recogidas: true },
  profile: "reparto",
  shared: deliveryDefault,
  multiLine: false,
  recurring: true,
  checks: { ...noChecks, accesorios: "informativo", serie: "obligatorio", foto: "obligatorio" },
  customChecks: [],
  productRules: [],
  onBreach: "bloquear",
  proofs: {
    retirada: { ...noProofs, firma_repartidor: "obligatorio", foto_sello: "opcional", observaciones: "opcional" },
    sin_retirada: { ...noProofs, firma_comercio: "obligatorio", receptor: "obligatorio", foto_sello: "opcional", observaciones: "opcional" },
  },
  receipts: ["papel", "qr"],
  jointPickups: true,
  reprogram: "oficina",
  warnDays: 30,
  warnAttempts: 5,
  warnSame: 3,
  unplanned: "autorizacion",
  warehouseApproves: false,
  control: "simple",
  verifySerial: true,
  transitDays: 2,
  rules: [
    rule("p1", "recogida", "archivar"),
    rule("p2", "danado", "responsable"),
    rule("p3", "cerrado", "trafico"),
    rule("p4", "recogida", "almacen"),
    rule("p5", "diferencia", "incidencia"),
    rule("p6", "embalaje", "responsable", { condition: "intentos", value: "3" }),
  ],
};

const essential: PickupConfig = {
  ...professional,
  template: "esencial",
  shared: deliveryTemplates[0].config,
  recurring: false,
  checks: { ...noChecks, foto: "opcional" },
  proofs: {
    retirada: { ...noProofs, firma_repartidor: "obligatorio" },
    sin_retirada: { ...noProofs, observaciones: "obligatorio" },
  },
  receipts: ["papel"],
  warnDays: 0,
  warnAttempts: 0,
  unplanned: "prohibido",
  verifySerial: false,
  transitDays: 0,
  rules: [rule("p1", "recogida", "archivar")],
};

export const templates: { id: TemplateId; name: string; summary: string; config: PickupConfig }[] = [
  { id: "esencial", name: "Esencial", summary: "Recoger, firmar y saber qué queda pendiente.", config: essential },
  { id: "profesional", name: "Profesional", summary: "Condiciones, series, avisos y permisos para imprevistos.", config: professional },
  { id: "personalizada", name: "Personalizada", summary: "Parte de una base neutra y decide cada opción.", config: { ...professional, template: "personalizada", checks: { ...noChecks }, rules: [] } },
];
export const defaultConfig = professional;

/** Lo que cambia al elegir una actividad. No toca el resto de ajustes. */
export const profileChanges: Record<ProfileId, { checks: Record<string, CheckMode>; onBreach: BreachMode; custom: string[]; measure: Measure }> = {
  reparto: { checks: professional.checks, onBreach: "bloquear", custom: [], measure: "ud" },
  electro: { checks: { ...noChecks, modelo: "obligatorio", estado: "opcional", foto: "obligatorio" }, onBreach: "bloquear", custom: [], measure: "ud" },
  paqueteria: { checks: { ...noChecks, codigo: "obligatorio", foto: "opcional" }, onBreach: "bloquear", custom: [], measure: "bulto" },
  muebles: { checks: { ...noChecks, foto: "obligatorio", "Preparado para retirar": "obligatorio" }, onBreach: "bloquear", custom: ["Preparado para retirar"], measure: "ud" },
  reparacion: { checks: { ...noChecks, accesorios: "obligatorio", estado: "opcional", serie: "obligatorio", foto: "obligatorio" }, onBreach: "incidencia", custom: [], measure: "ud" },
  pales: { checks: { ...noChecks, foto: "opcional" }, onBreach: "autorizar", custom: [], measure: "palé" },
  lavanderia: { checks: { ...noChecks }, onBreach: "autorizar", custom: [], measure: "saco" },
};

/** Cambia lo que se comprueba en la calle. Lo que verifica el almacén se decide aparte y no se toca. */
export function applyProfile(config: PickupConfig, profile: ProfileId): PickupConfig {
  const change = profileChanges[profile];
  return { ...config, profile, modified: true, checks: { ...change.checks }, onBreach: change.onBreach, customChecks: [...change.custom] };
}

export const checkLabel = (id: string) => baseChecks.find((c) => c.id === id)?.label ?? id;
export const proofLabel = (id: ProofId) => proofs.find((p) => p.id === id)!.label;
export const channelName = (id: string) => receiptChannels.find((c) => c.id === id)?.label ?? id;
