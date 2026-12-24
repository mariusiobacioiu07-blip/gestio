/** Todas las opciones de Gestio, con su explicación y su comportamiento. Añadir una opción es añadirla aquí. */
import * as common from "../../content/catalog/es/comunes";
import * as deliveryText from "../../content/catalog/es/entregas";
import { groups } from "../../content/catalog/es/grupos";
import * as pickupText from "../../content/catalog/es/recogidas";
import { canBeSolo, crowdDims, dims, peopleDims, setAssign } from "../deliveries/assign";
import * as D from "../deliveries/config";
import type { Dim } from "../deliveries/types";
import * as P from "../pickups/config";
import { neededRights } from "../goods/goods";
import type { CheckMode } from "../pickups/types";
import type { GroupId, Kind, Module, Option, Planned, RulePiece, Text, Value } from "./types";

type Config = P.PickupConfig;
type Shared = D.DeliveryConfig;
const both: Module[] = ["entregas", "recogidas"];
const editShared = (config: Config, change: Partial<Shared>): Config => ({ ...config, modified: true, shared: { ...config.shared, ...change, modified: true } });
const editOwn = (config: Config, change: Partial<Config>): Config => ({ ...config, ...change, modified: true });
/** Marca o quita un elemento. Con `order`, la lista conserva el orden del catálogo y no el de los clics. */
const toggled = <T,>(list: readonly T[], item: T, on: unknown, order?: readonly { id: T }[]): T[] => {
  const next = on ? (list.includes(item) ? [...list] : [...list, item]) : list.filter((x) => x !== item);
  return order ? order.map((x) => x.id).filter((id) => next.includes(id)) : next;
};
type Extra = Partial<Pick<Option, "levels" | "scopes" | "simulated" | "requires" | "blocked" | "later" | "article" | "tour" | "advanced">>;
const option = (id: string, group: GroupId, question: string, name: string, text: Text, kind: Kind, modules: Module[], effect: string, read: Option["read"], write: Option["write"], extra: Extra = {}): Option => ({ id, group, question, name, text, kind, modules, effect, read, write, ...extra });
type Keys<C, V> = { [K in keyof C]: C[K] extends V ? K : never }[keyof C];

/* ---------- Funcionalidades ---------- */

const moduleName: Record<Module, string> = { entregas: "Entregas", recogidas: "Recogidas" };
const functions = both.map((id) => {
  const other = id === "entregas" ? "recogidas" : "entregas";
  return option(`funcion.${id}`, "funciones", "¿Qué quieres gestionar?", moduleName[id], common.modules[id], "varias", both, "Aparece su apartado en el panel y su trabajo en el móvil.",
    (c) => c.modules[id], (c, v) => editOwn(c, { modules: { ...c.modules, [id]: Boolean(v) } }),
    { article: `${id}.que-es`, tour: `${id}.empresa`, blocked: (c) => (c.modules[id] && !c.modules[other] ? `Es la única activa. Para quitarla, activa antes ${moduleName[other]}.` : undefined) });
});
export const planned: Planned[] = Object.entries(common.planned).map(([name, short]) => ({ id: `prevista.${name}`, name, short }));

/* ---------- Entrada ---------- */

