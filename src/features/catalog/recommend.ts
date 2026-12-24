/**
 * Propuesta para una empresa a partir de lo que cuenta. Son reglas fijas, sin inteligencia artificial:
 * todo lo que se propone activado lleva su motivo y nada se aplica hasta que la empresa lo acepta.
 */
import type { PickupConfig } from "../pickups/config";
import { templates } from "../pickups/config";
import { has, type Answers, type Question } from "../help/recommend";
import { groupsFor, isOn, options, optionsIn } from "./catalog";
import type { Module, Option, Value } from "./types";

type Choice = Question["options"][number] & { when?: (a: Answers) => boolean };
export type AccessQuestion = Omit<Question, "options"> & {
  options: Choice[]; /** Para qué se pregunta. */ why: string; when?: (a: Answers) => boolean; optional?: boolean;
  /** La misma pregunta, dicha según la actividad. */
  adapt?: (a: Answers) => string | undefined;
  /** Respuestas que no pueden ir con otras. «todas»: solo puede ir sola. */
  excludes?: Record<string, string[] | "todas">;
};
const o = (id: string, label: string, hint?: string): Choice => ({ id, label, ...(hint ? { hint } : {}) });
const yes = [o("si", "Sí"), o("no", "No")];
const picks = (a: Answers, q: string, ...ids: string[]) => ids.some((id) => has(a, q, id));
const wantsPickups = (a: Answers) => has(a, "gestionar", "recogidas");
/** Ha mirado lo que hay y no le sirve: no se le pregunta por algo que no va a usar. */
export const uncovered = (a: Answers) => has(a, "gestionar", "ninguna");
/** Una sola persona y nadie más. Con subcontratas ya hay a quien coordinar. */
export const alone = (a: Answers) => has(a, "tipo", "autonomo") && !has(a, "flota", "subcontratados");
const several = (a: Answers) => !alone(a) && !has(a, "trabajadores", "1");
/** Sin vehículos que gestionar: todo lo mueven otros. */
const noFleet = (a: Answers) => has(a, "flota", "ninguno") || (has(a, "flota", "subcontratados") && !picks(a, "flota", "propios", "alquilados"));
const own = (a: Answers) => has(a, "actividad", "propia") && !has(a, "actividad", "terceros");
const onto = (when: (a: Answers) => boolean = () => true) => (a: Answers) => !uncovered(a) && when(a);

