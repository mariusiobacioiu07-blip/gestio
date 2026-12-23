/**
 * Propuesta para una empresa a partir de lo que cuenta. Son reglas fijas, sin inteligencia artificial:
 * todo lo que se propone activado lleva su motivo y nada se aplica hasta que la empresa lo acepta.
 */
import type { PickupConfig } from "../pickups/config";
import { templates } from "../pickups/config";
import { has, type Answers, type Question } from "../help/recommend";
import { groupsFor, isOn, options, optionsIn } from "./catalog";
import type { Module, Option, Value } from "./types";

export type AccessQuestion = Question & { /** Para qué se pregunta. */ why: string; when?: (a: Answers) => boolean; optional?: boolean };
const o = (id: string, label: string) => ({ id, label });
const yes = [o("si", "Sí"), o("no", "No")];
const picks = (a: Answers, q: string, ...ids: string[]) => ids.some((id) => has(a, q, id));
const wantsPickups = (a: Answers) => has(a, "gestionar", "recogidas");
const several = (a: Answers) => !has(a, "trabajadores", "1");

export const accessQuestions: AccessQuestion[] = [
  { id: "sector", text: "¿A qué se dedica tu empresa?", why: "Cada actividad necesita comprobar cosas distintas.", options: [o("reparto", "Reparto y logística"), o("paqueteria", "Paquetería"), o("electro", "Electrodomésticos y electrónica"), o("muebles", "Muebles"), o("alimentacion", "Alimentación y bebidas"), o("reparacion", "Reparación o maquinaria"), o("lavanderia", "Lavandería"), o("otra", "Otra actividad")] },
  { id: "gestionar", text: "¿Qué necesitas gestionar?", why: "Solo se activará lo que marques.", multiple: true, options: [o("entregas", "Entregas de mercancía"), o("recogidas", "Recogidas y devoluciones")] },
  { id: "trabajadores", text: "¿Cuántas personas trabajan en la calle?", why: "Con más personas conviene organizar las jornadas de otra forma.", options: [o("1", "Una"), o("2", "De 2 a 5"), o("3", "De 6 a 20"), o("4", "Más de 20")] },
  { id: "vehiculos", text: "¿Cuántos vehículos usáis?", why: "Con varios vehículos interesa saber qué lleva cada uno.", options: [o("0", "Ninguno propio"), o("1", "Uno"), o("2", "De 2 a 5"), o("3", "Más de 5")] },
  { id: "dotacion", text: "¿Cuántas personas van en cada vehículo?", why: "Si van dos, las dos pueden registrar desde su móvil.", when: (a) => several(a) && !has(a, "vehiculos", "0"), options: [o("1", "Una"), o("2", "Dos: conductor y ayudante"), o("v", "Depende del día")] },
  { id: "equipos", text: "¿Trabajáis en equipos fijos?", why: "Un equipo fijo se asigna entero de una vez.", when: (a) => picks(a, "trabajadores", "3", "4"), options: yes },
  { id: "sitios", text: "¿Desde dónde salís a trabajar?", why: "Con varios puntos de salida hay que saber cuál corresponde a cada jornada.", options: [o("uno", "Un solo sitio"), o("almacenes", "Varios almacenes"), o("delegaciones", "Varias delegaciones"), o("ambos", "Varios almacenes y delegaciones")] },
  { id: "organiza", text: "¿Cómo organizáis el trabajo de cada día?", why: "Gestio seguirá vuestra forma de organizaros. Puedes marcar varias.", multiple: true, when: (a) => several(a) || !has(a, "vehiculos", "0"), options: [o("rutas", "Por rutas"), o("zonas", "Por zonas"), o("vehiculo", "Por vehículo y conductor"), o("turnos", "Por turnos"), o("vispera", "Se prepara el día anterior"), o("nada", "Cada uno se organiza")] },
  { id: "ahora", text: "¿Con qué trabajáis ahora?", why: "Sirve para elegir la forma más sencilla de empezar.", multiple: true, options: [o("papel", "Papel"), o("whatsapp", "WhatsApp"), o("excel", "Excel"), o("programa", "Un programa de gestión")] },
  { id: "documentos", text: "¿Cómo os llegan los encargos?", why: "Decide por dónde entrará el trabajo en Gestio.", multiple: true, options: [o("telefono", "Por teléfono o en persona"), o("pdf", "En PDF"), o("excel", "En una hoja de cálculo"), o("correo", "Por correo"), o("fotos", "En papel o en fotos"), o("programa", "Desde nuestro programa")] },
  { id: "fotosolo", text: "¿Te basta con recibir las fotos de los documentos ordenadas?", why: "Es la forma más simple: sin rutas ni encargos previos.", when: (a) => picks(a, "ahora", "papel", "whatsapp") && has(a, "gestionar", "entregas"), options: [o("si", "Sí, solo quiero eso"), o("no", "No, también quiero organizar el trabajo")] },
  { id: "controlar", text: "¿Qué necesitas poder demostrar o controlar?", why: "Cada respuesta añade una comprobación. Marca solo lo imprescindible.", multiple: true, options: [o("cantidades", "Cuántas unidades se entregan"), o("series", "Qué unidad exacta, por su serie"), o("estado", "Si hay daños"), o("firma", "Quién lo recibió, con firma"), o("fotos", "Fotos de la mercancía"), o("sello", "El documento firmado o sellado"), o("lugar", "Que se acudió al sitio")] },
  { id: "numeros", text: "¿Quieres evitar que el equipo escriba números?", why: "Se usarán imágenes, botones y escaneos.", options: yes },
  { id: "embalaje", text: "¿Hay productos que solo aceptas con su embalaje original?", why: "El trabajador lo verá antes de cargar.", when: wantsPickups, options: yes },
  { id: "imprevistas", text: "En la tienda aparece algo más para llevarse. ¿Qué debe hacer el trabajador?", why: "Así nadie tiene que improvisar.", when: wantsPickups, options: [o("nunca", "No llevárselo"), o("pedir", "Pedir permiso"), o("libre", "Decidir por sí mismo")] },
  { id: "almacen", text: "¿Hay dos personas o más para comprobar lo que llega?", why: "La doble comprobación necesita a dos personas.", when: wantsPickups, options: yes },
  { id: "automatizar", text: "¿Qué te gustaría que Gestio hiciera solo?", why: "Puedes no marcar nada y añadirlo más adelante.", multiple: true, optional: true, options: [o("archivar", "Ordenar los documentos"), o("avisar", "Avisar cuando haya un problema"), o("cliente", "Enviar el justificante al cliente"), o("repartir", "Repartir el trabajo por zonas")] },
  { id: "recibir", text: "¿Dónde quieres recibir la información?", why: "El panel la conserva siempre. Aquí añades otros sitios.", multiple: true, options: [o("panel", "Me basta con el panel"), o("correo", "Por correo"), o("whatsapp", "Por WhatsApp"), o("drive", "En Google Drive"), o("microsoft", "En OneDrive"), o("programa", "En nuestro programa de gestión")] },
  { id: "revision", text: "¿Alguien revisa los documentos antes de enviarlos?", why: "Si es así, esperarán su aprobación.", options: yes },
];
export const visibleQuestions = (a: Answers) => accessQuestions.filter((q) => !q.when || q.when(a));
/** Las respuestas a preguntas que ya no proceden no cuentan. */
export const relevant = (a: Answers): Answers => {
  let now = a;
  for (;;) {
    const ids = new Set(visibleQuestions(now).map((q) => q.id));
    const next = Object.fromEntries(Object.entries(now).filter(([id]) => ids.has(id)));
    if (Object.keys(next).length === Object.keys(now).length) return now;
    now = next;
  }
};

