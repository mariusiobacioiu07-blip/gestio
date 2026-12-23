/** Plantillas: puntos de partida que se pueden cambiar enteros. No son planes ni tienen precio. */
import type { TemplateId } from "../../../features/pickups/config";

export const templateText: Record<TemplateId, { audience: string; allows: string }> = {
  esencial: { audience: "Para empresas pequeñas o que dejan el papel y WhatsApp por primera vez.", allows: "Registrar el trabajo del día, confirmarlo con pocos pasos y saber qué queda pendiente." },
  profesional: { audience: "Para empresas con varias rutas, vehículos o personas y productos que conviene comprobar.", allows: "Organizar jornadas completas, exigir pruebas, controlar cantidades y series, y recibir avisos." },
  personalizada: { audience: "Para empresas con una forma de trabajar propia o que quieren decidir cada detalle.", allows: "Partir de una base sencilla y activar solo lo que elijas en cada apartado." },
};