export const accessQuestions: AccessQuestion[] = [
  { id: "actividad", text: "¿Qué actividad realiza tu empresa?", why: "Cada actividad necesita demostrar cosas distintas.", multiple: true, options: [
    o("terceros", "Transporte de mercancías para terceros", "Otras empresas te contratan para llevar su mercancía."), o("propia", "Distribución de mercancía propia", "Repartes lo que vendes o fabricas."), o("mensajeria", "Mensajería y paquetería"), o("ultima", "Reparto de última milla", "Entregas en domicilios o a clientes finales."), o("inversa", "Recogidas y logística inversa", "Devoluciones, envases o averías que vuelven."),
    o("mudanzas", "Mudanzas"), o("operador", "Operador logístico", "Almacenas y mueves mercancía de varios clientes."), o("especializado", "Transporte especializado", "Góndolas, cisternas, piezas de grandes dimensiones…"), o("otra", "Otra actividad de transporte")] },
  { id: "mercancias", text: "¿Qué mercancías transportáis?", why: "De ellas depende qué conviene comprobar.", multiple: true, options: [
    o("electro", "Electrodomésticos y electrónica"), o("muebles", "Muebles y artículos del hogar"), o("alimentacion", "Alimentación y bebidas"), o("frio", "Mercancía refrigerada o congelada"), o("paqueteria", "Paquetería"), o("pales", "Palés y mercancía industrial"), o("construccion", "Materiales de construcción"), o("maquinaria", "Maquinaria"), o("textil", "Textiles"), o("vehiculos", "Vehículos"), o("general", "Mercancía general"), o("otros", "Otros")] },
  { id: "requisitos", text: "¿Algo de lo que lleváis necesita un trato especial?", why: "Puede darse con cualquier mercancía, así que se pregunta aparte.", multiple: true, excludes: { ninguno: "todas" }, options: [o("fragil", "Es frágil"), o("valor", "Tiene mucho valor"), o("cita", "Se entrega con cita o a una hora concreta"), o("peligrosa", "Es mercancía peligrosa (ADR)"), o("ninguno", "Nada de esto")] },
  { id: "retornos", text: "¿Os lleváis envases o palés vacíos?", why: "Se recogen contando cuántos vuelven, sin revisarlos uno a uno.", multiple: true, when: (a) => picks(a, "mercancias", "alimentacion", "pales"), excludes: { no: "todas" }, options: [o("envases", "Envases retornables", "Barriles, cajas, botellas…"), o("pales", "Palés"), o("no", "No vuelve nada")] },
  { id: "tipo", text: "¿Cómo está organizada vuestra empresa?", why: "Si trabajas solo, te ahorramos todo lo que sirve para coordinar a un equipo.", options: [o("autonomo", "Autónomo que trabaja solo"), o("autonomo_equipo", "Autónomo con trabajadores"), o("empresa", "Empresa con empleados")] },
  { id: "flota", text: "¿Con qué vehículos trabajáis?", why: "Una empresa de cualquier tamaño puede combinar varios.", multiple: true, excludes: { ninguno: ["propios", "alquilados"] }, options: [o("propios", "Vehículos propios"), o("alquilados", "Vehículos alquilados"), o("subcontratados", "Transportistas subcontratados", "Otros autónomos o empresas trabajan para vosotros."), o("ninguno", "Sin vehículos gestionados directamente")] },
  { id: "externos", text: "¿Cuándo trabajan para vosotros los transportistas externos?", why: "Así se sabe qué jornadas hace tu equipo y cuáles hacen otros.", when: (a) => has(a, "flota", "subcontratados"), options: [o("siempre", "De forma habitual"), o("puntual", "Solo algunos días", "Campañas, bajas o picos de trabajo.")] },
  { id: "trabajadores", text: "¿Cuántas personas trabajan en la calle?", why: "Cuenta conductores y ayudantes. Con más personas conviene organizar las jornadas de otra forma.", when: (a) => !alone(a), options: [o("1", "Una"), o("2", "De 2 a 5"), o("3", "De 6 a 20"), o("21", "De 21 a 100"), o("100", "Más de 100")] },
  { id: "vehiculos", text: "¿Cuántos vehículos gestionáis?", why: "Con varios vehículos interesa saber qué lleva cada uno.", when: (a) => !alone(a) && !noFleet(a), options: [o("1", "Uno"), o("2", "De 2 a 5"), o("6", "De 6 a 20"), o("21", "De 21 a 100"), o("100", "Más de 100")] },
  { id: "gestionar", text: "¿Qué necesitas gestionar?", why: "Solo se activará lo que marques.", multiple: true, excludes: { ninguna: "todas" }, options: [
    o("entregas", "Entregas de mercancía", "Prepara el reparto, confirma cada entrega desde el móvil y guarda fotos, firma y documentos."), o("recogidas", "Recogidas y devoluciones", "Sigue lo que hay que traer de vuelta, con sus intentos, hasta que llega al almacén."), o("ninguna", "Ninguna de las dos cubre lo que necesito", "Podrás explorar la demostración igualmente.")] },
  { id: "dotacion", text: "¿Cuántas personas van en cada vehículo?", why: "Si van dos, las dos pueden registrar desde su móvil.", when: onto((a) => several(a) && !noFleet(a)), options: [o("1", "Una"), o("2", "Dos: conductor y ayudante"), o("v", "Depende del día")] },
  { id: "equipos", text: "¿Trabajáis en equipos fijos?", why: "Un equipo fijo se asigna entero de una vez.", when: onto((a) => picks(a, "trabajadores", "3", "21", "100")), options: yes },
  { id: "sitios", text: "¿Desde dónde salís a trabajar?", why: "Con varios puntos de salida hay que saber cuál corresponde a cada jornada.", when: onto((a) => !alone(a)), options: [o("uno", "Un solo sitio"), o("almacenes", "Varios almacenes"), o("delegaciones", "Varias delegaciones"), o("ambos", "Varios almacenes y delegaciones")] },
  { id: "fijos", text: "¿Repartís casi siempre a los mismos clientes?", why: "Con clientes fijos, una ruta estable ahorra organizar cada día desde cero.", when: onto((a) => !alone(a) && has(a, "actividad", "propia")), options: yes },
  { id: "organiza", text: "¿Cómo organizáis el trabajo de cada día?", why: "Gestio seguirá vuestra forma de organizaros. Puedes marcar varias.", multiple: true, when: onto((a) => !alone(a)), options: [o("rutas", "Por rutas"), o("zonas", "Por zonas"), o("vehiculo", "Por vehículo y conductor"), o("turnos", "Por turnos"), o("vispera", "Se prepara el día anterior"), o("nada", "Cada uno se organiza")] },
  { id: "ahora", text: "¿Con qué trabajáis ahora?", why: "Sirve para elegir la forma más sencilla de empezar.", multiple: true, when: onto(), options: [o("papel", "Papel"), o("whatsapp", "WhatsApp"), o("excel", "Excel"), o("programa", "Un programa de gestión")] },
  { id: "documentos", text: "¿Cómo os llegan los encargos?", why: "Decide por dónde entrará el trabajo en Gestio.", multiple: true, when: onto(), adapt: (a) => (own(a) ? "¿De dónde salen los pedidos que repartís?" : undefined), options: [o("telefono", "Por teléfono o en persona"), o("pdf", "En PDF"), o("excel", "En una hoja de cálculo"), o("correo", "Por correo"), o("fotos", "En papel o en fotos"), o("programa", "Desde nuestro programa")] },
  { id: "fotosolo", text: "¿Te basta con recibir las fotos de los documentos ordenadas?", why: "Es la forma más simple: sin rutas ni encargos previos.", when: onto((a) => picks(a, "ahora", "papel", "whatsapp") && has(a, "gestionar", "entregas")), options: [o("si", "Sí, solo quiero eso"), o("no", "No, también quiero organizar el trabajo")] },
  { id: "controlar", text: "¿Qué necesitas poder demostrar o controlar?", why: "Cada respuesta añade una comprobación al trabajador. Marca solo lo imprescindible.", multiple: true, when: onto(), options: [o("cantidades", "Cuántas unidades se entregan"), o("series", "Qué unidad exacta, leyendo su número de serie"), o("estado", "Si hay daños"), o("firma", "Quién lo recibió, con firma"), o("fotos", "Fotos de la mercancía"), o("sello", "El documento firmado o sellado"), o("lugar", "Que se acudió al sitio")] },
  { id: "numeros", text: "¿Quieres evitar que el equipo escriba números?", why: "Se usarán imágenes, botones y escaneos.", when: onto(), adapt: (a) => (alone(a) ? "¿Quieres evitar escribir números en el móvil?" : undefined), options: yes },
  { id: "embalaje", text: "¿Hay productos que solo aceptas con su embalaje original?", why: "El trabajador lo verá antes de cargar.", when: onto(wantsPickups), options: yes },
  { id: "imprevistas", text: "En la tienda aparece algo más para llevarse. ¿Qué debe hacer el trabajador?", why: "Así nadie tiene que improvisar.", when: onto((a) => wantsPickups(a) && !alone(a)), options: [o("nunca", "No llevárselo"), o("pedir", "Pedir permiso"), o("libre", "Decidir por sí mismo")] },
  { id: "almacen", text: "¿Hay dos personas o más para comprobar lo que llega?", why: "La doble comprobación necesita a dos personas.", when: onto((a) => wantsPickups(a) && !alone(a)), options: yes },
  { id: "seriealmacen", text: "¿Debe el almacén leer el número de serie de lo que llega?", why: "Es aparte de lo que haga el repartidor: decir que sí no le pide nada a él.", when: onto((a) => wantsPickups(a) && !alone(a)), options: yes },
  { id: "automatizar", text: "¿Qué te gustaría que Gestio hiciera solo?", why: "Puedes no marcar nada y añadirlo más adelante.", multiple: true, optional: true, when: onto(), options: [o("archivar", "Ordenar los documentos"), { ...o("avisar", "Avisar cuando haya un problema"), when: (a) => !alone(a) }, o("cliente", "Enviar el justificante al cliente"), { ...o("repartir", "Asignar lo nuevo según la zona del cliente"), when: (a) => !alone(a) }] },
  { id: "recibir", text: "¿Dónde quieres recibir la información?", why: "El panel la conserva siempre. Aquí añades otros sitios.", multiple: true, when: onto(), options: [o("panel", "Me basta con el panel"), o("correo", "Por correo"), o("whatsapp", "Por WhatsApp"), o("drive", "En Google Drive"), o("microsoft", "En OneDrive"), o("programa", "En nuestro programa de gestión")] },
  { id: "revision", text: "¿Alguien revisa los documentos antes de enviarlos?", why: "Si es así, esperarán su aprobación.", when: onto((a) => !alone(a)), options: yes },
];
export const visibleQuestions = (a: Answers): AccessQuestion[] => accessQuestions.filter((q) => !q.when || q.when(a)).map((q) => ({ ...q, text: q.adapt?.(a) ?? q.text, options: q.options.filter((x) => !x.when || x.when(a)) }));
/** Marcar o desmarcar una respuesta. Las que se contradicen con ella se quitan. */
export function answer(q: AccessQuestion, chosen: string[], id: string, on: boolean): string[] {
  if (!q.multiple) return [id];
  if (!on) return chosen.filter((x) => x !== id);
  const clash = (a: string, b: string) => { const no = q.excludes?.[a]; return no === "todas" || Boolean(no?.includes(b)); };
  return [...chosen.filter((x) => x !== id && !clash(id, x) && !clash(x, id)), id];
}
/** Las respuestas a preguntas que ya no proceden no cuentan. */
export const relevant = (a: Answers): Answers => {
  let now = a;
  for (;;) {
    const shown = new Map(visibleQuestions(now).map((q) => [q.id, new Set(q.options.map((x) => x.id))]));
    const next = Object.fromEntries(Object.entries(now).flatMap(([id, list]) => { const kept = list.filter((x) => shown.get(id)?.has(x)); return shown.has(id) ? [[id, kept.length === list.length ? list : kept]] : []; }));
    if (Object.values(next).flat().length === Object.values(now).flat().length && Object.keys(next).length === Object.keys(now).length) return now;
    now = next;
  }
};