/** Descarta respuestas que no existen, por ejemplo guardadas por una versión anterior. */
export function knownAnswers(raw: unknown): Answers {
  const saved = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return Object.fromEntries(accessQuestions.flatMap((q) => {
    const list = Array.isArray(saved[q.id]) ? (saved[q.id] as unknown[]) : [];
    const ids = q.options.map((x) => x.id).filter((id) => list.includes(id));
    return ids.length ? [[q.id, q.multiple ? ids : ids.slice(0, 1)]] : [];
  }));
}

type Wish = { value: Value; why: string; scopes?: Record<string, Value> };
const yesDo = (why: string): Wish => ({ value: true, why });
const profileFor: Record<string, [string, string]> = {
  paqueteria: ["paqueteria", "En paquetería, lo que identifica una devolución es su código."], muebles: ["muebles", "Un mueble tiene que estar preparado antes de poder retirarlo."],
  alimentacion: ["pales", "Los envases y palés se recogen por cantidad."], reparacion: ["reparacion", "En reparación importan los accesorios y el estado."], lavanderia: ["lavanderia", "La ropa se cuenta por sacos y se pesa en destino."],
};

/** Lo que conviene activar y por qué. */
export function wishes(raw: Answers): Record<string, Wish> {
  const a = relevant(raw);
  const w: Record<string, Wish> = {};
  const is = (q: string, ...ids: string[]) => picks(a, q, ...ids);
  const deliveries = is("gestionar", "entregas") || !is("gestionar", "recogidas");
  if (deliveries) w["funcion.entregas"] = yesDo("Has dicho que necesitas gestionar entregas.");
  if (wantsPickups(a)) w["funcion.recogidas"] = yesDo("Has dicho que necesitas gestionar recogidas o devoluciones.");
  const quick = deliveries && is("fotosolo", "si");

  /* Entrada */
  if (quick) w["entrada.rapido"] = yesDo("Quieres recibir las fotos ordenadas, sin preparar encargos.");
  w["entrada.manual"] = yesDo(is("documentos", "telefono") ? "Recibes encargos por teléfono o en persona." : "Siempre conviene poder añadir una operación a mano.");
  if (is("documentos", "pdf")) w["entrada.pdf"] = yesDo("Recibes los encargos en PDF.");
  if (is("documentos", "excel") || is("ahora", "excel")) w["entrada.excel"] = yesDo("Ya trabajas con hojas de cálculo: no hace falta cambiarlas.");
  if (is("documentos", "correo")) w["entrada.correo"] = yesDo("Los encargos te llegan por correo.");
  if (is("documentos", "fotos") || is("ahora", "papel") || quick) w["entrada.foto"] = yesDo("Trabajas con documentos en papel o en fotos.");
  if (is("documentos", "programa")) w["entrada.csv"] = yesDo("Muchos programas exportan archivos CSV: sirve para empezar sin una conexión especial.");
  if (is("documentos", "pdf", "excel") && is("trabajadores", "3", "4")) w["entrada.masiva"] = yesDo("Con tantas personas, los archivos llegarán de varios en varios.");
  if (deliveries && (quick || is("organiza", "nada"))) w["entrada.movil"] = yesDo("El equipo podrá registrar lo que surja en la calle.");
  if (is("sector", "lavanderia")) w["entrada.periodicos"] = yesDo("En lavandería los servicios suelen repetirse.");

  /* Asignación */
  const paired = is("dotacion", "2", "v");
  const drivers = paired || is("organiza", "vehiculo");
  if (drivers) w["asignacion.conductor"] = yesDo(paired ? "Van dos personas en el vehículo: conviene saber quién conduce." : "Te organizas por vehículo y conductor.");
  if (paired) w["asignacion.ayudante"] = yesDo(is("dotacion", "v") ? "Algunos días van dos personas en el vehículo." : "Van dos personas en cada vehículo y comparten la jornada.");
  if (is("organiza", "rutas")) w["asignacion.ruta"] = yesDo("Ya trabajas por rutas.");
  if (is("organiza", "zonas") || is("automatizar", "repartir")) w["asignacion.zona"] = yesDo(is("organiza", "zonas") ? "Te organizas por zonas." : "Para repartir por zonas hace falta indicar qué cubre cada jornada.");
  if (is("vehiculos", "2", "3") || is("organiza", "vehiculo")) w["asignacion.vehiculo"] = yesDo(is("vehiculos", "2", "3") ? "Con varios vehículos conviene saber qué lleva cada uno." : "Te organizas por vehículo.");
  if (is("equipos", "si")) w["asignacion.equipo"] = yesDo("Trabajas con equipos fijos.");
  if (!drivers && !w["asignacion.equipo"]) w["asignacion.trabajador"] = yesDo("Cada persona tendrá su propia lista de trabajo.");
  if (is("organiza", "vispera")) w["asignacion.fecha"] = yesDo("Preparas el trabajo el día anterior.");
  if (is("organiza", "turnos")) w["asignacion.turno"] = yesDo("Trabajas por turnos.");
  if (is("sitios", "almacenes", "ambos")) w["asignacion.almacen"] = yesDo("Tienes varios almacenes.");
  if (is("sitios", "delegaciones", "ambos")) w["asignacion.delegacion"] = yesDo("Tienes varias delegaciones.");
  if (is("automatizar", "repartir")) w["asignacion.automatica"] = yesDo("Quieres que el trabajo se reparta por zonas.");
  if (is("organiza", "nada")) w["asignacion.libres"] = yesDo("Cada uno se organiza: podrán coger lo que nadie tenga asignado.");
  if (!is("organiza", "rutas")) w["asignacion.orden"] = yesDo("Sin rutas fijas, quien está en la calle conoce mejor el orden.");

  /* Control y pruebas */
  const products = is("controlar", "cantidades", "series", "estado");
  const level = quick || (is("sector", "paqueteria") && !products) ? "general" : is("controlar", "series") ? "factura" : "establecimiento";
  w[`control.${level}`] = yesDo(level === "general" ? "Es la forma más rápida, y no necesitas revisar cada producto." : level === "factura" ? "Con productos con serie conviene saber qué factura tiene un problema." : "Se confirma una vez por tienda, pero viendo todos sus documentos.");
  if (level !== "general") {
    if (is("controlar", "cantidades")) w["control.cantidades"] = yesDo("Necesitas controlar cuántas unidades se entregan.");
    if (is("controlar", "series")) w["control.serie"] = yesDo("Necesitas demostrar qué unidad exacta se entregó.");
    if (is("controlar", "estado")) w["control.estado"] = yesDo("Quieres registrar los daños.");
    if (is("numeros", "si")) w["control.visual"] = yesDo("Tu equipo comprobará los productos mirándolos, sin escribir.");
    else if (products) w["control.producto"] = yesDo("Para controlar los productos hay que revisarlos uno a uno.");
  }
  if (!is("controlar", "series", "estado")) w["control.conjunta"] = yesDo("Agiliza las entregas en las que todo está bien.");
  const proof = (id: string, why: string, whenDone: Value = "obligatorio", undone: Value = "no"): void => { w[`prueba.${id}`] = { value: whenDone, why, scopes: { completa: whenDone, parcial: whenDone, fallida: undone } }; };
  proof("fecha_hora", "Se registra sola y no añade trabajo.", "obligatorio", "obligatorio");
  proof("observaciones", "Permite explicar cualquier imprevisto.", "opcional", "opcional");
  if (is("controlar", "firma")) { proof("firma", "Necesitas saber quién lo recibió."); proof("receptor", "La firma sola no dice el nombre."); }
  if (is("controlar", "sello") || quick) proof("foto_albaran", quick ? "Es la foto que quieres recibir." : "Quieres conservar el documento firmado o sellado.");
  if (is("controlar", "fotos")) proof("foto_mercancia", "Necesitas fotos de la mercancía.");
  if (is("controlar", "lugar")) proof("ubicacion", "Quieres demostrar que se acudió. Tendrás que informar antes al equipo.", "obligatorio", "obligatorio");
  if (quick || is("ahora", "papel")) proof("reconocimiento", "Ordena los papeles leyendo su número.", "opcional");

  /* Recogidas */
  const [profile, profileWhy] = profileFor[a.sector?.[0] ?? ""] ?? ["reparto", "Identifica cada producto con su serie y una foto."];
  w[`condicion.${profile}`] = yesDo(profileWhy);
  const check = (id: string, value: Value, why: string) => { w[`condicion.${id}`] = { value, why }; };
  if (is("embalaje", "si")) check("embalaje", "obligatorio", "Solo aceptas productos en su embalaje original.");
  if (is("controlar", "estado")) check("estado", "obligatorio", "Quieres registrar los daños.");
  if (is("controlar", "series") && wantsPickups(a)) check("serie", "obligatorio", "Necesitas identificar cada unidad.");
  if (is("controlar", "fotos")) check("foto", "obligatorio", "Necesitas fotos de la mercancía.");
  w[is("embalaje", "si") && is("imprevistas", "pedir") ? "condicion.autorizar" : "condicion.bloquear"] = yesDo(is("embalaje", "si") && is("imprevistas", "pedir") ? "Prefieres que se pida permiso ante lo inesperado." : "Evita traer mercancía que luego se rechazaría.");
  w["justificante.firma_repartidor"] = { value: "obligatorio", why: "Deja claro quién se hizo cargo de la mercancía.", scopes: { retirada: "obligatorio", sin_retirada: "no" } };
  if (is("controlar", "firma", "lugar")) { w["justificante.firma_comercio"] = { value: "obligatorio", why: "Demuestra que la tienda está conforme.", scopes: { retirada: "obligatorio", sin_retirada: "obligatorio" } }; w["justificante.receptor"] = { value: "obligatorio", why: "Así sabes quién atendió.", scopes: { retirada: "obligatorio", sin_retirada: "obligatorio" } }; }
  if (is("controlar", "sello")) w["justificante.foto_sello"] = { value: "obligatorio", why: "Muchas tiendas solo sellan papel.", scopes: { retirada: "obligatorio", sin_retirada: "obligatorio" } };
  w["justificante.observaciones"] = { value: "opcional", why: "Permite recoger lo que diga la tienda.", scopes: { retirada: "opcional", sin_retirada: "opcional" } };
  w["copia.qr"] = yesDo("La tienda se lleva su copia sin papel ni datos.");
  if (is("ahora", "papel")) w["copia.papel"] = yesDo("Ya trabajáis con papel y muchas tiendas lo piden.");
  if (is("imprevistas", "nunca")) w["imprevistas.prohibido"] = yesDo("Has dicho que no debe llevárselo.");
  else if (is("imprevistas", "libre")) w["imprevistas.permitido"] = yesDo("Has dicho que decida el trabajador.");
  else w["imprevistas.autorizacion"] = yesDo("Alguien lo aprueba antes de cargar.");
  const many = is("trabajadores", "4");
  w[many ? "seguimiento.automatica" : "seguimiento.oficina"] = yesDo(many ? "Con tanto volumen, decidir caso a caso lleva tiempo." : "Con este volumen conviene llamar a la tienda antes de volver.");
  w["seguimiento.dias"] = { value: 30, why: "Ninguna orden quedará olvidada más de un mes." };
  w["seguimiento.intentos"] = { value: 5, why: "Detecta las tiendas a las que se va para nada." };
  w["seguimiento.transito"] = { value: 2, why: "Avisa si algo se queda en un vehículo." };
  const double = is("almacen", "si") && is("controlar", "series", "cantidades");
  w[double ? "seguimiento.doble" : "seguimiento.simple"] = yesDo(double ? "Tienes a dos personas y necesitas un control exacto." : is("almacen", "no") ? "Con una sola persona, el doble control no se podría cerrar." : "Una comprobación suele bastar.");
  if (is("controlar", "series")) w["seguimiento.serie"] = yesDo("Asegura que llega la misma unidad que salió de la tienda.");

  /* Destino */
  w["destino.panel"] = yesDo("Es donde se conserva todo.");
  const sites: [string, string, string][] = [["correo", "correo", "por correo"], ["whatsapp", "whatsapp", "por WhatsApp"], ["drive", "drive", "en Google Drive"], ["microsoft", "onedrive", "en OneDrive"], ["programa", "erp", "en tu programa de gestión"]];
  for (const [answer, id, text] of sites) if (is("recibir", answer)) w[`destino.${id}`] = yesDo(`Quieres recibirla ${text}.`);
  if (is("automatizar", "cliente") && !w["destino.correo"]) w["destino.correo"] = yesDo("El justificante del cliente se envía por correo.");
  w[is("revision", "si") ? "destino.revisar" : "destino.directo"] = yesDo(is("revision", "si") ? "Alguien de tu empresa los revisa antes." : "Nadie los revisa ahora: retenerlos solo retrasaría el envío.");
  w["carpeta.fecha"] = yesDo("Es la forma más natural de buscar.");
  w["carpeta.cliente"] = yesDo("Ayuda a responder a una reclamación.");
  if (w["asignacion.vehiculo"] && is("organiza", "vehiculo")) w["carpeta.vehiculo"] = yesDo("Te organizas por vehículo.");
  return w;
}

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