const camera = "La cámara y la lectura se simulan.";
const files = "Se prueba con archivos de ejemplo: no se sube ninguno tuyo.";
const link = "Todavía no hay conexión real: en la demostración se simula.";
const introSimulated: Partial<Record<D.IntroMethod, string>> = { pdf: files, excel: files, csv: files, masiva: files, foto: camera, qr: camera, barras: camera, correo: link, erp: link, api: link };
const howIn = "¿Cómo entran las operaciones?";
const entry = [
  option("entrada.rapido", "entrada", "¿Quieres empezar por lo más sencillo?", "Solo quiero sustituir WhatsApp", common.introOwn.quickOnly, "varias", ["entregas"], "El móvil muestra solo «Nueva entrega» y lo enviado.",
    (c) => c.shared.quickOnly, (c, v) => editShared(c, { quickOnly: Boolean(v) }), { simulated: camera, article: "entregas.rapido" }),
  ...D.introMethods.map((m) => option(`entrada.${m.id}`, "entrada", howIn, m.label, common.intro[m.id], "varias", m.id === "movil" ? ["entregas"] : both,
    m.id === "movil" ? "Botón «Nueva entrega» en el móvil." : ["qr", "barras", "foto"].includes(m.id) ? "Botón de alta en el móvil o en Importar." : "Botón de alta o importación en Empresa.",
    (c) => c.shared.intro.includes(m.id), (c, v) => editShared(c, { intro: toggled(c.shared.intro, m.id, v, D.introMethods) }), { simulated: introSimulated[m.id] })),
  option("entrada.varios", "entrada", "¿Cómo son tus recogidas?", "Varios productos en una orden", common.introOwn.multiLine, "varias", ["recogidas"], "Se nota al crear o importar órdenes.", (c) => c.multiLine, (c, v) => editOwn(c, { multiLine: Boolean(v) })),
  option("entrada.periodicos", "entrada", "¿Cómo son tus recogidas?", "Servicios periódicos", common.introOwn.recurring, "varias", ["recogidas"], "Las órdenes aparecen solas en su fecha.", (c) => c.recurring, (c, v) => editOwn(c, { recurring: Boolean(v) }), { article: "recogidas.periodica" }),
];

/* ---------- Asignación ---------- */

const dimNames: Record<Dim, string> = {
  ruta: "Rutas", zona: "Zonas geográficas", trabajador: "Trabajadores individuales", conductor: "Conductores", ayudante: "Ayudantes", equipo: "Equipos", vehiculo: "Vehículos", fecha: "Planificación por fechas", turno: "Turnos", almacen: "Almacenes", delegacion: "Delegaciones", transportista: "Transportistas subcontratados",
};
const dimQuestion: Record<Dim, string> = {
  ruta: "¿Cómo organiza la empresa sus operaciones?", zona: "¿Cómo organiza la empresa sus operaciones?",
  trabajador: "¿Quién realiza las operaciones?", conductor: "¿Quién realiza las operaciones?", ayudante: "¿Quién realiza las operaciones?", equipo: "¿Quién realiza las operaciones?",
  vehiculo: "¿Qué vehículos utiliza?", fecha: "¿Cómo planifica las jornadas?", turno: "¿Cómo planifica las jornadas?", almacen: "¿Desde dónde se realizan las operaciones?", delegacion: "¿Desde dónde se realizan las operaciones?", transportista: "¿Quién realiza las operaciones?",
};
export const assignQuestions = [...new Set((["ruta", "trabajador", "vehiculo", "fecha", "almacen"] as Dim[]).map((d) => dimQuestion[d]))];
const notAlone = "Has indicado que trabajas solo. Si va a trabajar más gente, desactiva antes «Trabajo solo».";
/** Por qué no se puede marcar o quitar algo ahora. */
function dimBlocked(id: Dim, c: Config) {
  const on = c.shared.assign.includes(id);
  if (!on && c.shared.solo && crowdDims.includes(id)) return notAlone;
  if (!on) return id === "ayudante" && !c.shared.assign.includes("conductor") ? "Un ayudante acompaña a un conductor. Activa antes «Conductores»." : undefined;
  if (id === "trabajador" && c.shared.solo) return "Es quien hace todo el trabajo cuando trabajas solo.";
  if (id === "conductor" && c.shared.assign.includes("ayudante")) return "Los ayudantes acompañan a un conductor. Para quitarlo, quita antes «Ayudantes».";
  if (peopleDims.includes(id) && !c.shared.assign.some((d) => d !== id && peopleDims.includes(d))) return "Hace falta al menos una forma de saber quién trabaja. Para quitarla, activa antes otra de esta pregunta.";
}
const assignment = [
  ...dims.map((id) => option(`asignacion.${id}`, "asignacion", dimQuestion[id], dimNames[id], common.dims[id], "varias", both, "Campo propio en Asignaciones, en el móvil y en los filtros del panel.",
    (c) => c.shared.assign.includes(id), (c, v) => ({ ...c, modified: true, shared: { ...setAssign(c.shared, toggled(c.shared.assign, id, v)), modified: true } }),
    { blocked: (c) => dimBlocked(id, c), later: crowdDims.includes(id) ? (c: Config) => c.shared.solo : undefined, requires: id === "ayudante" ? [{ id: "asignacion.conductor", why: "Un ayudante acompaña a un conductor." }] : undefined, article: "configuracion.asignacion" })),
  // Va después de las demás: solo vale si no hay ninguna que pida un equipo.
  option("asignacion.solo", "asignacion", dimQuestion.trabajador, "Trabajo solo", common.assignOwn.solo, "varias", both, "Lo nuevo es suyo sin elegir a nadie, y desaparecen las jornadas y los móviles vacíos.", (c) => c.shared.solo, (c, v) => editShared(c, { solo: Boolean(v) }),
    { article: "configuracion.autonomo", blocked: (c) => (c.shared.solo || canBeSolo(c.shared.assign) ? undefined : `Es para una sola persona. ${c.shared.assign.includes("trabajador") ? "" : "Activa «Trabajadores individuales». "}${c.shared.assign.some((d) => crowdDims.includes(d)) ? `Quita antes: ${c.shared.assign.filter((d) => crowdDims.includes(d)).map((d) => dimNames[d]).join(", ")}.` : ""}`.trim()) }),
  option("asignacion.automatica", "asignacion", dimQuestion.ruta, "Asignación automática por zona", common.assignOwn.autoAssign, "varias", both, "Las altas nuevas llegan ya asignadas y aparece «Asignar pendientes por zona».", (c) => c.shared.autoAssign, (c, v) => editShared(c, { autoAssign: Boolean(v) }), { later: (c) => c.shared.solo }),
  option("asignacion.libres", "asignacion", dimQuestion.trabajador, "Coger trabajo sin asignar", common.assignOwn.allowUnassigned, "varias", both, "Lista «sin asignar» en el móvil.", (c) => c.shared.allowUnassigned, (c, v) => editShared(c, { allowUnassigned: Boolean(v) }), { later: (c) => c.shared.solo }),
  option("asignacion.orden", "asignacion", dimQuestion.fecha, "Orden de paradas libre", common.assignOwn.freeOrder, "varias", both, "Flechas para mover paradas en el móvil.", (c) => c.shared.freeOrder, (c, v) => editShared(c, { freeOrder: Boolean(v) })),
];