/** Descarta respuestas que no existen, por ejemplo guardadas por una versión anterior. */
export function knownAnswers(raw: unknown): Answers {
  const saved = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  // Antes había una sola pregunta sobre el sector. Se aprovecha lo que era claramente una mercancía.
  const goods = Array.isArray(saved.sector) && !saved.mercancias ? { mercancias: saved.sector.filter((x) => ["electro", "muebles", "alimentacion", "paqueteria"].includes(x as string)) } : {};
  const from: Record<string, unknown> = { ...saved, ...goods };
  return Object.fromEntries(accessQuestions.flatMap((q) => {
    const list = Array.isArray(from[q.id]) ? (from[q.id] as unknown[]) : [];
    const ids = q.options.map((x) => x.id).filter((id) => list.includes(id));
    const valid = q.multiple ? ids.reduce<string[]>((kept, id) => answer(q, kept, id, true), []) : ids.slice(0, 1);
    return valid.length ? [[q.id, valid]] : [];
  }));
}

/** `by`: preguntas contestadas en las que se apoya. Vacío si es una sugerencia general; `ask` es la que permitiría afinarla. */
export type Wish = { value: Value; why: string; by: string[]; ask?: string; scopes?: Record<string, Value> };
const profileFor: Record<string, [string, string]> = {
  electro: ["electro", "En un aparato suele bastar con mirar el modelo y su estado, y hacer una foto."],
  paqueteria: ["paqueteria", "En paquetería, lo que identifica una devolución es su código."], muebles: ["muebles", "Un mueble tiene que estar preparado antes de poder retirarlo."],
  alimentacion: ["pales", "Los envases y palés se recogen por cantidad."], pales: ["pales", "Los palés se recogen por cantidad."], maquinaria: ["reparacion", "En maquinaria importan los accesorios y el estado."],
};
/** Tipo de recogida que piden las mercancías. Con varias distintas, ninguno vale para todas. El frío no cambia cómo se recoge. */
const goodsProfile = (a: Answers) => {
  const goods = (a.mercancias ?? []).filter((x) => x !== "frio");
  const found = goods.map((x) => profileFor[x]);
  return found.length && found.every((p) => p && p[0] === found[0]?.[0]) ? found[0] : undefined;
};

