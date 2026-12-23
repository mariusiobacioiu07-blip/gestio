/** Preguntas y reglas de recomendación de cada módulo. */
import { defaultConfig as deliveryDefault, type DeliveryConfig, type RequirementId, type RequirementMode } from "../deliveries/config";
import { dimsOf, setAssign } from "../deliveries/assign";
import { applyProfile, defaultConfig as pickupDefault, profiles, type PickupConfig, type ProfileId } from "../pickups/config";
import { has, type Question, type Rule } from "./recommend";

const yesNo = [{ id: "si", label: "Sí" }, { id: "no", label: "No" }];
const sector: Question = {
  id: "sector", text: "¿Qué transportáis sobre todo?",
  options: [
    { id: "reparto", label: "Mercancía general o variada" }, { id: "paqueteria", label: "Paquetería" }, { id: "electro", label: "Electrodomésticos y electrónica" }, { id: "muebles", label: "Muebles y artículos del hogar" },
    { id: "alimentacion", label: "Alimentación y bebidas" }, { id: "pales", label: "Palés y mercancía industrial" }, { id: "reparacion", label: "Maquinaria" }, { id: "lavanderia", label: "Textil en sacos" },
  ],
};
const size: Question = { id: "tamano", text: "¿Cuántas personas salen a la calle?", options: [{ id: "1", label: "1 o 2" }, { id: "2", label: "De 3 a 10" }, { id: "3", label: "Más de 10" }] };
const crew: Question = { id: "equipo", text: "¿Cómo se organiza la jornada?", options: [{ id: "solo", label: "Trabajo solo, o cada persona por su cuenta" }, { id: "pareja", label: "Conductor y ayudante" }, { id: "ruta", label: "Por rutas" }, { id: "vehiculo", label: "Por vehículos" }] };
const papers: Question = { id: "papeles", text: "¿Alguien de la oficina revisa los documentos antes de enviarlos?", options: yesNo };
const value: Question = { id: "valor", text: "¿Necesitas identificar cada unidad por su número de serie?", options: yesNo };

export const deliveryQuestions: Question[] = [
  sector, size, crew, value, papers,
  { id: "prueba", text: "¿Qué prueba necesitas del cliente?", options: [{ id: "firma", label: "Firma" }, { id: "foto", label: "Foto del albarán" }, { id: "ambas", label: "Las dos" }, { id: "ninguna", label: "Ninguna" }] },
];
export const pickupQuestions: Question[] = [
  sector, size, crew, value, papers,
  { id: "embalaje", text: "¿Hay productos que solo aceptas con su embalaje original?", options: yesNo },
  { id: "imprevistas", text: "En la tienda aparece algo más para llevarse. ¿Qué debe hacer el trabajador?", options: [{ id: "nunca", label: "No llevárselo" }, { id: "pedir", label: "Pedir permiso" }, { id: "libre", label: "Decidir él mismo" }] },
  { id: "almacen", text: "¿Hay más de una persona en el almacén para comprobar lo que llega?", options: yesNo },
];

/* ---------- Reglas comunes ---------- */