/* ---------- Control y pruebas de Entregas ---------- */

const scan = "El escáner se simula.";
const checking = [
  ...D.confirmLevels.map((l) => option(`control.${l.id}`, "control", "¿Qué confirma el trabajador?", l.label, deliveryText.levels[l.id], "una", ["entregas"], "Botones de confirmar en cada visita.", (c) => c.shared.confirmLevel === l.id, (c, v) => (v ? editShared(c, { confirmLevel: l.id }) : c))),
  ...D.controlDetails.map((d) => option(`control.${d.id}`, "control", "¿Qué se comprueba de cada producto?", d.label, deliveryText.control[d.id], "varias", ["entregas"], "Pasos en la lista de productos antes de confirmar.",
    (c) => c.shared.control.includes(d.id), (c, v) => editShared(c, { control: toggled(c.shared.control, d.id, v, D.controlDetails) }),
    { simulated: d.id === "serie" || d.id === "barras" ? scan : undefined, blocked: (c) => (c.shared.confirmLevel === "general" ? "Con la confirmación general no se revisan productos. Elige antes otra forma de confirmar." : undefined) })),
  option("control.conjunta", "control", "¿Cómo se agiliza?", "Confirmación conjunta", deliveryText.confirmAll, "varias", ["entregas"], "Botones «Confirmar todos» y «Confirmar todo lo pendiente».", (c) => c.shared.confirmAll, (c, v) => editShared(c, { confirmAll: Boolean(v) })),
  option("control.resto", "control", "¿Cómo se agiliza?", "«El resto está bien»", deliveryText.restOk, "varias", ["entregas"], "Botón «El resto está bien» en las entregas parciales.", (c) => c.shared.restOk, (c, v) => editShared(c, { restOk: Boolean(v) }), { article: "entregas.resto-bien" }),
  option("control.firma", "control", "¿Cómo se agiliza?", "Una firma para varios documentos", deliveryText.jointSign, "varias", ["entregas"], "Encima de la firma se lee qué documentos cubre.", (c) => c.shared.jointSign, (c, v) => editShared(c, { jointSign: Boolean(v) }), { article: "entregas.firma-conjunta" }),
];
export const proofLevels = [{ id: "obligatorio", label: "Obligatorio" }, { id: "opcional", label: "Opcional" }, { id: "no", label: "No" }] as const;
const proofSimulated: Partial<Record<D.RequirementId, string>> = { foto_albaran: camera, foto_factura: camera, foto_mercancia: camera, varias_fotos: camera, pin: "El código de ejemplo es 1234.", escaneo_productos: scan, escaneo_documentos: scan, reconocimiento: camera, ubicacion: "La posición se simula: no se consulta la tuya." };
const evidence = [
  ...D.requirements.map((r) => option(`prueba.${r.id}`, "pruebas", "¿Qué debe aportar el trabajador?", r.label, deliveryText.requirements[r.id], "nivel", ["entregas"], "Apartado Comprobantes, antes de confirmar.",
    (c, scope = "completa") => c.shared.requirements[scope as D.OutcomeGroup][r.id],
    (c, v, scope = "completa") => editShared(c, { requirements: { ...c.shared.requirements, [scope]: { ...c.shared.requirements[scope as D.OutcomeGroup], [r.id]: v as D.RequirementMode } } }),
    { levels: proofLevels, scopes: D.outcomeGroups, simulated: proofSimulated[r.id], requires: r.id === "campos" ? [{ id: "prueba.propios", why: "Muestra los campos que hayas creado." }] : undefined })),
  option("prueba.propios", "pruebas", "¿Necesitas algo propio?", "Campos propios", deliveryText.requirementOwn.customFields, "lista", ["entregas"], "Casillas nuevas en Comprobantes.", (c) => c.shared.customFields.join(", "), (c) => c),
  option("prueba.motivos", "pruebas", "¿Necesitas algo propio?", "Motivos propios de no entrega", deliveryText.requirementOwn.customOutcomes, "lista", ["entregas"], "Lista de resultados del móvil.", (c) => c.shared.customOutcomes.join(", "), (c) => c),
];

