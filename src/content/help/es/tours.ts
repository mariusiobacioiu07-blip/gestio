import type { Tour } from "../../../features/help/types";

const deliveries = "/funcionalidades/entregas/demo";
const pickups = "/funcionalidades/recogidas/demo";
const visit = ["volver-movil", "visita-pendiente"];

/** Cada recorrido se puede hacer sin practicar nada: «Siguiente» abre lo que haga falta. */
export const tours: Tour[] = [
  {
    id: "general.web", module: "general", view: "visitante", title: "Conoce Gestio", summary: "Qué hay en la web y qué se puede probar.", href: "/",
    steps: [
      { title: "Bienvenida", text: "Gestio está en desarrollo para empresas de transporte, distribución y logística. Esta web explica qué hará y te deja probar las partes ya preparadas." },
      { title: "Funcionalidades", text: "Entregas y Recogidas tienen página y demostración. El resto está previsto, pero no desarrollado.", anchor: "funcionalidades" },
      { title: "Ayuda siempre a mano", text: "El botón «Ayuda» está en todas las pantallas. Dentro de cada demostración, las respuestas se adaptan a lo que estés viendo." },
    ],
  },
  {
    id: "configuracion.inicio", module: "configuracion", view: "config", title: "Configurar tu empresa", summary: "Te acompaña desde el primer acceso hasta tu panel.", href: "/primer-acceso",
    steps: [
      { title: "Bienvenida", text: "Configuras tu empresa una sola vez. Después podrás cambiar cualquier cosa sin empezar de nuevo.", tab: "config", phase: "bienvenida", anchor: "bienvenida" },
      { title: "Cuéntanos cómo trabajas", text: "Contesta a tu ritmo: las preguntas siguientes dependen de lo que respondas. Si trabajas solo, hay bastantes menos. Si no sabes algo, sigue adelante.", tab: "config", phase: "preguntas", anchor: "pregunta" },
      { title: "Tu propuesta", text: "Cada opción dice si sale de tus respuestas o es una sugerencia general, y se avisa de lo que Gestio aún no hace. Puedes aceptarla, cambiarla o partir de una plantilla.", tab: "config", phase: "propuesta", anchor: "propuesta" },
      { title: "Tres plantillas", text: "Son puntos de partida, no planes de pago. Mira qué incluye cada una o compáralas.", tab: "config", phase: "propuesta", anchor: "plantillas" },
      { title: "Qué quieres gestionar", text: "Debajo de cada opción se explica qué consigues. El icono de información da ejemplos y requisitos.", tab: "config", phase: "ajustes", group: "funciones", anchor: "apartado" },
      { title: "Cómo organizas el trabajo", text: "Puedes combinar rutas, vehículos, conductores, ayudantes y transportistas subcontratados. Aquí decides qué usas, no quién trabaja hoy.", tab: "config", phase: "ajustes", group: "asignacion", anchor: "apartado" },
      { title: "El resumen", text: "Comprueba qué has elegido y edita lo que quieras. Debajo puedes probar la aplicación de tu equipo.", tab: "config", phase: "resumen", anchor: "resumen" },
    ],
  },
  {
    id: "configuracion.panel", module: "configuracion", view: "empresa", title: "Conoce tu panel", summary: "Solo por lo que ha activado tu empresa.", href: "/primer-acceso",
    steps: [
      { title: "Tu empresa, hoy", text: "Ves lo que has activado y el trabajo pendiente de cada parte.", tab: "empresa", phase: "panel", open: ["opcion-inicio"], anchor: "funciones-activas" },
      { title: "Necesita tu decisión", text: "Lo que está parado hasta que decidas, con lo urgente primero. Puedes resolverlo aquí y juntar los iguales.", tab: "empresa", phase: "panel", open: ["opcion-inicio"], anchor: "bandeja" },
      { title: "Tus entregas", text: "Las cifras son filtros. Debajo está la lista del día.", tab: "empresa", phase: "panel", needs: "entregas", open: ["opcion-entregas"], anchor: "cifras" },
      { title: "Tus recogidas", text: "Órdenes, visitas e intentos se cuentan por separado.", tab: "empresa", phase: "panel", needs: "recogidas", open: ["opcion-recogidas"], anchor: "cifras" },
      { title: "Preparar el día", text: "Si se parece a otro, copia sus equipos, propone quién va a lo que está sin asignar y ordena las rutas. Lo ves antes de confirmar.", tab: "empresa", phase: "panel", open: ["opcion-asignaciones"], anchor: "preparar-dia" },
      { title: "Asignaciones de cada día", text: "Quién trabaja, con qué y dónde. Es lo único que se cambia a diario, y puedes guardar las combinaciones que repites. Si un día cambias la organización, aquí reorganizas lo ya asignado viendo antes cómo queda.", tab: "empresa", phase: "panel", open: ["opcion-asignaciones"], anchor: "jornadas" },
      { title: "El resumen del día", text: "Entregas, recogidas, rechazos, mercancía pendiente, incidencias y justificantes. Sale solo de lo registrado.", tab: "empresa", phase: "panel", open: ["opcion-resumen"], anchor: "resumen-dia" },
      { title: "El móvil de tu equipo", text: "Cada persona ve su trabajo y su historial, te organices como te organices.", tab: "trabajador", phase: "panel", anchor: "jornada" },
      { title: "Configuración permanente", text: "Cambia lo que quieras y revisa a quién afecta antes de aplicarlo. Lo ya asignado no cambia de manos.", tab: "config", phase: "panel", anchor: "categorias" },
    ],
  },
  {
    id: "entregas.empresa", module: "entregas", view: "empresa", title: "Entregas en la oficina", summary: "Ver el día, crear, resolver y comprobar envíos.", href: deliveries,
    steps: [
      { title: "El día de un vistazo", text: "Cada cifra es un filtro: púlsala para ver solo esas entregas.", tab: "empresa", open: ["opcion-entregas"], anchor: "cifras", practice: "Pulsa una cifra." },
      { title: "Buscar una entrega", text: "Busca por cliente o factura y filtra por trabajador, vehículo o fecha.", tab: "empresa", open: ["opcion-entregas"], anchor: "filtros" },
      { title: "Añadir entregas", text: "Se crean a mano o se importan. En una importación revisas los datos antes de añadirlos.", tab: "empresa", anchor: "alta" },
      { title: "Discrepancias", text: "Si dos compañeros registran cosas distintas, aquí se comparan y se decide cuál vale.", tab: "empresa", open: ["opcion-discrepancias"], anchor: "discrepancias" },
      { title: "Envíos", text: "Aquí ves si cada documento se ha enviado o ha fallado. En la demostración, los envíos son simulados.", tab: "empresa", open: ["opcion-envios"], anchor: "envios" },
    ],
  },
  {
    id: "entregas.trabajador", module: "entregas", view: "trabajador", title: "Una entrega en el móvil", summary: "De la lista de paradas a la confirmación.", href: deliveries,
    steps: [
      { title: "Tu jornada", text: "Elige de quién es el móvil. Con conductor y ayudante, cada uno tiene el suyo.", tab: "trabajador", open: ["volver-movil"], anchor: "jornada" },
      { title: "Las paradas de hoy", text: "Cada tarjeta es una tienda, aunque tenga varias facturas.", tab: "trabajador", open: ["volver-movil"], anchor: "visita-pendiente", practice: "Abre esta visita." },
      { title: "Qué hay que descargar", text: "Cuántas facturas, productos y unidades hay. Cambia de vista o abre cada producto: mirar no confirma nada.", tab: "trabajador", open: visit, anchor: "mercancia" },
      { title: "Los documentos", text: "Abre la factura, el pedido o el albarán y amplíalos con dos dedos.", tab: "trabajador", open: visit, anchor: "documentos" },
      { title: "Confirmar la descarga", text: "Cuando termines de descargar, confirma.", tab: "trabajador", open: visit, anchor: "confirmar", practice: "Pulsa para confirmar." },
      { title: "El resultado", text: "Completa, parcial, rechazada o no realizada. Las preguntas cambian según lo que elijas.", tab: "trabajador", open: [...visit, "confirmar"], anchor: "resultado" },
      { title: "Si solo falla algo", text: "En «Entrega parcial» marca lo que rechazan y pulsa «El resto está bien». Cambiar el resultado no borra las fotos ni el recuento.", tab: "trabajador", open: [...visit, "confirmar"], anchor: "resultado" },
      { title: "Las pruebas", text: "Solo se piden las que ha elegido la empresa. Encima de la firma se lee qué se firma: enséñalo. Si después lo cambias, Gestio avisa y se firma otra vez. Todo se guarda solo.", tab: "trabajador", open: [...visit, "confirmar"], anchor: "comprobantes" },
      { title: "Confirmar", text: "Se activa cuando no falta nada obligatorio. Encima verás qué queda.", tab: "trabajador", open: [...visit, "confirmar"], anchor: "guardar", practice: "Completa las pruebas y pulsa, o sigue sin hacerlo." },
      { title: "Sin cobertura", text: "Puedes simular que no hay conexión: lo que hagas se queda en el móvil hasta que vuelva.", tab: "trabajador", open: ["volver-movil"], anchor: "conexion" },
      { title: "Acabar el día", text: "Si queda algo sin registrar, verás la lista antes de cerrar. Después aparece el resumen del día, ya hecho.", tab: "trabajador", open: ["volver-movil"], anchor: "finalizar-jornada" },
    ],
  },
  {
    id: "entregas.almacen", module: "entregas", view: "almacen", title: "Lo que vuelve al almacén", summary: "Recibir la mercancía rechazada o no entregada.", href: deliveries,
    steps: [
      { title: "Resumen", text: "Qué unidades vuelven y cuáles han llegado.", tab: "almacen", anchor: "cifras-almacen" },
      { title: "Lo que vuelve en cada vehículo", text: "Lo rechazado y lo no entregado, juntos. Está de camino hasta que alguien confirma que ha llegado. Si coincide todo, basta «Ha llegado todo».", tab: "almacen", anchor: "devoluciones", practice: "Pulsa «Registrar recepción» en una." },
      { title: "No entregado", text: "Cada factura dice dónde está, quién responde de ella y qué se ha decidido. Desde aquí se programa otra entrega o se pasa a otro vehículo.", tab: "almacen", anchor: "no-entregado" },
    ],
  },
  {
    id: "recogidas.empresa", module: "recogidas", view: "empresa", title: "Recogidas en la oficina", summary: "Órdenes, pendientes, permisos y visitas.", href: pickups,
    steps: [
      { title: "Cinco cifras distintas", text: "Órdenes, visitas e intentos se cuentan por separado. Tres visitas a una tienda pueden ser de una sola orden.", tab: "empresa", anchor: "cifras" },
      { title: "Las órdenes", text: "Cada una muestra qué falta por hacer. Ábrela para ver su expediente completo.", tab: "empresa", open: ["opcion-ordenes"], anchor: "lista-ordenes" },
      { title: "Crear una orden", text: "A mano o importando un archivo. Antes de guardar ves qué condiciones se aplicarán.", tab: "empresa", anchor: "alta" },
      { title: "Pendientes", text: "Lo que no se pudo recoger espera aquí con su historial.", tab: "empresa", anchor: "opcion-pendientes", practice: "Abre Pendientes." },
      { title: "Decidir cuándo se vuelve", text: "Próxima visita, una fecha, sin fecha o esperar confirmación. No hay que escribir la orden otra vez.", tab: "empresa", open: ["opcion-pendientes"], anchor: "pendientes" },
      { title: "Permisos", text: "Cuando en la tienda aparece algo más, el trabajador lo pide y aquí se decide.", tab: "empresa", open: ["opcion-permisos"], anchor: "permisos" },
      { title: "Por revisar", text: "Registros distintos, anulaciones y diferencias del almacén. Una orden no se cierra mientras quede algo aquí.", tab: "empresa", anchor: "opcion-revisar" },
      { title: "Hacer pasar el tiempo", text: "Este mando solo existe en la demostración. Lleva a otro equipo a la tienda para que veas reaparecer lo pendiente.", tab: "empresa", anchor: "proxima-visita" },
    ],
  },
  {
    id: "recogidas.trabajador", module: "recogidas", view: "trabajador", title: "Una recogida en el móvil", summary: "Recoger, no poder recoger y pedir otra.", href: pickups,
    steps: [
      { title: "Tu jornada", text: "Elige de quién es el móvil.", tab: "trabajador", open: ["volver-movil"], anchor: "jornada" },
      { title: "Una visita por tienda", text: "Entregas y recogidas de la misma tienda van juntas, cada una con su resultado. Si hay varias recogidas, puedes guardarlas de una vez con una sola firma.", tab: "trabajador", open: ["volver-movil"], anchor: "visita-pendiente", practice: "Abre esta visita." },
      { title: "Qué hay que recoger", text: "Aquí ves el producto, la cantidad, el motivo, las condiciones y el documento de la orden. Mirarlo no registra nada.", tab: "trabajador", open: visit, anchor: "orden-movil" },
      { title: "Si no te lo pueden dar", text: "Registra el motivo. Tu tarea de hoy termina y la orden sigue abierta para otro día.", tab: "trabajador", open: visit, anchor: "no-recoger" },
      { title: "Si te lo llevas", text: "Empieza por aquí.", tab: "trabajador", open: visit, anchor: "recoger", practice: "Pulsa «Recoger»." },
      { title: "Comprobar antes de cargar", text: "Si algo obligatorio no se cumple, el móvil te dice qué hacer.", tab: "trabajador", open: [...visit, "recoger"], anchor: "comprobaciones" },
      { title: "Cuánto te llevas", text: "Indica solo lo que cargas de verdad. El resto queda pendiente en la misma orden.", tab: "trabajador", open: [...visit, "recoger"], anchor: "cantidades" },
      { title: "Firmas y pruebas", text: "Las elige la empresa. Enseña «Qué se firma» antes de pedir la firma: si después cambia, hay que firmar otra vez. Si nadie quiere firmar, se registra como excepción: nunca se inventa una firma.", tab: "trabajador", open: [...visit, "recoger"], anchor: "pruebas" },
      { title: "Guardar", text: "Al guardar tendrás el justificante para la tienda. Si era lo último, la visita se cierra sola.", tab: "trabajador", open: [...visit, "recoger"], anchor: "guardar", practice: "Completa lo que falta y guarda, o sigue sin hacerlo." },
      { title: "Algo que no estaba previsto", text: "Pide permiso desde la visita. Hasta que lo aprueben, no te lo lleves.", tab: "trabajador", open: visit, anchor: "solicitar" },
    ],
  },
  {
    id: "recogidas.almacen", module: "recogidas", view: "almacen", title: "Recibir en el almacén", summary: "De «en camino» a verificado.", href: pickups,
    steps: [
      { title: "En camino", text: "Ha salido de la tienda, pero nadie ha confirmado que haya llegado.", tab: "almacen", anchor: "en-camino", practice: "Pulsa «Escanear papel» en una orden." },
      { title: "Primero la orden", text: "Se lee la orden, en papel o en el móvil, y después cada producto. Así se sabe qué debía llegar.", tab: "almacen", anchor: "recepcion" },
      { title: "Si algo no cuadra", text: "Falta, sobra o tiene otra serie: queda como diferencia y la resuelve la oficina.", tab: "almacen", anchor: "ayuda-recogidas.recepcion" },
    ],
  },
];