const assignment = <C,>(read: (c: C) => DeliveryConfig, write: (c: C, d: DeliveryConfig) => C): Rule<C> => ({
  id: "reparto", title: "Reparto del trabajo",
  options: [{ id: "trabajador", label: "Por trabajador" }, { id: "pareja", label: "Por conductor y ayudante" }, { id: "ruta", label: "Por ruta" }, { id: "vehiculo", label: "Por vehículo" }, { id: "equipo", label: "Por equipo" }, { id: "zona", label: "Por zona" }],
  recommend: (a) =>
    has(a, "equipo", "pareja") ? { value: "pareja", reason: "Conductor y ayudante comparten jornada y cada uno puede registrar desde su móvil." }
    : has(a, "equipo", "ruta") ? { value: "ruta", reason: "Ya trabajas por rutas: así el trabajo sigue en la ruta aunque cambie quien la hace." }
    : has(a, "equipo", "vehiculo") ? { value: "vehiculo", reason: "El trabajo va con el vehículo y se ve su carga pendiente." }
    : { value: "trabajador", reason: "Cada persona ve solo su lista." },
  read: (c) => read(c).assignBy,
  write: (c, v) => write(c, { ...setAssign(read(c), [...dimsOf[v as DeliveryConfig["assignBy"]], ...read(c).assign.filter((d) => ["fecha", "turno", "almacen", "delegacion"].includes(d))]), modified: true }),
});
const autoZone = <C,>(read: (c: C) => DeliveryConfig, write: (c: C, d: DeliveryConfig) => C): Rule<C> => ({
  id: "zonas", title: "Asignación automática por zona", options: yesNo,
  recommend: (a) => (has(a, "tamano", "3") ? { value: "si", reason: "Con más de diez personas, repartir a mano lleva tiempo. Se puede reasignar después." } : { value: "no", reason: "Con un equipo pequeño es más claro asignar a mano." }),
  read: (c) => (read(c).autoAssign ? "si" : "no"),
  write: (c, v) => write(c, { ...read(c), autoAssign: v === "si", modified: true }),
});
const reviewRule = <C,>(read: (c: C) => DeliveryConfig, write: (c: C, d: DeliveryConfig) => C): Rule<C> => ({
  id: "revision", title: "Revisar antes de enviar", options: yesNo,
  recommend: (a) => (has(a, "papeles", "si") ? { value: "si", reason: "Has dicho que alguien revisa los documentos: esperarán su aprobación." } : { value: "no", reason: "Nadie los revisa ahora, así que retenerlos solo retrasaría el envío." }),
  read: (c) => (read(c).review ? "si" : "no"),
  write: (c, v) => write(c, { ...read(c), review: v === "si", modified: true }),
});

/* ---------- Entregas ---------- */