/* ---------- Lo que ve quien reparte ---------- */

const rightQuestion: Record<D.WorkerRight, string> = {
  originales: "¿Qué documentos puede abrir?", descarga: "¿Qué documentos puede abrir?", productos: "¿Qué ve de cada producto?", referencias: "¿Qué ve de cada producto?", modelos: "¿Qué ve de cada producto?", series: "¿Qué ve de cada producto?", fotos: "¿Qué ve de cada producto?", observaciones: "¿Qué ve de cada producto?",
  precios: "¿Qué información económica puede ver?", comerciales: "¿Qué información económica puede ver?",
};
const rightReason: Partial<Record<D.WorkerRight, string>> = {
  productos: "Con vuestra forma de confirmar se revisan los productos: hay que verlos.", referencias: "Pedís verificar el código de barras: hay que verlo.", series: "Pedís controlar el número de serie: hay que verlo.", fotos: "Pedís una comprobación visual: hace falta la foto.",
};
const consulting = D.workerRights.map((r) => option(`consulta.${r.id}`, "consulta", rightQuestion[r.id], r.label, common.see[r.id], "varias", both, "Mercancía y documentos de cada visita, en el móvil.",
  (c) => c.shared.see.includes(r.id), (c, v) => editShared(c, { see: toggled(c.shared.see, r.id, v, D.workerRights) }),
  // Solo se impide quitar lo que hace falta. Añadirlo siempre se puede.
  { article: "entregas.mercancia", simulated: r.id === "fotos" ? "La foto de referencia es un dibujo." : undefined, blocked: (c) => (c.modules.entregas && c.shared.see.includes(r.id) && neededRights(c.shared).includes(r.id) ? rightReason[r.id] : undefined) }));