/**
 * Lo que conviene activar y por qué. Un motivo que habla de la empresa («has dicho», «trabajas», «tienes»)
 * solo puede salir de una respuesta. Lo demás se presenta como sugerencia general.
 */
export function wishes(raw: Answers): Record<string, Wish> {
  const a = relevant(raw);
  const w: Record<string, Wish> = {};
  const is = (q: string, ...ids: string[]) => picks(a, q, ...ids);
  const said = (by: string | string[], why: string, value: Value = true): Wish => ({ value, why, by: [by].flat() });
  const general = (why: string, ask?: string, value: Value = true): Wish => ({ value, why, by: [], ask });
  const solo = alone(a);
  const deliveries = is("gestionar", "entregas") || !is("gestionar", "recogidas");
  if (uncovered(a)) for (const id of ["entregas", "recogidas"]) w[`funcion.${id}`] = general("Activa solo como ejemplo, para poder explorar la demostración.");
  else if (is("gestionar", "entregas")) w["funcion.entregas"] = said("gestionar", "Has dicho que necesitas gestionar entregas.");
  else if (deliveries) w["funcion.entregas"] = general("Es el punto de partida habitual.", "gestionar");
  if (wantsPickups(a)) w["funcion.recogidas"] = said("gestionar", "Has dicho que necesitas gestionar recogidas o devoluciones.");
  const quick = deliveries && is("fotosolo", "si");

  /* Entrada */
  if (quick) w["entrada.rapido"] = said("fotosolo", "Quieres recibir las fotos ordenadas, sin preparar encargos.");
  w["entrada.manual"] = is("documentos", "telefono") ? said("documentos", "Recibes encargos por teléfono o en persona.") : general("Siempre conviene poder añadir una operación a mano.", "documentos");
  if (is("documentos", "pdf")) w["entrada.pdf"] = said("documentos", "Recibes los encargos en PDF.");
  if (is("documentos", "excel")) w["entrada.excel"] = said("documentos", "Recibes los encargos en una hoja de cálculo.");
  else if (is("ahora", "excel")) w["entrada.excel"] = said("ahora", "Ya trabajas con hojas de cálculo: no hace falta cambiarlas.");
  if (is("documentos", "correo")) w["entrada.correo"] = said("documentos", "Los encargos te llegan por correo.");
  if (is("documentos", "fotos")) w["entrada.foto"] = said("documentos", "Recibes encargos en papel o en fotos.");
  else if (quick) w["entrada.foto"] = said("fotosolo", "Te basta con las fotos de los documentos.");
  else if (is("ahora", "papel")) w["entrada.foto"] = said("ahora", "Ya trabajas con papel: basta con fotografiarlo.");
  if (is("documentos", "programa")) w["entrada.csv"] = said("documentos", "Muchos programas exportan archivos CSV: sirve para empezar sin una conexión especial.");
  if (is("documentos", "pdf", "excel") && is("trabajadores", "3", "21", "100")) w["entrada.masiva"] = said(["documentos", "trabajadores"], "Con más de cinco personas y encargos en archivos, conviene subir varios a la vez.");
  if (deliveries && (quick || is("organiza", "nada"))) w["entrada.movil"] = said(quick ? "fotosolo" : "organiza", quick ? "El equipo registra cada documento desde la calle." : "Cada uno se organiza: podrá registrar lo que surja en la calle.");
  if (wantsPickups(a) && is("fijos", "si") && is("retornos", "envases", "pales")) w["entrada.periodicos"] = said(["fijos", "retornos"], "Con clientes fijos que devuelven envases, la recogida se repite: su orden puede crearse sola.");

  /* Asignación */
  const paired = is("dotacion", "2", "v");
  const drivers = paired || is("organiza", "vehiculo");
  if (drivers) w["asignacion.conductor"] = paired ? said("dotacion", is("dotacion", "v") ? "Algunos días van dos personas: conviene saber quién conduce." : "Van dos personas en el vehículo: conviene saber quién conduce.") : said("organiza", "Te organizas por vehículo y conductor.");
  if (paired) w["asignacion.ayudante"] = said("dotacion", is("dotacion", "v") ? "Algunos días van dos personas en el vehículo." : "Van dos personas en cada vehículo y comparten la jornada.");
  if (solo) w["asignacion.solo"] = said("tipo", "Trabajas solo: no hace falta repartir el trabajo entre nadie.");
  if (is("organiza", "rutas")) w["asignacion.ruta"] = said("organiza", "Ya trabajas por rutas.");
  else if (is("fijos", "si")) w["asignacion.ruta"] = said("fijos", "Repartes a los mismos clientes: una ruta estable sirve aunque cambie quien la hace.");
  if (is("organiza", "zonas")) w["asignacion.zona"] = said("organiza", "Te organizas por zonas.");
  else if (is("automatizar", "repartir")) w["asignacion.zona"] = said("automatizar", "Para asignar según la zona hace falta indicar cuáles cubre cada jornada.");
  if (is("organiza", "vehiculo")) w["asignacion.vehiculo"] = said("organiza", "Te organizas por vehículo.");
  else if (is("vehiculos", "2", "6", "21", "100")) w["asignacion.vehiculo"] = said("vehiculos", "Con varios vehículos conviene saber qué lleva cada uno.");
  if (is("equipos", "si")) w["asignacion.equipo"] = said("equipos", "Trabajas con equipos fijos.");
  if (!drivers && !w["asignacion.equipo"]) w["asignacion.trabajador"] = solo ? said("tipo", "Todo el trabajo es tuyo.") : is("trabajadores", "1") ? said("trabajadores", "Una sola persona lleva todo el trabajo.") : is("dotacion", "1") ? said("dotacion", "Va una persona en cada vehículo: cada una tendrá su lista.") : general("Es la forma más sencilla de empezar: cada persona ve su propia lista.", "organiza");
  if (is("flota", "subcontratados")) w["asignacion.transportista"] = said("flota", "Trabajan para ti transportistas externos: conviene saber qué jornadas hace cada uno.");
  if (is("organiza", "vispera")) w["asignacion.fecha"] = said("organiza", "Preparas el trabajo el día anterior.");
  else if (is("externos", "puntual")) w["asignacion.fecha"] = said("externos", "Los externos trabajan solo algunos días: así cambias una jornada para una fecha sin tocar el resto.");
  if (is("organiza", "turnos")) w["asignacion.turno"] = said("organiza", "Trabajas por turnos.");
  if (is("sitios", "almacenes", "ambos")) w["asignacion.almacen"] = said("sitios", "Tienes varios almacenes.");
  if (is("sitios", "delegaciones", "ambos")) w["asignacion.delegacion"] = said("sitios", "Tienes varias delegaciones.");
  if (is("automatizar", "repartir")) w["asignacion.automatica"] = said("automatizar", "Quieres que lo nuevo se asigne según la zona. Lo que ya tenga quien lo haga no se mueve.");
  if (is("organiza", "nada")) w["asignacion.libres"] = said("organiza", "Cada uno se organiza: podrán coger lo que nadie tenga asignado.");
  // Con cita, el orden lo marca la hora acordada: no se propone que cada uno lo cambie.
  if (solo) w["asignacion.orden"] = said("tipo", "Trabajas solo: el orden de las paradas lo decides tú.");
  else if (!w["asignacion.ruta"] && !is("requisitos", "cita")) w["asignacion.orden"] = a.organiza ? said("organiza", "No has marcado rutas: quien está en la calle conoce mejor el orden.") : general("Permite adaptarse al tráfico y a los horarios de cada tienda.", "organiza");

  /* Control y pruebas */
  const products = is("controlar", "cantidades", "series", "estado");
  const appliances = is("mercancias", "electro") && !quick;
  const onlyParcels = a.mercancias?.length === 1 && is("mercancias", "paqueteria");
  const parcels = (is("actividad", "mensajeria") || onlyParcels) && !products && !appliances;
  const fragile = is("requisitos", "fragil");
  const level = quick || parcels ? "general" : is("controlar", "series") ? "factura" : "establecimiento";
  w[`control.${level}`] = quick ? said("fotosolo", "Te basta con las fotos: una sola confirmación por entrega.")
    : parcels ? said(is("actividad", "mensajeria") ? "actividad" : "mercancias", "En paquetería suele bastar una confirmación por parada: es lo más rápido.")
    : level === "factura" ? said("controlar", "Si identificas cada unidad, conviene saber qué factura tiene un problema.")
    : general("Se confirma una vez por tienda, pero viendo todos sus documentos.", "controlar");
  if (level !== "general") {
    if (is("controlar", "cantidades")) w["control.cantidades"] = said("controlar", "Necesitas controlar cuántas unidades se entregan.");
    if (is("controlar", "series")) w["control.serie"] = said("controlar", "Has pedido demostrar qué unidad exacta se entregó.");
    if (is("controlar", "estado")) w["control.estado"] = said("controlar", "Quieres registrar los daños.");
    else if (fragile) w["control.estado"] = said("requisitos", "Con mercancía frágil conviene anotar los daños en el momento.");
    if (is("numeros", "si")) w["control.visual"] = said("numeros", "Tu equipo comprobará los productos mirándolos, sin escribir.");
    else if (appliances) w["control.visual"] = said("mercancias", "En electrodomésticos suele bastar con mirar que el producto es el correcto. No obliga a leer la serie.");
    if (products && !is("numeros", "si")) w["control.producto"] = said("controlar", "Para controlar los productos hay que revisarlos uno a uno.");
  }
  if (!is("controlar", "series", "estado") && !fragile) w["control.conjunta"] = general("Agiliza las entregas en las que todo está bien.", "controlar");
  w["control.resto"] = general("Si algo falla, solo hay que tocar lo que falla.");
  w["seguimiento.vuelve"] = general("Es lo habitual: lo no entregado se descarga al volver. Cada caso se puede cambiar.");
  w["control.firma"] = general("Quien recibe varios documentos firma una vez, y consta cuáles.");
  w["seguimiento.cierre"] = general("Con todo registrado, cerrar la visita a mano no aporta nada.");
  if (wantsPickups(a)) w["justificante.juntas"] = general("Si una tienda devuelve varias cosas, firma una sola vez.");
  w["seguimiento.todo"] = general("Descargar un vehículo completo es una pulsación. Las comprobaciones que exijas se mantienen.");
  for (const id of ["completo", "danos", "pruebas", "incidencias"]) w[`envio.${id}`] = general("Está preparada, pero no actúa: hoy no has activado el envío con condiciones.");
  const proof = (id: string, wish: Wish, undone: Value = "no"): void => { w[`prueba.${id}`] = { ...wish, scopes: { completa: wish.value, parcial: wish.value, fallida: undone } }; };
  proof("fecha_hora", general("Se registra sola y no añade trabajo.", undefined, "obligatorio"), "obligatorio");
  proof("observaciones", general("Permite explicar cualquier imprevisto.", undefined, "opcional"), "opcional");
  const asked = (why: string, value: Value = "obligatorio") => said("controlar", why, value);
  if (is("controlar", "firma")) { proof("firma", asked("Necesitas saber quién lo recibió.")); proof("receptor", asked("Has pedido la firma, y sola no dice el nombre.")); }
  else if (is("requisitos", "valor")) { proof("firma", said("requisitos", "Con mercancía de mucho valor conviene que alguien firme al recibirla.", "obligatorio")); proof("receptor", said("requisitos", "Así consta quién se hizo cargo de mercancía de valor.", "obligatorio")); }
  else if (is("actividad", "ultima")) proof("receptor", said("actividad", "En un domicilio puede recibirlo otra persona: se puede anotar quién.", "opcional"));
  if (quick) proof("foto_albaran", said("fotosolo", "Es la foto que quieres recibir.", "obligatorio"));
  else if (is("controlar", "sello")) proof("foto_albaran", asked("Quieres conservar el documento firmado o sellado."));
  else if (is("actividad", "terceros", "operador")) proof("foto_albaran", said("actividad", "Quien contrata un transporte suele pedir el albarán firmado como justificante.", "obligatorio"));
  if (is("controlar", "fotos")) proof("foto_mercancia", asked("Necesitas fotos de la mercancía."));
  else if (appliances) proof("foto_mercancia", said("mercancias", "En electrodomésticos una foto demuestra cómo se entregó el aparato.", "obligatorio"));
  else if (fragile) proof("foto_mercancia", said("requisitos", "Con mercancía frágil, una foto demuestra cómo llegó.", "obligatorio"));
  else if (is("requisitos", "valor")) proof("foto_mercancia", said("requisitos", "Con mercancía de valor, una foto evita discusiones sobre su estado.", "obligatorio"));
  else if (is("actividad", "mudanzas")) proof("foto_mercancia", said("actividad", "En una mudanza, una foto demuestra cómo se dejaron los muebles.", "obligatorio"));
  if (is("controlar", "lugar")) proof("ubicacion", asked("Quieres demostrar que se acudió. Tendrás que informar antes al equipo."), "obligatorio");
  if (quick || is("ahora", "papel")) proof("reconocimiento", said(quick ? "fotosolo" : "ahora", quick ? "Ordena las fotos leyendo el número del documento." : "Ordena los papeles leyendo su número.", "opcional"));

  /* Lo que ve quien reparte */
  const outside = is("flota", "subcontratados");
  w["consulta.originales"] = general("Resuelve dudas en la puerta del cliente sin llamar a la oficina.");
  w["consulta.productos"] = general("Hay que saber qué se descarga antes de confirmar nada.");
  w["consulta.referencias"] = general("Ayuda a encontrar cada producto en la carga.");
  w["consulta.modelos"] = is("mercancias", "electro") ? said("mercancias", "En electrodomésticos, el modelo distingue aparatos casi iguales.") : general("Se enseña solo cuando se conoce.");
  w["consulta.series"] = is("controlar", "series") ? said("controlar", "Has pedido saber qué unidad exacta se entrega: conviene verla antes.") : general("Se enseña solo si figura en el documento. No obliga a leerla.");
  w["consulta.fotos"] = is("numeros", "si") ? said("numeros", "Tu equipo trabajará con imágenes.") : general("Ayuda a reconocer el producto.");
  w["consulta.observaciones"] = is("requisitos", "fragil") ? said("requisitos", "Con mercancía frágil conviene leer las notas antes de descargar.") : general("Avisa de lo frágil o de lo que va aparte.");
  if (solo) { w["consulta.precios"] = said("tipo", "Trabajas solo: los importes son tuyos."); w["consulta.comerciales"] = said("tipo", "Trabajas solo: las condiciones las has acordado tú."); }
  else if (!outside) {
    w["consulta.precios"] = general("La factura que acompaña a la mercancía suele llevarlos. Quítalo si prefieres reservarlos.", "flota");
    w["consulta.comerciales"] = general("Suelen ir en la factura. Si lo quitas, se enseña una versión sin ellos.", "flota");
  }
  if (!outside) w["consulta.descarga"] = general("Sirve si la tienda pide una copia.", "flota");

  /* Recogidas */
  const known = goodsProfile(a);
  w[`condicion.${known?.[0] ?? "reparto"}`] = known ? said("mercancias", known[1]) : general("Sirve para mercancías distintas: una orden por producto y una foto antes de cargar.", a.mercancias ? undefined : "mercancias");
  const check = (id: string, by: string, why: string, mode: Value = "obligatorio") => { w[`condicion.${id}`] = said(by, why, mode); };
  if (is("embalaje", "si")) check("embalaje", "embalaje", "Solo aceptas productos en su embalaje original.");
  if (is("controlar", "estado")) check("estado", "controlar", "Quieres registrar los daños.");
  else if (is("actividad", "inversa")) check("estado", "actividad", "En una devolución, anotar el estado al recogerla evita discusiones después.", "opcional");
  else if (fragile) check("estado", "requisitos", "Con mercancía frágil conviene mirar el estado antes de cargarla.", "opcional");
  if (is("controlar", "series")) check("serie", "controlar", "Has pedido identificar cada unidad.");
  if (is("controlar", "fotos")) check("foto", "controlar", "Necesitas fotos de la mercancía.");
  if (is("embalaje", "si") && is("imprevistas", "pedir")) w["condicion.autorizar"] = said(["embalaje", "imprevistas"], "Exiges el embalaje y prefieres que se pida permiso ante lo inesperado.");
  else w["condicion.bloquear"] = general("Evita traer mercancía que luego se rechazaría.", "embalaje");
  const receipt = (id: string, wish: Wish, without: Value = wish.value): void => { w[`justificante.${id}`] = { ...wish, scopes: { retirada: wish.value, sin_retirada: without } }; };
  receipt("firma_repartidor", general("Deja claro quién se hizo cargo de la mercancía.", undefined, "obligatorio"), "no");
  if (is("controlar", "firma", "lugar")) { receipt("firma_comercio", asked("Has pedido poder demostrarlo: la tienda deja constancia de la visita.")); receipt("receptor", asked("Con la firma, así sabes quién atendió.")); }
  if (is("controlar", "sello")) receipt("foto_sello", asked("Quieres conservar el documento sellado."));
  receipt("observaciones", general("Permite recoger lo que diga la tienda.", undefined, "opcional"));
  w["copia.qr"] = general("La tienda se lleva su copia sin papel ni datos.");
  if (is("ahora", "papel")) w["copia.papel"] = said("ahora", "Ya trabajáis con papel y algunas tiendas pueden pedirlo.");
  if (is("imprevistas", "nunca")) w["imprevistas.prohibido"] = said("imprevistas", "Has dicho que no debe llevárselo.");
  else if (is("imprevistas", "libre")) w["imprevistas.permitido"] = said("imprevistas", "Has dicho que decida el trabajador.");
  else if (solo) w["imprevistas.permitido"] = said("tipo", "Trabajas solo: decides tú, sin pedir permiso a nadie.");
  else w["imprevistas.autorizacion"] = is("imprevistas", "pedir") ? said("imprevistas", "Has dicho que debe pedir permiso.") : general("Es lo más prudente mientras no lo decidas: alguien lo aprueba antes de cargar.", "imprevistas");
  if (is("trabajadores", "21", "100")) w["seguimiento.automatica"] = said("trabajadores", "Con más de 20 personas, decidir caso a caso lleva tiempo.");
  else w["seguimiento.oficina"] = general("Permite llamar a la tienda antes de volver.", solo ? undefined : "trabajadores");
  w["seguimiento.dias"] = general("Avisa si una orden lleva más de un mes abierta.", undefined, 30);
  w["seguimiento.intentos"] = general("Detecta las tiendas a las que se va para nada.", undefined, 5);
  w["seguimiento.transito"] = general("Avisa si algo se queda en un vehículo.", undefined, 2);
  if (is("almacen", "si") && is("controlar", "series", "cantidades")) w["seguimiento.doble"] = said(["almacen", "controlar"], "Tienes a dos personas en el almacén y has pedido un control exacto.");
  else w["seguimiento.simple"] = solo ? said("tipo", "Trabajas solo: una segunda comprobación no se podría cerrar.") : is("almacen", "no") ? said("almacen", "Con una sola persona, el doble control no se podría cerrar.") : general("Una comprobación al llegar suele bastar.", "almacen");
  // Lo que se lee en el almacén se pregunta aparte: no depende del sector ni de lo que haga el repartidor.
  if (is("seriealmacen", "si")) w["seguimiento.serie"] = said("seriealmacen", "Has dicho que el almacén debe leer la serie. Al repartidor no se le pide por esto.");

  /* Destino */
  w["destino.panel"] = general("Es donde se conserva todo.");
  const sites: [string, string, string][] = [["correo", "correo", "por correo"], ["whatsapp", "whatsapp", "por WhatsApp"], ["drive", "drive", "en Google Drive"], ["microsoft", "onedrive", "en OneDrive"], ["programa", "erp", "en tu programa de gestión"]];
  for (const [answer, id, text] of sites) if (is("recibir", answer)) w[`destino.${id}`] = said("recibir", `Quieres recibirla ${text}.`);
  if (is("automatizar", "cliente") && !w["destino.correo"]) w["destino.correo"] = said("automatizar", "Quieres enviar el justificante al cliente, y va por correo.");
  if (is("revision", "si")) w["destino.revisar"] = said("revision", "Alguien de tu empresa los revisa antes.");
  else w["destino.directo"] = solo ? said("tipo", "Trabajas solo: no hay otra persona que los revise.") : is("revision", "no") ? said("revision", "Has dicho que nadie los revisa: retenerlos solo retrasaría el envío.") : general("Los documentos salen sin esperas. Cámbialo si alguien debe aprobarlos antes.", "revision");
  w["carpeta.fecha"] = general("Es la forma más natural de buscar.");
  w["carpeta.cliente"] = is("actividad", "terceros", "operador") ? said("actividad", "Trabajas para varios clientes: así sus documentos no se mezclan.") : general("Ayuda a responder a una reclamación.");
  if (is("organiza", "vehiculo")) w["carpeta.vehiculo"] = said("organiza", "Te organizas por vehículo.");
  return w;
}
/** Preguntas que quedan por contestar. Las que se pueden dejar sin marcar no cuentan. */
export const pendingQuestions = (a: Answers) => visibleQuestions(relevant(a)).filter((q) => !q.optional && !a[q.id]?.length);

