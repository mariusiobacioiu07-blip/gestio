/** Necesidades habituales del transporte que Gestio todavía no resuelve, y qué se puede hacer mientras. */
export type Gap = { need: string; now: string; /** Funcionalidad prevista relacionada. */ planned?: string };

export const gaps = {
  ninguna: { need: "Lo que has venido a buscar", now: "Entregas y Recogidas son las únicas que funcionan. Las demás están previstas, sin fecha." },
  recogidas: { need: "Recogidas y devoluciones", now: "Es una de tus actividades y existe una funcionalidad para ella, Recogidas, pero no la has marcado. Puedes volver y añadirla." },
  control: { need: "Documento de control digital (DeCA)", now: "No se genera. En el transporte público de mercancías la ley exige que sea digital, con excepciones: sigue emitiéndolo con tu sistema actual." },
  temperatura: { need: "Control de temperatura", now: "No se registran temperaturas ni se conectan sondas. En Entregas puedes añadir un campo propio para anotarla, sin avisos." },
  peligrosa: { need: "Mercancía peligrosa (ADR)", now: "No se prepara la carta de porte ni se comprueba ningún requisito legal. Sigue con tu sistema actual." },
  retornos: { need: "Saldo de envases y palés por cliente", now: "Con Recogidas se pueden retirar por cantidad. Todavía no se lleva la cuenta de cuántos debe cada cliente." },
  existencias: { need: "Existencias y preparación en almacén", now: "El almacén puede recibir y comprobar lo que vuelve. No hay control de existencias ni preparación de pedidos.", planned: "Gestión de almacén" },
  mudanza: { need: "Inventario y presupuesto de mudanza", now: "Puedes confirmar el servicio con fotos y firma. No hay inventario por habitación ni presupuestos." },
  subcontratas: { need: "Acceso y liquidación de subcontratas", now: "Puedes darles jornadas y saber quién hizo cada servicio. No tienen un acceso propio como empresa ni se calcula lo que les debes." },
  horario: { need: "Citas y franjas horarias", now: "La hora se puede anotar en las observaciones. No hay avisos de llegada ni control de retrasos.", planned: "Gestión de rutas" },
  especial: { need: "Permisos de transportes especiales", now: "No se gestionan permisos, itinerarios autorizados ni vehículos de acompañamiento." },
  vehiculos: { need: "Revisión del vehículo transportado", now: "Se pueden hacer fotos y anotar daños. No hay un croquis para marcar dónde está cada golpe." },
} satisfies Record<string, Gap>;
export type GapId = keyof typeof gaps;