const requirement = (config: DeliveryConfig, id: RequirementId, mode: RequirementMode): DeliveryConfig => ({
  ...config, modified: true,
  requirements: { ...config.requirements, completa: { ...config.requirements.completa, [id]: mode }, parcial: { ...config.requirements.parcial, [id]: mode } },
});
const modes = [{ id: "obligatorio", label: "Obligatoria" }, { id: "opcional", label: "Opcional" }, { id: "no", label: "No se pide" }];
const proof = (id: RequirementId, title: string, wanted: string, name: string): Rule<DeliveryConfig> => ({
  id, title, options: modes,
  recommend: (a) =>
    has(a, "prueba", wanted) || has(a, "prueba", "ambas") ? { value: "obligatorio", reason: `Has pedido ${name} como prueba.` }
    : has(a, "prueba", "ninguna") ? { value: "no", reason: "No necesitas esa prueba: menos pasos en la calle." }
    : { value: "opcional", reason: `No la has pedido, pero queda disponible por si el cliente la solicita.` },
  read: (c) => c.requirements.completa[id],
  write: (c, v) => requirement(c, id, v as RequirementMode),
});
const plain = (c: DeliveryConfig) => c;
const replace = (_: DeliveryConfig, d: DeliveryConfig) => d;
export const deliveryRules: Rule<DeliveryConfig>[] = [
  assignment(plain, replace), autoZone(plain, replace),
  {
    id: "detalle", title: "Qué confirma el trabajador",
    options: [{ id: "general", label: "La entrega completa" }, { id: "factura", label: "Cada factura" }, { id: "pedido", label: "Cada pedido" }, { id: "albaran", label: "Cada albarán" }, { id: "establecimiento", label: "El establecimiento, revisando sus facturas" }],
    recommend: (a) =>
      has(a, "valor", "si") ? { value: "factura", reason: "Si identificas cada unidad, conviene saber qué factura exacta tiene un problema." }
      : has(a, "sector", "paqueteria") ? { value: "general", reason: "En paquetería prima la rapidez: una sola confirmación por parada." }
      : { value: "establecimiento", reason: "Se confirma una vez por tienda, pero viendo todas sus facturas." },
    read: (c) => c.confirmLevel,
    write: (c, v) => ({ ...c, confirmLevel: v as DeliveryConfig["confirmLevel"], modified: true }),
  },
  {
    id: "serie", title: "Comprobar el número de serie", options: yesNo,
    recommend: (a) => (has(a, "valor", "si") ? { value: "si", reason: "El número de serie demuestra qué unidad concreta se entregó." } : { value: "no", reason: "No lo necesitas: solo añadiría pasos." }),
    read: (c) => (c.control.includes("serie") ? "si" : "no"),
    write: (c, v) => ({ ...c, modified: true, control: v === "si" ? [...c.control, "serie"] : c.control.filter((x) => x !== "serie") }),
  },
  {
    id: "visual", title: "Comprobación visual", options: yesNo,
    recommend: (a) => (has(a, "sector", "electro") ? { value: "si", reason: "En electrodomésticos suele bastar con mirar que el producto es el correcto, sin leer números." } : { value: "no", reason: "Con lo que has contado no hace falta. Puedes activarla cuando quieras." }),
    read: (c) => (c.control.includes("visual") ? "si" : "no"),
    write: (c, v) => ({ ...c, modified: true, control: v === "si" ? [...c.control, "visual"] : c.control.filter((x) => x !== "visual") }),
  },
  {
    id: "foto_mercancia", title: "Foto de la mercancía", options: modes,
    recommend: (a) => (has(a, "sector", "electro") ? { value: "obligatorio", reason: "Demuestra cómo se entregó el aparato." } : { value: "opcional", reason: "Queda disponible por si hay que demostrar el estado." }),
    read: (c) => c.requirements.completa.foto_mercancia,
    // En una entrega parcial, si ya era obligatoria lo sigue siendo.
    write: (c, v) => {
      const kept = c.requirements.parcial.foto_mercancia;
      const next = requirement(c, "foto_mercancia", v as RequirementMode);
      return v === "opcional" && kept === "obligatorio" ? { ...next, requirements: { ...next.requirements, parcial: { ...next.requirements.parcial, foto_mercancia: kept } } } : next;
    },
  },
  proof("firma", "Firma del receptor", "firma", "la firma"), proof("foto_albaran", "Foto del albarán", "foto", "la foto del albarán"), reviewRule(plain, replace),
];

/* ---------- Recogidas ---------- */