/* ---------- Condiciones, justificantes y seguimiento de Recogidas ---------- */

const conditions = [
  ...P.profiles.map((p) => option(`condicion.${p.id}`, "condiciones", "¿Qué recoges?", p.label, pickupText.profiles[p.id], "una", ["recogidas"], "Cambia las condiciones de este apartado.", (c) => c.profile === p.id, (c, v) => (v ? P.applyProfile(c, p.id) : c))),
  ...P.baseChecks.map((k) => option(`condicion.${k.id}`, "condiciones", "¿Qué debe cumplir la mercancía?", k.label, pickupText.checks[k.id], "nivel", ["recogidas"], "Preguntas antes de cargar.",
    (c) => c.checks[k.id] ?? "no", (c, v) => editOwn(c, { checks: { ...c.checks, [k.id]: v as CheckMode } }), { levels: P.checkModes, simulated: k.id === "foto" || k.id === "serie" ? camera : undefined })),
  option("condicion.propias", "condiciones", "¿Necesitas algo propio?", "Condiciones propias", pickupText.conditionOwn.customChecks, "lista", ["recogidas"], "Preguntas nuevas antes de cargar.", (c) => c.customChecks.join(", "), (c) => c),
  option("condicion.productos", "condiciones", "¿Necesitas algo propio?", "Excepciones por producto", pickupText.conditionOwn.productRules, "lista", ["recogidas"], "Exigencias distintas según el producto.", (c) => c.productRules.map((r) => r.product).join(", "), (c) => c),
  ...P.breachModes.map((m) => option(`condicion.${m.id}`, "condiciones", "Si no se cumple algo obligatorio, ¿qué debe pasar?", m.label, pickupText.breach[m.id], "una", ["recogidas"], "Lo que ofrece el móvil cuando algo no se cumple.", (c) => c.onBreach === m.id, (c, v) => (v ? editOwn(c, { onBreach: m.id }) : c))),
];
const receiptsList = [
  ...P.proofs.map((p) => option(`justificante.${p.id}`, "justificantes", "¿Qué prueba queda de cada visita?", p.label, pickupText.proofs[p.id], "nivel", ["recogidas"], "Apartado Firmas y pruebas del móvil.",
    (c, scope = "retirada") => c.proofs[scope as P.ProofGroup][p.id], (c, v, scope = "retirada") => editOwn(c, { proofs: { ...c.proofs, [scope]: { ...c.proofs[scope as P.ProofGroup], [p.id]: v as P.ProofMode } } }),
    { levels: proofLevels, scopes: P.proofGroups, simulated: p.id.startsWith("foto") ? camera : undefined })),
  ...P.receiptChannels.map((r) => option(`copia.${r.id}`, "justificantes", "¿Cómo recibe la tienda su copia?", r.label, pickupText.receipts[r.id], "varias", ["recogidas"], "Botones del justificante en el móvil.", (c) => c.receipts.includes(r.id), (c, v) => editOwn(c, { receipts: toggled(c.receipts, r.id, v, P.receiptChannels) }), { simulated: "La impresión y los envíos se simulan." })),
  option("justificante.juntas", "justificantes", "¿Cómo se agilizan varias recogidas?", "Recoger varias juntas", pickupText.jointPickups, "varias", ["recogidas"], "Botón «Recoger juntas» en las visitas con más de una recogida.", (c) => c.jointPickups, (c, v) => editOwn(c, { jointPickups: Boolean(v) }), { article: "recogidas.juntas" }),
  ...P.unplannedModes.map((u) => option(`imprevistas.${u.id}`, "justificantes", "Si en la tienda aparece algo más, ¿qué se hace?", { prohibido: "Prohibidas", autorizacion: "Con autorización previa", permitido: "Permitidas" }[u.id], pickupText.unplanned[u.id], "una", ["recogidas"], "Botón «Solicitar otra recogida» del móvil.", (c) => c.unplanned === u.id, (c, v) => (v ? editOwn(c, { unplanned: u.id }) : c), { article: "recogidas.imprevista" })),
  option("imprevistas.almacen", "justificantes", "Si en la tienda aparece algo más, ¿qué se hace?", "El almacén también puede autorizar", pickupText.followOwn.warehouseApproves, "varias", ["recogidas"], "Peticiones en la pantalla del almacén.", (c) => c.warehouseApproves, (c, v) => editOwn(c, { warehouseApproves: Boolean(v) }),
    { requires: [{ id: "imprevistas.autorizacion", why: "Sin autorización previa no hay nada que aprobar." }], blocked: (c) => (c.unplanned === "autorizacion" ? undefined : "Solo tiene sentido si las imprevistas necesitan autorización previa.") }),
];
const number = (id: string, question: string, name: string, text: Text, key: Keys<Config, number>, effect: string) =>
  option(id, "seguimiento", question, name, text, "numero", ["recogidas"], effect, (c) => c[key] as number, (c, v) => editOwn(c, { [key]: Math.max(0, Math.min(365, Math.round(Number(v) || 0))) }));
