import type { Article, Place, View } from "../../../features/help/types";

const demo = "/funcionalidades/entregas/demo";
const at = (tab: View, label: string, rest: Partial<Place> = {}): Place => ({ href: demo, tab, label, ...rest });
const visit = ["volver-movil", "visita-pendiente"];
const confirm = [...visit, "confirmar"];
const a = (id: string, question: string, answer: string[], variants: string[], keywords: string[], rest: Partial<Article> = {}): Article =>
  ({ id: `entregas.${id}`, module: "entregas", question, answer, variants, keywords, status: "simulado", ...rest });

export const deliveryArticles: Article[] = [
  a("que-es", "¿Qué hace Entregas?", ["Sigue cada entrega desde que entra el pedido hasta la prueba de que se entregó.", "Hoy es una demostración con datos ficticios. No se puede contratar todavía."],
    ["para qué sirve entregas", "módulo de entregas", "explícame entregas"], ["módulo"], { place: { href: "/funcionalidades/entregas", label: "Página de Entregas" }, related: ["entregas.confirmar", "entregas.crear"] }),
  a("crear", "¿Cómo creo una entrega?", ["En Empresa, pulsa «Nueva entrega» y rellena la tienda, la factura y los productos. Si no aparece el botón, activa la creación manual en Configurar."],
    ["añadir una entrega", "dar de alta un pedido", "meter una entrega nueva"], ["pedido"], { views: ["empresa"], place: at("empresa", "Nueva entrega", { anchor: "alta" }), tour: "entregas.empresa" }),
  a("importar", "¿Cómo importo entregas de un Excel o un PDF?", ["En Empresa, pulsa «Importar» y elige el tipo de archivo. Verás los datos leídos, los dudosos y los duplicados antes de añadir nada.", "La lectura del archivo está simulada con un ejemplo."],
    ["subir un excel de entregas", "cargar un pdf", "importación masiva"], ["excel", "pdf", "archivo", "duplicado"], { views: ["empresa"], place: at("empresa", "Importar", { anchor: "alta" }) }),
  a("asignar", "¿Cómo reparto las entregas entre los trabajadores?", ["En Empresa, «Asignaciones» muestra las jornadas del día. Ahí cambias conductor, ayudante, vehículo o ruta, y das jornada a lo que no la tiene.", "Con qué trabaja la empresa se decide una vez en Configurar, y se pueden combinar varias opciones."],
    ["asignar una entrega", "cambiar de repartidor", "pasar una entrega a otro", "repartir por rutas"], ["asignar", "ruta", "vehículo", "equipo", "zona", "pareja"], { place: at("empresa", "Asignaciones", { open: ["opcion-asignaciones"], anchor: "jornadas" }), related: ["configuracion.asignacion"] }),
  a("confirmar", "¿Cómo confirmo una entrega?", ["En el móvil, abre la visita y pulsa «Confirmar entrega». Elige el resultado, añade las pruebas que se piden y confirma."],
    ["marcar como entregado", "finalizar una entrega", "ya he entregado qué hago", "registrar una entrega hecha"], ["confirmar", "entregado", "completar"], { views: ["trabajador"], place: at("trabajador", "Confirmar entrega", { open: visit, anchor: "confirmar" }), tour: "entregas.trabajador", related: ["entregas.parcial", "entregas.ausente"] }),
  a("no-confirma", "¿Por qué no me deja confirmar?", ["Falta alguna prueba obligatoria. Encima del botón aparece la lista de lo que queda por hacer. La empresa decide qué es obligatorio."],
    ["el botón de confirmar está apagado", "no puedo confirmar la entrega", "botón gris"], ["botón", "bloqueado", "falta", "obligatorio"], { views: ["trabajador"], place: at("trabajador", "Botón de confirmar", { open: confirm, anchor: "guardar" }), related: ["entregas.requisitos"] }),
  a("parcial", "¿Y si el cliente rechaza parte del pedido?", ["Elige «Entrega parcial» e indica cuántas unidades rechaza de cada producto y por qué. Lo rechazado aparece en Almacén como mercancía que vuelve."],
    ["entrega parcial", "no quiere un producto", "rechaza una unidad", "me devuelven una caja"], ["parcial", "rechazar", "rechazado", "devolver"], { views: ["trabajador"], place: at("trabajador", "Resultado de la entrega", { open: confirm, anchor: "resultado" }), related: ["entregas.devoluciones"] }),
  a("ausente", "¿Qué hago si no hay nadie para recibir la entrega?", ["Abre la confirmación y elige el motivo dentro de «No realizada», por ejemplo cliente ausente. No se cuenta como entregada y la oficina lo ve al sincronizar."],
    ["entregar y el cliente no está", "la tienda está cerrada para entregar", "no he podido entregar", "entrega fallida"], ["ausente", "no realizada", "fallida"], { views: ["trabajador"], place: at("trabajador", "Resultado de la entrega", { open: confirm, anchor: "resultado" }) }),
  a("requisitos", "¿Cómo elijo qué pruebas se piden al entregar?", ["En Configurar, paso Confirmación. Cada prueba puede ser obligatoria, opcional o no pedirse, y puede cambiar según el resultado."],
    ["quitar la firma obligatoria", "pedir foto del albarán", "exigir firma al entregar", "poner pin"], ["firma", "foto", "pin", "obligatoria", "prueba", "requisito"], { views: ["config"], place: at("config", "Confirmación", { step: 4, anchor: "ayuda-entregas.requisitos" }) }),
  a("sin-cobertura", "¿Qué pasa si no hay cobertura al entregar?", ["Sigue trabajando: queda «Guardado en el dispositivo» y se envía al recuperar la conexión. Hasta entonces, la oficina no lo ve.", "En la demostración lo pruebas con «Simular sin cobertura»."],
    ["entregar sin internet", "se ha ido la conexión", "pendiente de sincronizar"], ["conexión", "sincronizar"], { views: ["trabajador"], place: at("trabajador", "Conexión del móvil", { open: ["volver-movil"], anchor: "conexion" }) }),
  a("discrepancias", "¿Qué es una discrepancia en una entrega?", ["Dos compañeros han registrado cosas distintas sobre la misma factura. No se suma ninguna de las dos: administración las compara y decide cuál vale."],
    ["dos trabajadores registran distinto", "conductor y ayudante no coinciden", "registros contradictorios"], ["discrepancia", "comparar", "ayudante"], { views: ["empresa"], place: at("empresa", "Discrepancias", { open: ["opcion-discrepancias"], anchor: "discrepancias" }) }),
  a("dos-moviles", "¿Pueden registrar dos personas la misma entrega?", ["Sí. Si coinciden, se juntan sus pruebas y las cantidades se cuentan una sola vez. Si no coinciden, queda como discrepancia."],
    ["conductor y ayudante a la vez", "se duplica la entrega si la confirman dos"], ["dos", "compañero", "ayudante", "duplicar", "vez"], { views: ["trabajador"], related: ["entregas.discrepancias"] }),
  a("devoluciones", "¿Dónde veo la mercancía rechazada que vuelve?", ["En Almacén. Cuando llegue de verdad, pulsa «Registrar recepción». Hasta entonces figura en tránsito."],
    ["recibir una devolución en el almacén", "productos devueltos", "qué vuelve al almacén"], ["devolución", "rechazado", "vuelve", "recepción"], { views: ["almacen"], place: at("almacen", "Mercancía que vuelve", { anchor: "devoluciones" }), tour: "entregas.almacen" }),
  a("envios", "¿Dónde llegan los documentos de las entregas?", ["A donde diga Configurar, en Destino de la información. En Empresa, dentro de Envíos, ves si cada uno está pendiente, enviado o con error, y puedes reintentarlo.", "Los envíos están simulados: no sale nada."],
    ["enviar albaranes por correo", "a quién se manda el albarán", "reintentar un envío", "guardar en drive"], ["enviar", "correo", "destino", "archivo", "reintentar"], { views: ["empresa"], place: at("empresa", "Envíos", { open: ["opcion-envios"], anchor: "envios" }) }),
  a("incidencia", "¿Cómo aviso de un problema en una entrega?", ["En el móvil, dentro de la visita, pulsa «Registrar incidencia». Avisa a la oficina sin cambiar el resultado de la entrega."],
    ["producto dañado al entregar", "registrar una incidencia", "avisar de un golpe"], ["incidencia", "avisar", "retraso"], { views: ["trabajador"], place: at("trabajador", "Registrar incidencia", { open: visit, anchor: "incidencia" }) }),
  a("rapido", "Solo quiero dejar de mandar albaranes por WhatsApp", ["Activa «Solo quiero sustituir WhatsApp» en Configurar. El trabajador fotografía el documento, confirma y se envía, sin cargar rutas ni clientes."],
    ["sustituir whatsapp", "modo rápido", "solo hacer una foto y enviar"], ["whatsapp", "rápido", "sencillo", "foto"], { views: ["config"], place: at("config", "Entrada de entregas", { step: 1, anchor: "ayuda-comun.entrada" }) }),
  a("reglas", "¿Cómo automatizo tareas en las entregas?", ["En Configurar, paso Automatizaciones: eliges cuándo, con qué condición y qué se hace. Por ejemplo, avisar al responsable si un producto llega dañado."],
    ["crear una regla de entregas", "que avise solo", "automatizaciones de entrega"], ["regla", "avisar"], { views: ["config"], place: at("config", "Automatizaciones", { step: 6, anchor: "ayuda-entregas.reglas" }) }),
  a("reiniciar", "¿Cómo empiezo de cero en la demostración?", ["Pulsa «Reiniciar», arriba a la derecha. Vuelven los datos y la configuración iniciales."], ["reiniciar la demo", "volver al principio", "borrar lo que he hecho"], ["reiniciar", "cero", "principio"], { module: "general", id: "general.reiniciar", status: "disponible" }),
  a("recomendada", "¿Qué configuración me conviene?", ["En Configurar, «Configuración recomendada» te hace unas preguntas y propone ajustes con su motivo. Tú decides cuáles se aplican."],
    ["no sé qué plantilla elegir", "recomiéndame una configuración", "ayúdame a configurar", "qué opciones elijo"], ["recomendada", "conviene", "plantilla", "asistente"], { views: ["config"], place: at("config", "Configuración recomendada", { step: 0, anchor: "asistente" }), related: ["entregas.requisitos"] }),
];
