import type { Group } from "../../../features/catalog/types";

const both: Group["modules"] = ["entregas", "recogidas"];
/** Apartados de la configuración, en el orden en que conviene decidirlos. */
export const groups: Group[] = [
  {
    id: "funciones", title: "Funcionalidades", modules: both, intro: "Elige qué partes de Gestio usará tu empresa.",
    choosing: "Puedes usar las dos a la vez: comparten equipo, rutas y clientes. Tiene que quedar al menos una.",
    impact: { workers: "Conservan en su móvil lo que ya tenían asignado y todo su historial. De lo desactivado no les llegará nada nuevo.", active: "Lo pendiente de una funcionalidad desactivada sigue a la vista y se puede terminar.", future: "Lo nuevo solo se podrá crear en las activas." },
  },
  {
    id: "entrada", title: "Cómo entra el trabajo", modules: both, tip: "comun.entrada", intro: "Decide de dónde salen las operaciones que gestionará tu empresa.",
    choosing: "Puedes combinar todos los métodos que quieras. Lo que se repita se detecta y no se duplica.",
    impact: { workers: "Solo cambia para ellos si activas o quitas la creación desde su móvil.", active: "Lo que ya ha entrado se queda como está.", future: "Aparecen o desaparecen los botones de alta e importación." },
  },
  {
    id: "asignacion", title: "Organización y asignación", modules: both, tip: "comun.asignacion", intro: "Decide quién hace cada trabajo, con qué, cuándo y desde dónde.",
    choosing: "Esto es permanente: no hay que configurarlo cada día. Quién trabaja en cada jornada se decide después, en Asignaciones. Todo se puede combinar: una ruta puede llevar vehículo, conductor, ayudante, turno y almacén a la vez. Solo «Ayudantes» necesita que haya «Conductores».",
    impact: { workers: "Cambia lo que ven en «Mi jornada» y con quién la comparten.", active: "Lo que ya tiene persona, vehículo o ruta los conserva. No se reasigna nada, tampoco al activar zonas. Si quieres reorganizarlo, en Asignaciones ves antes cómo quedaría y lo confirmas.", future: "Lo nuevo se asignará con la nueva organización." },
  },
  {
    id: "control", title: "Comprobación de la mercancía", modules: ["entregas"], tip: "entregas.control", intro: "Decide con qué detalle se comprueba lo que se entrega.",
    choosing: "La forma de confirmar es una sola, porque cada entrega se cierra de una manera. Las comprobaciones por producto se pueden combinar todas.",
    impact: { workers: "Cambian los pasos antes de confirmar.", active: "Las entregas ya confirmadas no se tocan. Las pendientes pedirán lo nuevo.", future: "Todas usarán el nuevo control." },
  },
  {
    id: "pruebas", title: "Pruebas de la entrega", modules: ["entregas"], tip: "entregas.requisitos", intro: "Decide qué debe quedar demostrado según cómo termine la entrega.",
    choosing: "Puedes pedir varias pruebas a la vez, y pueden ser distintas si la entrega es completa, parcial o no se realiza.",
    impact: { workers: "No podrán confirmar sin las pruebas obligatorias.", active: "Las pendientes pedirán las nuevas pruebas. Las cerradas conservan las suyas.", future: "Todas pedirán las nuevas pruebas." },
  },
  {
    id: "condiciones", title: "Condiciones de recogida", modules: ["recogidas"], tip: "recogidas.condiciones", intro: "Decide qué debe cumplir la mercancía para poder traerla.",
    choosing: "Puedes exigir varias condiciones a la vez. El tipo de recogida y lo que pasa si algo falla son una sola elección, porque no pueden aplicarse dos respuestas distintas.",
    impact: { workers: "Cambia lo que comprueban antes de cargar.", active: "Las órdenes pendientes usarán las nuevas condiciones, salvo las que tengan las suyas.", future: "Las órdenes nuevas nacerán con ellas." },
  },
  {
    id: "justificantes", title: "Firmas y copia de la tienda", modules: ["recogidas"], tip: "recogidas.pruebas", intro: "Decide qué se firma y qué se queda la tienda.",
    choosing: "Puedes combinar firmas, fotos y formas de entregar la copia. Lo imprevisto tiene una sola norma para que nadie dude en la tienda.",
    impact: { workers: "Cambia lo que piden a la tienda y la copia que entregan.", active: "Los justificantes ya emitidos no cambian.", future: "Las próximas visitas usarán lo nuevo." },
  },
  {
    id: "seguimiento", title: "Seguimiento y almacén", modules: both, tip: "recogidas.reprogramar", intro: "Decide qué pasa con lo que no se completa y cómo se comprueba lo que llega al almacén.",
    choosing: "Dónde queda lo no entregado, quién programa la siguiente visita y cuántas personas comprueban son elecciones únicas. Lo demás se puede usar todo a la vez.",
    impact: { workers: "Puede cambiar qué hacen con lo que no entregan y cuándo les vuelve a aparecer una orden.", active: "Lo ya programado y la mercancía que ya está de vuelta se mantienen como están.", future: "Los próximos intentos y recepciones usarán lo nuevo." },
  },
  {
    id: "consulta", title: "Qué ve quien reparte", modules: both, tip: "comun.consulta", intro: "Decide qué información pueden mirar tus trabajadores desde el móvil.",
    choosing: "Puedes combinar todas. El nombre del cliente, las cantidades totales y las instrucciones se ven siempre, porque hacen falta para trabajar. Lo que exijas comprobar también se verá, aunque aquí esté quitado.",
    impact: { workers: "Cambia lo que ven al abrir una visita y sus documentos. Mirar nunca confirma ni modifica nada.", active: "Se aplica al momento a todas las visitas, también a las terminadas.", future: "Las próximas visitas usarán lo mismo." },
  },
  {
    id: "destino", title: "Documentación y envíos", modules: both, tip: "entregas.destino", intro: "Decide dónde llega la información y cómo se ordena.",
    choosing: "Puedes usar varios destinos y varias carpetas a la vez. Revisar todo, revisar solo lo que no cumpla tus condiciones o no revisar nada se excluyen entre sí.",
    impact: { workers: "Nada: siguen confirmando igual.", active: "Lo ya enviado no se reenvía.", future: "Los próximos expedientes irán a los nuevos destinos." },
  },
  {
    id: "reglas", title: "Automatizaciones de Entregas", modules: ["entregas"], tip: "entregas.reglas", intro: "Decide qué hace Gestio solo cuando ocurre algo en una entrega.",
    choosing: "Puedes tener todas las reglas que quieras, incluso varias para el mismo suceso.",
    impact: { workers: "Solo les afectan las reglas que exigen o impiden algo al confirmar.", active: "No se aplican a lo ya registrado.", future: "Se ejecutan con los próximos registros." },
  },
  {
    id: "reglas_recogidas", title: "Automatizaciones de Recogidas", modules: ["recogidas"], tip: "recogidas.reglas", intro: "Decide qué hace Gestio solo cuando ocurre algo en una recogida.",
    choosing: "Puedes tener todas las reglas que quieras, incluso varias para el mismo suceso.",
    impact: { workers: "Nada: trabajan igual.", active: "No se aplican a lo ya registrado.", future: "Se ejecutan con los próximos registros." },
  },
];