const follow = pickupText.followOwn;
const alerts = "¿Qué quieres que te avise?";
const leftover = "Si algo no se puede entregar, ¿qué se hace con la mercancía?";
const tracking = [
  option("seguimiento.oficina", "seguimiento", "Si no se puede recoger, ¿quién decide cuándo volver?", "Decide la oficina", follow.oficina, "una", ["recogidas"], "Apartado Pendientes de la empresa.", (c) => c.reprogram === "oficina", (c, v) => (v ? editOwn(c, { reprogram: "oficina" }) : c), { article: "recogidas.reprogramar" }),
  option("seguimiento.automatica", "seguimiento", "Si no se puede recoger, ¿quién decide cuándo volver?", "Próxima visita automática", follow.automatica, "una", ["recogidas"], "La orden aparece sola en la próxima visita.", (c) => c.reprogram === "automatica", (c, v) => (v ? editOwn(c, { reprogram: "automatica" }) : c), { article: "recogidas.reprogramar" }),
  number("seguimiento.dias", alerts, "Días abierta", follow.warnDays, "warnDays", "Avisos en Pendientes."),
  number("seguimiento.intentos", alerts, "Intentos fallidos", follow.warnAttempts, "warnAttempts", "Avisos en Pendientes."),
  number("seguimiento.motivo", alerts, "Mismo motivo seguido", follow.warnSame, "warnSame", "Avisos en Pendientes."),
  number("seguimiento.transito", alerts, "Días en el vehículo", follow.transitDays, "transitDays", "Avisos en Almacén y Pendientes."),
  option("seguimiento.vuelve", "seguimiento", leftover, "Vuelve al almacén", common.warehouse.vuelve, "una", both, "Aparece en la recepción del almacén.", (c) => c.shared.leftover === "almacen", (c, v) => (v ? editShared(c, { leftover: "almacen" }) : c), { article: "entregas.no-entregado" }),
  option("seguimiento.abordo", "seguimiento", leftover, "Se queda en el vehículo", common.warehouse.abordo, "una", both, "Sigue a cargo de quien la lleva hasta que se decida otra cosa.", (c) => c.shared.leftover === "vehiculo", (c, v) => (v ? editShared(c, { leftover: "vehiculo" }) : c), { article: "entregas.no-entregado" }),
  option("seguimiento.cierre", "seguimiento", "¿Cuándo termina una visita?", "Cierre automático de la visita", common.autoClose, "varias", both, "La visita queda hecha al guardar lo último, con un aviso.", (c) => c.shared.autoClose, (c, v) => editShared(c, { autoClose: Boolean(v) }), { article: "recogidas.cierre-automatico" }),
  option("seguimiento.todo", "seguimiento", "¿Cómo se agiliza la recepción?", "«Ha llegado todo»", common.warehouse.todo, "varias", both, "Botón «Ha llegado todo» en la pantalla del almacén.", (c) => c.shared.allArrived, (c, v) => editShared(c, { allArrived: Boolean(v) }), { article: "entregas.ha-llegado-todo" }),
  option("seguimiento.simple", "seguimiento", "¿Cómo se comprueba lo que llega?", "Control simple", follow.simple, "una", ["recogidas"], "Recepción en la pantalla del almacén.", (c) => c.control === "simple", (c, v) => (v ? editOwn(c, { control: "simple" }) : c), { article: "recogidas.recibir" }),
  option("seguimiento.doble", "seguimiento", "¿Cómo se comprueba lo que llega?", "Doble control", follow.doble, "una", ["recogidas"], "Segunda comprobación en la pantalla del almacén.", (c) => c.control === "doble", (c, v) => (v ? editOwn(c, { control: "doble" }) : c), { article: "recogidas.recibir" }),
  option("seguimiento.serie", "seguimiento", "¿Cómo se comprueba lo que llega?", "Exigir la serie al recibir", follow.verifySerial, "varias", ["recogidas"], "Lectura de la serie en el almacén.", (c) => c.verifySerial, (c, v) => editOwn(c, { verifySerial: Boolean(v) }), { simulated: scan }),
];