const profileOf: Record<string, ProfileId> = { reparto: "reparto", electro: "electro", paqueteria: "paqueteria", muebles: "muebles", alimentacion: "pales", pales: "pales", reparacion: "reparacion", lavanderia: "lavanderia" };
const profileReason: Record<ProfileId, string> = {
  reparto: "Una orden por producto y foto antes de cargar.", electro: "Se mira el modelo y el estado, y se hace una foto. Sin exigir la serie.", paqueteria: "Lo que identifica una devolución es su código.", muebles: "Hace falta que la tienda los tenga preparados para retirar.",
  reparacion: "Importan los accesorios y el estado en que se recoge.", pales: "Se cuentan por cantidad, sin series.", lavanderia: "Se cuentan sacos y el peso se confirma en destino.",
};
const shared = (c: PickupConfig) => c.shared;
const setShared = (c: PickupConfig, d: DeliveryConfig): PickupConfig => ({ ...c, shared: d, modified: true });
export const pickupRules: Rule<PickupConfig>[] = [
  {
    id: "perfil", title: "Condiciones según la mercancía", options: profiles.map((p) => ({ id: p.id, label: p.label })),
    recommend: (a) => { const id = profileOf[a.sector?.[0]] ?? "reparto"; return { value: id, reason: profileReason[id] }; },
    read: (c) => c.profile,
    write: (c, v) => applyProfile(c, v as ProfileId),
  },
  {
    id: "serie", title: "Número de serie en la tienda", options: [{ id: "obligatorio", label: "Obligatorio" }, { id: "opcional", label: "Opcional" }, { id: "informativo", label: "Solo informar" }, { id: "no", label: "No se pide" }],
    recommend: (a) => (has(a, "valor", "si") ? { value: "obligatorio", reason: "Necesitas identificar cada unidad al recogerla." } : { value: "no", reason: "No lo necesitas: el trabajador no tendrá que leer números." }),
    read: (c) => c.checks.serie ?? "no",
    write: (c, v) => ({ ...c, modified: true, checks: { ...c.checks, serie: v as "obligatorio" } }),
  },
  assignment(shared, setShared), autoZone(shared, setShared),
  {
    id: "embalaje", title: "Embalaje original", options: [{ id: "obligatorio", label: "Obligatorio siempre" }, { id: "informativo", label: "Solo informar" }, { id: "no", label: "Solo si lo pide la orden" }],
    recommend: (a) =>
      has(a, "embalaje", "si") ? { value: "informativo", reason: "El trabajador lo tendrá a la vista. Hazlo obligatorio solo en esas órdenes o productos, para no bloquear el resto." }
      : { value: "no", reason: "No lo exiges: así nada se queda en la tienda por falta de caja." },
    read: (c) => c.checks.embalaje ?? "no",
    write: (c, v) => ({ ...c, modified: true, checks: { ...c.checks, embalaje: v as "obligatorio" } }),
  },
  {
    id: "imprevistas", title: "Recogidas imprevistas", options: [{ id: "prohibido", label: "Prohibidas" }, { id: "autorizacion", label: "Con autorización" }, { id: "permitido", label: "Permitidas" }],
    recommend: (a) =>
      has(a, "imprevistas", "nunca") ? { value: "prohibido", reason: "El móvil no ofrecerá esa opción." }
      : has(a, "imprevistas", "libre") ? { value: "permitido", reason: "El trabajador crea la orden al momento. Queda registrado quién y por qué." }
      : { value: "autorizacion", reason: "Alguien lo aprueba antes de cargar, y sin respuesta no hay permiso." },
    read: (c) => c.unplanned,
    write: (c, v) => ({ ...c, modified: true, unplanned: v as PickupConfig["unplanned"] }),
  },
  {
    id: "reprogramar", title: "Tras un intento fallido", options: [{ id: "oficina", label: "Decide la oficina" }, { id: "automatica", label: "Próxima visita automática" }],
    recommend: (a) => (has(a, "tamano", "3") ? { value: "automatica", reason: "Con mucho volumen evita decidir caso a caso. Los avisos siguen señalando lo que se repite." } : { value: "oficina", reason: "Con pocas órdenes conviene llamar a la tienda antes de volver." }),
    read: (c) => c.reprogram,
    write: (c, v) => ({ ...c, modified: true, reprogram: v as PickupConfig["reprogram"] }),
  },
  {
    id: "control", title: "Comprobación en el almacén", options: [{ id: "simple", label: "Una persona" }, { id: "doble", label: "Dos personas distintas" }],
    recommend: (a) => (has(a, "almacen", "si") && has(a, "valor", "si") ? { value: "doble", reason: "Si identificas cada unidad y hay más de una persona, una segunda comprobación detecta errores." } : { value: "simple", reason: has(a, "almacen", "no") ? "Con una sola persona, el doble control dejaría órdenes sin poder cerrar." : "Una comprobación suele bastar." }),
    read: (c) => c.control,
    write: (c, v) => ({ ...c, modified: true, control: v as PickupConfig["control"] }),
  },
  reviewRule(shared, setShared),
];

export const recommendations = {
  entregas: { questions: deliveryQuestions, rules: deliveryRules, base: deliveryDefault },
  recogidas: { questions: pickupQuestions, rules: pickupRules, base: pickupDefault },
};
