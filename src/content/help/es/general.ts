import type { Article } from "../../../features/help/types";
import { faqs } from "../../faq";

const faq = (index: number, id: string, extra: Partial<Article> & Pick<Article, "variants" | "keywords" | "status">): Article => ({
  id, module: "general", question: faqs[index].question, answer: [faqs[index].answer], ...extra,
});

/** Las preguntas de la portada se toman de `content/faq.ts` para no escribirlas dos veces. */
export const generalArticles: Article[] = [
  faq(0, "general.que-es", { variants: ["para qué sirve Gestio", "qué hace esta aplicación", "qué es esta plataforma"], keywords: ["plataforma", "aplicación", "programa"], status: "futuro", place: { href: "/#como-funciona", label: "Cómo funciona" } }),
  faq(1, "general.contratar", { variants: ["cómo me registro", "crear una cuenta", "darme de alta", "probar gratis", "cuándo sale", "está disponible"], keywords: ["contratar", "registro", "registrarme", "cuenta", "prueba", "gratis", "disponible"], status: "futuro", related: ["general.demo", "general.precio"] }),
  faq(2, "general.precio", { variants: ["qué precio tiene", "cuánto vale al mes", "tarifas", "hay que pagar"], keywords: ["precio", "mensual", "mes", "dinero"], status: "futuro", place: { href: "/#precios", label: "Precios" } }),
  faq(3, "general.pwa", { variants: ["hay app para iphone", "se descarga de la app store", "instalar la aplicación en android", "google play"], keywords: ["iphone", "android", "app", "store", "play", "pwa", "instalar"], status: "futuro" }),
  faq(4, "general.sin-conexion", { variants: ["funciona sin internet", "trabajar offline", "sin cobertura"], keywords: ["conexión"], status: "futuro", related: ["entregas.sin-cobertura", "recogidas.sin-cobertura"] }),
  faq(5, "general.modulos", { variants: ["puedo activar solo lo que necesito", "elegir módulos"], keywords: ["módulos", "funciones", "activar", "elegir"], status: "futuro", place: { href: "/#funcionalidades", label: "Funcionalidades" } }),
  faq(6, "general.para-quien", { variants: ["a qué se dedica tu empresa", "sirve para mi sector", "qué tipo de empresas lo usan", "vale para una empresa de transporte", "sirve para mudanzas", "sirve para transporte frigorífico"], keywords: ["sector", "transporte", "logística", "distribución", "mudanzas", "frigorífico", "paquetería", "empresas"], status: "futuro", place: { href: "/#sectores", label: "Sectores" }, related: ["configuracion.no-cubre"] }),
  faq(7, "general.autonomo", { variants: ["soy transportista autónomo", "tengo una sola furgoneta", "vale para una persona sola"], keywords: ["autónomo", "autónoma", "solo", "furgoneta"], status: "futuro", place: { href: "/primer-acceso", label: "Primer acceso" }, related: ["configuracion.autonomo"] }),
  faq(8, "general.subcontratas", { variants: ["uso conductores subcontratados", "tengo transportistas externos", "subcontrato parte del transporte"], keywords: ["subcontratado", "subcontratados", "externo", "externos", "subcontrata"], status: "simulado", place: { href: "/primer-acceso", label: "Primer acceso" }, related: ["configuracion.subcontratas"] }),
  {
    id: "general.demo", module: "general", question: "¿Qué puedo probar ahora?",
    variants: ["ver una demo", "dónde está la demostración", "hay demostración", "probar entregas", "probar recogidas", "qué partes están terminadas"], keywords: ["demo", "demostración", "probar"],
    answer: ["El primer acceso de una empresa, con su configuración y su panel, y dos demostraciones interactivas: Entregas y Recogidas. Todo usa datos ficticios y no necesita registro."], status: "disponible",
    place: { href: "/primer-acceso", label: "Primer acceso" }, tour: "general.web", related: ["entregas.que-es", "recogidas.que-es"],
  },
  {
    id: "general.datos", module: "general", question: "¿Se guardan los datos que escribo?",
    variants: ["qué pasa con mis datos", "es privado", "usáis cookies", "se pierde al recargar la página", "se envía lo que pongo"], keywords: ["datos", "privacidad", "cookies", "guardar", "recargar", "seguro"],
    answer: ["Lo que haces en las demostraciones no se envía a ningún sitio y se pierde al recargar. Solo lo que tienes a medio escribir se conserva hasta que cierras la pestaña.", "Este navegador recuerda por dónde ibas en los recorridos guiados, la configuración de tu empresa si pruebas el primer acceso y las asignaciones habituales que guardes. No se envían a nadie."], status: "disponible",
    place: { href: "/cookies", label: "Política de cookies" },
  },
  {
    id: "general.contacto", module: "general", question: "¿Cómo contacto con vosotros?",
    variants: ["quiero hablar con una persona", "correo de contacto", "atención al cliente", "llamar por teléfono", "soporte"], keywords: ["contacto", "contactar", "hablar", "soporte", "correo", "persona"],
    answer: ["Esta ayuda no conecta con ninguna persona. En la página de contacto está la información disponible ahora mismo."], status: "disponible", place: { href: "/contacto", label: "Contacto" },
  },
  {
    id: "general.ayuda", module: "general", question: "¿Quién contesta en esta ayuda?",
    variants: ["eres una persona", "eres una inteligencia artificial", "eres un robot", "eres chatgpt", "con quién hablo"], keywords: ["robot", "ia", "inteligencia", "artificial", "bot", "chatgpt", "persona", "contesta"],
    answer: ["Nadie en directo. Son respuestas escritas de antemano y un buscador que funciona en tu navegador. Si no hay respuesta para algo, te lo decimos."], status: "disponible",
  },
  {
    id: "general.tutorial", module: "general", question: "¿Cómo hago un recorrido guiado?",
    variants: ["quiero un tutorial", "enséñame a usarlo", "repetir el tutorial", "no sé por dónde empezar", "soy nuevo"], keywords: ["tutorial", "empezar", "guiado", "nuevo", "principio"],
    answer: ["Abre Ayuda y elige «Recorridos guiados». Hay uno para la oficina, otro para el trabajador y otro para el almacén, en cada funcionalidad.", "Puedes pausarlos, saltarlos y repetirlos."], status: "disponible", tour: "general.web",
  },
  {
    id: "general.otras", module: "general", question: "¿Qué funcionalidades faltan por hacer?",
    variants: ["cuándo estará gestión de rutas", "hay control de combustible", "hay gastos", "hay vehículos", "hay informes", "módulo de incidencias", "módulo de almacén", "módulo de devoluciones"], keywords: ["combustible", "gastos", "vehículos", "informes", "estadísticas", "integraciones", "formularios", "rutas", "notificaciones", "devoluciones"],
    answer: ["De las dieciocho funcionalidades previstas, solo Entregas y Recogidas tienen demostración. Las demás aún no se han desarrollado y no hay fechas anunciadas."], status: "futuro", place: { href: "/#funcionalidades", label: "Funcionalidades" },
  },
  {
    id: "general.integraciones", module: "general", question: "¿Se conecta con WhatsApp, Drive o mi ERP?",
    variants: ["enviar por whatsapp", "integrar con mi programa", "conectar google drive", "tiene api", "sincronizar con sap"], keywords: ["whatsapp", "drive", "onedrive", "dropbox", "erp", "api", "webhook", "integración", "conectar", "programa"],
    answer: ["Todavía no hay ninguna conexión real. En las demostraciones se simulan los envíos para que veas cómo quedarían, pero no sale nada de tu navegador."], status: "futuro",
  },
];