/* ---------- Documentación ---------- */

const reviewing = "¿Se revisa antes de enviar?";
const autoQuestion = "¿Qué debe cumplir para salir sin revisión?";
const autoCheck = (id: keyof typeof common.autoSend, name: string, key: "complete" | "undamaged" | "proofs" | "noIncidents") =>
  option(`envio.${id}`, "destino", autoQuestion, name, common.autoSend[id], "varias", both, "Se comprueba al llegar cada registro. Si no se cumple, espera en Envíos.", (c) => c.shared.auto[key], (c, v) => editShared(c, { auto: { ...c.shared.auto, [key]: Boolean(v) } }));
const sending = [
  ...D.destinations.map((d) => option(`destino.${d.id}`, "destino", "¿Dónde quieres recibir la información?", d.label, common.destinations[d.id], "varias", both, "Apartado Envíos de la empresa.", (c) => c.shared.destinations.includes(d.id), (c, v) => editShared(c, { destinations: toggled(c.shared.destinations, d.id, v, D.destinations) }), { simulated: d.id === "panel" ? undefined : "El envío se simula: no sale nada de tu navegador." })),
  option("destino.destinatarios", "destino", "¿Quién la recibe?", "Destinatarios y departamentos", common.destinationOwn.recipients, "lista", both, "Destinatarios de cada envío por correo o WhatsApp.", (c) => c.shared.recipients.map((r) => r.department).join(", "), (c) => c, { requires: [{ id: "destino.correo", why: "Se usan en los envíos por correo o WhatsApp." }] }),
  option("destino.revisar", "destino", reviewing, "Revisar todo en el panel antes", common.destinationOwn.revisar, "una", both, "Los envíos esperan aprobación.", (c) => c.shared.review && !c.shared.auto.on, (c, v) => (v ? editShared(c, { review: true, auto: { ...c.shared.auto, on: false } }) : c)),
  option("destino.condiciones", "destino", reviewing, "Enviar solo lo que cumpla mis condiciones", common.destinationOwn.condiciones, "una", both, "Lo que cumple todo sale solo; el resto espera en Envíos con el motivo.", (c) => c.shared.review && c.shared.auto.on, (c, v) => (v ? editShared(c, { review: true, auto: { ...c.shared.auto, on: true } }) : c), { article: "configuracion.envio-automatico" }),
  option("destino.directo", "destino", reviewing, "Enviar todo directamente", common.destinationOwn.directo, "una", both, "Los envíos salen al sincronizar.", (c) => !c.shared.review, (c, v) => (v ? editShared(c, { review: false }) : c)),
  autoCheck("completo", "Todo completo", "complete"),
  autoCheck("danos", "Sin daños", "undamaged"),
  autoCheck("pruebas", "Con todas las pruebas", "proofs"),
  autoCheck("incidencias", "Sin incidencias abiertas", "noIncidents"),
  option("envio.importe", "destino", autoQuestion, "Importe máximo (€)", common.autoSend.importe, "numero", ["entregas"], "Las facturas por encima de ese importe esperan revisión.", (c) => c.shared.auto.max, (c, v) => editShared(c, { auto: { ...c.shared.auto, max: Math.max(0, Math.round(Number(v) || 0)) } })),
  ...D.fileKeys.map((k) => option(`carpeta.${k.id}`, "destino", "¿Cómo se ordenan las carpetas?", `Por ${k.label.toLowerCase()}`, common.fileKeys[k.id], "varias", both, "Ruta de cada archivo. Las carpetas siguen el orden en que las marcas.", (c) => c.shared.fileBy.includes(k.id), (c, v) => editShared(c, { fileBy: toggled(c.shared.fileBy, k.id, v) }))),
];

