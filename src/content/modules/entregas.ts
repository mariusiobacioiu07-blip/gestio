/** Textos de la página comercial de Entregas. */
import {
  Camera, ChartColumn, ClipboardCheck, FileSpreadsheet, FileText, Files, Keyboard, Mail, PackageCheck, PenLine,
  Plug, QrCode, ScanBarcode, Server, Settings2, Smartphone, Truck, Undo2, Upload, Users, Route, TriangleAlert, type LucideIcon,
} from "lucide-react";

type Card = { icon: LucideIcon; title: string; text: string; href?: string };

export const benefits: Card[] = [
  { icon: Settings2, title: "A la medida de cada empresa", text: "Cada una elige qué pide a sus trabajadores y qué se hace después." },
  { icon: Smartphone, title: "Sencillo en la calle", text: "Botones grandes y pocos pasos, pensado para usarse con una mano." },
  { icon: ClipboardCheck, title: "Pruebas de cada entrega", text: "Fotos, firma y datos del receptor junto al documento que toca." },
  { icon: ChartColumn, title: "La oficina, al corriente", text: "Qué se ha entregado, qué no y qué vuelve al almacén." },
];

export const steps = [
  { title: "Entran las entregas", text: "Se crean a mano, se importan o se fotografían." },
  { title: "Se reparten", text: "Por trabajador, ruta, vehículo, zona o mediante reglas." },
  { title: "Se confirman", text: "El trabajador registra el resultado y sus pruebas." },
  { title: "Se archivan y avisan", text: "La información llega a donde la empresa decida." },
];

export const imports: { icon: LucideIcon; label: string }[] = [
  { icon: Keyboard, label: "Creación manual" },
  { icon: FileText, label: "PDF" },
  { icon: FileSpreadsheet, label: "Excel y CSV" },
  { icon: Files, label: "Importación masiva" },
  { icon: Camera, label: "Foto de documentos" },
  { icon: QrCode, label: "Códigos QR" },
  { icon: ScanBarcode, label: "Códigos de barras" },
  { icon: Mail, label: "Correo" },
  { icon: Server, label: "ERP" },
  { icon: Smartphone, label: "Desde el móvil" },
  { icon: Plug, label: "API" },
  { icon: Upload, label: "Revisión y duplicados" },
];

export const confirmations = [
  "Foto del albarán firmado", "Foto de la factura o la mercancía", "Firma en pantalla", "Nombre del receptor",
  "Código PIN", "Escaneo de productos", "Número de serie", "Ubicación", "Observaciones", "Campos propios",
];

export const automations = [
  ["Entrega completada", "Archivar la documentación"],
  ["Producto dañado", "Informar al responsable"],
  ["Producto rechazado", "Crear la devolución"],
  ["Cliente ausente", "Avisar a tráfico"],
  ["Falta una firma obligatoria", "Impedir la confirmación"],
  ["Fin de la jornada", "Generar un informe"],
];

export const integrations = ["WhatsApp Business", "Correo electrónico", "Google Drive", "Microsoft OneDrive", "Dropbox", "ERP", "Servidor propio", "API", "Webhooks"];

export const related: Card[] = [
  { icon: Truck, title: "Recogidas", text: "Planificación y registro de recogidas.", href: "/funcionalidades/recogidas" },
  { icon: TriangleAlert, title: "Incidencias", text: "Problemas en ruta, con foto y seguimiento." },
  { icon: Undo2, title: "Devoluciones", text: "Motivo y estado de cada devolución." },
  { icon: Route, title: "Gestión de rutas", text: "Paradas y asignación al equipo." },
  { icon: PenLine, title: "Firmas", text: "Firma del destinatario en el móvil." },
  { icon: Users, title: "Trabajadores", text: "Funciones disponibles para cada persona." },
];

export const company = [
  "Resumen del día por estado y búsqueda por cliente o factura.",
  "Cada entrega con sus documentos, productos, fotos, firma e historial.",
  "Creación, importación, asignación y reasignación durante la jornada.",
  "Revisión de la documentación antes de enviarla, si se quiere.",
];
export const worker = [
  "La jornada con sus paradas, en el orden que la empresa permita.",
  "Varios pedidos y facturas en una misma visita, sin paradas repetidas.",
  "Entrega completa, parcial, rechazada o no realizada.",
  "Diseñada para seguir registrando sin cobertura y enviar después.",
];
export const confirmationIcon = PackageCheck;

export const faqs = [
  { question: "¿Puedo usar Entregas hoy?", answer: "Todavía no. Puedes probar la demostración, que funciona con datos ficticios, no envía nada y se pierde al recargar." },
  { question: "Solo quiero dejar de usar WhatsApp. ¿Me sirve?", answer: "Está previsto un modo rápido: abrir la aplicación, fotografiar el documento, confirmar y enviar, sin cargar rutas ni clientes antes." },
  { question: "¿Hay que usar todas las opciones?", answer: "No. La idea es que cada empresa active solo lo que necesite y pueda cambiarlo más adelante." },
  { question: "¿Las integraciones funcionan ya?", answer: "No. WhatsApp, correo, almacenamiento en la nube, ERP, API y webhooks están previstos y en la demostración solo se simulan." },
  { question: "¿Y si no hay cobertura?", answer: "El objetivo es guardar en el móvil y sincronizar al recuperar la conexión. La demostración simula ese comportamiento." },
];