const neutral = templates.find((t) => t.id === "personalizada")!.config;
/** Valor apagado de cada tipo de opción. Las elecciones únicas las decide siempre una regla. */
const off = (x: Option): Value | undefined => (x.kind === "varias" ? false : x.kind === "nivel" ? "no" : x.kind === "numero" ? 0 : undefined);

/** Convierte las respuestas en una configuración completa. */
export function build(answers: Answers): PickupConfig {
  const wanted = wishes(answers);
  const clear = options.reduce((c, x) => {
    const value = off(x);
    return value === undefined ? c : x.scopes ? x.scopes.reduce((d, s) => x.write(d, value, s.id), c) : x.write(c, value);
  }, structuredClone(neutral));
  let config = clear;
  for (const x of options) {
    const wish = wanted[x.id];
    if (!wish) continue;
    config = x.scopes ? x.scopes.reduce((d, s) => x.write(d, wish.scopes?.[s.id] ?? wish.value, s.id), config) : x.write(config, wish.value);
  }
  // La serie solo se exige al trabajador si la empresa lo ha pedido, nunca por el tipo de actividad.
  const serial = options.find((x) => x.id === "condicion.serie")!;
  if (!wanted[serial.id]) config = serial.write(config, "no");
  const auto = (id: string) => has(answers, "automatizar", id);
  config.shared.rules = [
    ...(auto("archivar") ? [{ id: "a1", trigger: "completada", condition: "siempre", value: "", action: "archivar", active: true } as const] : []),
    ...(auto("avisar") ? [{ id: "a2", trigger: "danado", condition: "siempre", value: "", action: "responsable", active: true } as const, { id: "a3", trigger: "ausente", condition: "siempre", value: "", action: "trafico", active: true } as const] : []),
    ...(auto("cliente") ? [{ id: "a4", trigger: "confirmada", condition: "siempre", value: "", action: "justificante", active: true } as const] : []),
  ];
  config.rules = [
    ...(auto("archivar") ? [{ id: "b1", trigger: "recogida", condition: "siempre", value: "", action: "archivar", active: true } as const] : []),
    ...(auto("avisar") ? [{ id: "b2", trigger: "danado", condition: "siempre", value: "", action: "responsable", active: true } as const, { id: "b3", trigger: "diferencia", condition: "siempre", value: "", action: "incidencia", active: true } as const] : []),
  ];
  return { ...config, template: "personalizada", modified: true, shared: { ...config.shared, template: "personalizada", modified: true } };
}