/** Lo que usan pocas empresas. Se pliega dentro de su pregunta, sin esconder si está activado. */
const advanced = new Set(["entrada.api", "entrada.qr", "entrada.barras", "prueba.varias_fotos", "prueba.pin", "prueba.escaneo_productos", "prueba.escaneo_documentos", "prueba.reconocimiento", "prueba.campos", "destino.servidor", "destino.api", "destino.webhooks", "destino.dropbox", "carpeta.trabajador", "carpeta.vehiculo", "carpeta.factura", "carpeta.operacion"]);
export const options: Option[] = [...functions, ...entry, ...assignment, ...checking, ...evidence, ...consulting, ...conditions, ...receiptsList, ...tracking, ...sending].map((o) => (advanced.has(o.id) ? { ...o, advanced: true } : o));
export { groups };

const pieces = (kind: RulePiece["kind"], module: Module, list: readonly { id: string; label: string }[], texts: Record<string, RulePiece["text"]>): RulePiece[] => list.map((x) => ({ id: x.id, kind, module, name: x.label, text: texts[x.id] }));
export const rulePieces: RulePiece[] = [
  ...pieces("suceso", "entregas", D.triggers, deliveryText.triggers), ...pieces("condicion", "entregas", D.conditions, deliveryText.conditions), ...pieces("accion", "entregas", D.actions, deliveryText.actions),
  ...pieces("suceso", "recogidas", P.triggers, pickupText.triggers), ...pieces("condicion", "recogidas", P.conditions, pickupText.conditions), ...pieces("accion", "recogidas", P.actions, pickupText.actions),
];

/* ---------- Consultas ---------- */

const byId = new Map(options.map((o) => [o.id, o]));
export function optionById(id: string): Option {
  const found = byId.get(id);
  if (!found) throw new Error(`Falta la opción «${id}» en el catálogo`);
  return found;
}
export const groupOf = (id: GroupId) => groups.find((g) => g.id === id)!;
export const activeModules = (config: Config) => both.filter((m) => config.modules[m]);
export const applies = (modules: Module[], active: Module[]) => modules.some((m) => active.includes(m));
/** Apartados que tienen sentido con las funcionalidades activas. */
export const groupsFor = (active: Module[]) => groups.filter((g) => applies(g.modules, active));
export const optionsIn = (group: GroupId, active: Module[] = both) => options.filter((o) => o.group === group && applies(o.modules, active));
/** ¿Está en uso? Un nivel cuenta si se pide en algún caso. */
export function isOn(o: Option, config: Config) {
  const values: Value[] = o.scopes ? o.scopes.map((s) => o.read(config, s.id)) : [o.read(config)];
  return values.some((v) => (o.kind === "nivel" ? v !== "no" : Boolean(v)));
}
export function valueText(o: Option, value: Value): string {
  if (o.kind === "nivel") return o.levels!.find((l) => l.id === value)?.label ?? "No";
  if (o.kind === "numero") return value ? String(value) : "Desactivado";
  if (o.kind === "lista") return String(value) || "Ninguno";
  return value ? "Activada" : "Desactivada";
}

export const presets = P.templates;
/** Valor de una opción en cada plantilla. */
export const defaults = (o: Option) => Object.fromEntries(P.templates.map((t) => [t.id, valueText(o, o.read(t.config))])) as Record<P.TemplateId, string>;
