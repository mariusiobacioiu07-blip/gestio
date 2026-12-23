/** Textos de la página comercial de Recogidas. */
import { CalendarClock, ClipboardCheck, FileSignature, PackageCheck, Route, TriangleAlert, Truck, Undo2, Warehouse, type LucideIcon } from "lucide-react";
import { pickupArticles } from "@/content/help/es/recogidas";

type Card = { icon: LucideIcon; title: string; text: string; href?: string };

export const benefits: Card[] = [
  { icon: CalendarClock, title: "Nada se pierde", text: "Si hoy no se puede recoger, la orden sigue abierta con el mismo número." },
  { icon: ClipboardCheck, title: "Sin escribirlo dos veces", text: "La oficina elige cuándo se vuelve. Los datos ya están." },
  { icon: FileSignature, title: "Un papel para cada caso", text: "Justificante si se recoge, constancia de visita si no." },
  { icon: Warehouse, title: "Recogido no es recibido", text: "Se sabe qué está en la tienda, qué viaja y qué ha llegado." },
];

/** Ejemplo ficticio: una orden, dos visitas. */
export const example: { day: string; title: string; text: string; state: string; tone: "red" | "amber" | "blue" | "green" }[] = [
  { day: "Lunes", title: "El frigorífico no tiene su embalaje", text: "Ana lo registra en el móvil y la tienda firma que ha ido. No se lo lleva.", state: "Sigue en la tienda", tone: "red" },
  { day: "Lunes, más tarde", title: "La oficina decide volver", text: "Marca «próxima visita a esta tienda». Nadie vuelve a escribir la orden.", state: "En espera", tone: "amber" },
  { day: "Jueves", title: "Otro equipo pasa por allí", text: "La orden aparece sola en el móvil de Luis, con lo ocurrido el lunes. Ahora sí la recoge.", state: "En tránsito", tone: "blue" },
  { day: "Viernes", title: "Llega al almacén", text: "Se escanea la orden, se comprueba la serie y se cierra.", state: "Verificado", tone: "green" },
];

export const company = [
  "Bandeja con todo lo que hay que volver a recoger, sus intentos y su último motivo.",
  "Próxima visita, fecha concreta o en espera, con un toque.",
  "Avisos de lo que se repite, sin anular nada por su cuenta.",
  "Permisos, diferencias y anulaciones decididos por una persona y con su motivo.",
];
export const worker = [
  "Una visita por tienda, con sus entregas y recogidas separadas.",
  "Recoger, no poder recoger o pedir permiso para algo que no estaba previsto.",
  "Condiciones a la vista antes de cargar: embalaje, accesorios, serie o estado.",
  "Diseñada para seguir sin cobertura y enviar después.",
];
export const warehouse = [
  "Primero se escanea la orden, en papel o en el móvil; después, el producto.",
  "Recepción parcial y número de serie por unidad.",
  "Control de una persona o de dos.",
  "Faltantes, sobrantes y series cambiadas quedan abiertos hasta resolverse.",
];

export const sectors = [
  ["Electrodomésticos", "Serie y embalaje original"],
  ["Paquetería", "Código de devolución"],
  ["Muebles", "Preparados para retirar"],
  ["Reparación y maquinaria", "Accesorios y estado"],
  ["Palés", "Por cantidad, sin serie"],
  ["Lavandería", "Sacos, con peso en destino"],
];

export const inDemo = [
  "Crear, reprogramar, recoger y recibir órdenes ficticias",
  "Dos móviles, con y sin cobertura",
  "Justificantes en pantalla, listos para ver como papel o PDF",
  "Permisos, diferencias, reglas y configuración",
];
export const planned = [
  "Envíos reales por correo, WhatsApp o mensaje",
  "Conexión con tu ERP, Drive, OneDrive o Dropbox",
  "Lectura de códigos y archivos con la cámara",
  "Cuentas de empresa y datos guardados",
];

const picks = ["recogidas.caduca", "recogidas.proxima-visita", "recogidas.sello", "recogidas.imprevista", "recogidas.residuos"];
/** Las mismas respuestas que da la ayuda. */
export const faqs = picks.map((id) => {
  const article = pickupArticles.find((a) => a.id === id)!;
  return { question: article.question, answer: article.answer.join(" ") };
});

export const related: Card[] = [
  { icon: Truck, title: "Entregas", text: "Confirmación y prueba de cada entrega.", href: "/funcionalidades/entregas" },
  { icon: TriangleAlert, title: "Incidencias", text: "Problemas en ruta, con foto y seguimiento." },
  { icon: Undo2, title: "Devoluciones", text: "Motivo y estado de cada devolución." },
  { icon: Route, title: "Gestión de rutas", text: "Paradas y asignación al equipo." },
];
export const doneIcon = PackageCheck;