/** «general»: se propone para empezar, sin que ninguna respuesta lo haya pedido. */
export type Advice = { status: "recomendado" | "general" | "opcional" | "despues"; why: string; /** Pregunta sin contestar que lo afinaría. */ ask?: string };
/** Lo que pide una conexión, archivos de otros programas o más experiencia puede esperar. */
const later = new Set(["entrada.erp", "entrada.api", "entrada.correo", "entrada.masiva", "entrada.csv", "destino.erp", "destino.servidor", "destino.api", "destino.webhooks", "destino.dropbox", "prueba.pin", "prueba.propios", "prueba.motivos", "prueba.campos", "prueba.escaneo_productos", "prueba.escaneo_documentos", "condicion.propias", "condicion.productos", "seguimiento.doble", "seguimiento.motivo", "imprevistas.almacen", "asignacion.automatica", "asignacion.turno", "asignacion.delegacion"]);
export function advise(answers: Answers): Record<string, Advice> {
  const wanted = wishes(answers);
  const config = build(answers);
  const open = new Set(pendingQuestions(answers).map((q) => q.id));
  const known = Boolean(goodsProfile(relevant(answers)));
  return Object.fromEntries(options.map((x): [string, Advice] => {
    const wish = wanted[x.id];
    if (wish) return [x.id, { status: wish.by.length ? "recomendado" : "general", why: wish.why, ...(wish.ask && open.has(wish.ask) ? { ask: wish.ask } : {}) }];
    // Lo que trae la actividad elegida: foto y modelo en electrodomésticos, código en paquetería…
    if (x.group === "condiciones" && isOn(x, config)) return [x.id, known ? { status: "recomendado", why: "Es habitual con tu mercancía." } : { status: "general", why: "Forma parte del punto de partida general.", ...(open.has("mercancias") ? { ask: "mercancias" } : {}) }];
    if (later.has(x.id)) return [x.id, { status: "despues", why: "No hace falta para empezar. Podrás activarla cuando lo necesites." }];
    return [x.id, { status: "opcional", why: "Ninguna de tus respuestas la pide. Es compatible y puedes activarla." }];
  }));
}
export const adviceIn = (advice: Record<string, Advice>, active: Module[]) =>
  groupsFor(active).map((group) => ({ group, options: optionsIn(group.id, active).map((x) => ({ option: x, ...advice[x.id] })) }));
