import {
  Bell,
  Camera,
  ChartColumn,
  ClipboardList,
  FileText,
  Fuel,
  Package,
  PenLine,
  Plug,
  ReceiptEuro,
  Route,
  TriangleAlert,
  Truck,
  Undo2,
  Users,
  Van,
  Warehouse,
  Workflow,
  type LucideIcon,
} from "lucide-react";

export type Feature = { name: string; icon: LucideIcon; summary: string; href?: string };

/** Las seis primeras, en el mismo orden que la referencia visual. */
export const primaryFeatures: Feature[] = [
  { name: "Entregas", icon: Truck, summary: "Seguimiento de cada entrega, con su estado y su confirmación.", href: "/funcionalidades/entregas" },
  { name: "Recogidas", icon: Package, summary: "Planificación y registro de recogidas asignadas a cada trabajador.", href: "/funcionalidades/recogidas" },
  { name: "Incidencias", icon: TriangleAlert, summary: "Aviso de problemas en ruta con descripción, foto y seguimiento." },
  { name: "Documentación", icon: FileText, summary: "Albaranes y justificantes asociados a cada servicio." },
  { name: "Gestión de almacén", icon: Warehouse, summary: "Control de entradas, salidas y preparación de mercancía." },
  { name: "Informes y estadísticas", icon: ChartColumn, summary: "Resúmenes de la actividad para la oficina." },
];

export const extraFeatures: Feature[] = [
  { name: "Devoluciones", icon: Undo2, summary: "Registro del motivo y el estado de cada devolución." },
  { name: "Fotografías", icon: Camera, summary: "Fotos tomadas en ruta y vinculadas a la entrega o incidencia." },
  { name: "Gestión de rutas", icon: Route, summary: "Organización de paradas y asignación de rutas al equipo." },
  { name: "Trabajadores", icon: Users, summary: "Alta de trabajadores y funciones disponibles para cada uno." },
  { name: "Vehículos", icon: Van, summary: "Ficha de la flota, asignaciones y revisiones." },
  { name: "Combustible", icon: Fuel, summary: "Registro de repostajes por vehículo y trabajador." },
  { name: "Gastos", icon: ReceiptEuro, summary: "Anotación de gastos de ruta con su justificante." },
  { name: "Firmas", icon: PenLine, summary: "Firma del destinatario en la pantalla del móvil." },
  { name: "Notificaciones", icon: Bell, summary: "Avisos sobre cambios de ruta, incidencias y tareas." },
  { name: "Automatizaciones", icon: Workflow, summary: "Reglas para ejecutar tareas repetitivas sin intervención." },
  { name: "Formularios personalizados", icon: ClipboardList, summary: "Campos adaptados a la forma de trabajar de cada empresa." },
  { name: "Integraciones", icon: Plug, summary: "Conexión con otras herramientas de la empresa." },
];