export type Advice = { status: "recomendado" | "opcional" | "despues"; why: string };
/** Lo que pide una conexión, archivos de otros programas o más experiencia puede esperar. */
const later = new Set(["entrada.erp", "entrada.api", "entrada.correo", "entrada.masiva", "entrada.csv", "destino.erp", "destino.servidor", "destino.api", "destino.webhooks", "destino.dropbox", "prueba.pin", "prueba.propios", "prueba.motivos", "prueba.campos", "prueba.escaneo_productos", "prueba.escaneo_documentos", "condicion.propias", "condicion.productos", "seguimiento.doble", "seguimiento.motivo", "imprevistas.almacen", "asignacion.automatica", "asignacion.turno", "asignacion.delegacion"]);
export function advise(answers: Answers): Record<string, Advice> {
  const wanted = wishes(answers);
  const config = build(answers);
  return Object.fromEntries(options.map((x) => {
    const wish = wanted[x.id];
    if (wish) return [x.id, { status: "recomendado", why: wish.why }];
    // Lo que trae la actividad elegida: serie y foto en reparto, código en paquetería…
    if ((x.group === "condiciones" || x.id === "seguimiento.serie") && isOn(x, config)) return [x.id, { status: "recomendado", why: "Es habitual en el tipo de recogida propuesto." }];
    if (later.has(x.id)) return [x.id, { status: "despues", why: "No hace falta para empezar. Podrás activarla cuando lo necesites." }];
    return [x.id, { status: "opcional", why: "Con lo que has contado no es imprescindible, pero es compatible." }];
  }));
}
export const adviceIn = (advice: Record<string, Advice>, active: Module[]) =>
  groupsFor(active).map((group) => ({ group, options: optionsIn(group.id, active).map((x) => ({ option: x, ...advice[x.id] })) }));
