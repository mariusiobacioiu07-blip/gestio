import type { Tip } from "../../../features/help/types";

const e = (option: string, result: string) => ({ option, result });
const s = (sector: string, text: string) => ({ sector, text });

/** Explicaciones junto a las opciones. Las que empiezan por «comun.» sirven a varios módulos. */
export const tips: Tip[] = [
  {
    id: "comun.entrada", title: "Entrada de trabajo", what: "Cómo llegan los encargos a Gestio. Puedes activar varios métodos.",
    effects: [e("Activar un método", "Aparece su botón en Empresa y puedes probar la importación."), e("Quitarlo", "Desaparece de Empresa. Lo que ya entró se conserva."), e("Correo, ERP y API", "Aquí se simulan. Todavía no hay conexiones reales.")],
    examples: [s("Electrodomésticos", "un Excel diario de la marca y alguna orden a mano."), s("Distribución de bebidas", "retirada periódica de envases, que se crea sola.")], when: "Empieza con el que ya uses y añade otros cuando los necesites.",
  },
  {
    id: "comun.asignacion", title: "Organización del trabajo", what: "Dice con qué trabaja tu empresa: personas, vehículos, rutas, zonas, turnos o sedes. Puedes combinar varias. Es permanente: no se configura cada día.",
    effects: [e("Conductores y ayudantes", "Comparten la jornada y cada uno tiene su móvil."), e("Rutas o vehículos", "Aparece su campo en Asignaciones y en los filtros del panel."), e("Zonas geográficas", "Indican qué cubre cada jornada. No cambian de manos ninguna operación."), e("Asignación automática por zona", "Es otra opción: asigna solo lo nuevo a quien cubre la zona."), e("Cambiar la organización", "Lo ya asignado sigue con su persona, su vehículo y su ruta.")],
    examples: [s("Muebles", "ruta, camión, conductor y ayudante."), s("Paquetería", "por zona, con mucho volumen.")], when: "Marca lo que ya usáis hoy. Se puede cambiar más tarde.",
  },
  {
    id: "comun.firmas", title: "Qué cubre una firma", what: "Una firma vale solo para lo que se leía al firmar: resultado, documentos, productos, cantidades, series, daños y observaciones.",
    effects: [e("Cambiar algo de esa lista", "Avisa antes. Si sigues, se quita la firma y se pide otra."), e("Una nota interna, una foto o el recuento", "No tocan la firma."), e("Una firma por documento", "Solo se anula la del documento que cambia."), e("Después de guardar", "El documento firmado no cambia. Si la oficina decide otra cosa, se guarda aparte.")],
    examples: [s("Muebles", "después de firmar rechazan una silla: el cliente firma otra vez, con una silla menos."), s("Bebidas", "se añade una foto del palé: la firma sigue valiendo.")], when: "Enseña la lista a quien firma antes de darle el móvil. Pide la firma al final.",
  },
  {
    id: "comun.consulta", title: "Mercancía y documentos", what: "Qué hay que descargar o recoger, y los papeles de la visita. Se puede mirar en cualquier momento: no confirma ni cambia nada.",
    effects: [e("Facturas, pedidos o albaranes", "La misma mercancía, agrupada por cada documento."), e("Todo", "Suma el producto que se repite y dice cuántas unidades vienen de cada factura."), e("Original importado", "El archivo que llegó de fuera."), e("Generado por Gestio", "Un comprobante, o una versión sin los datos que la empresa no enseña."), e("Ficha digital", "No hay archivo: se enseñan los datos.")],
    examples: [s("Alimentación", "11 cajas de pasta repartidas en dos facturas."), s("Subcontratas", "la factura sin precios.")], when: "La empresa decide qué se ve en Configuración, apartado «Qué ve quien reparte».",
  },
  {
    id: "comun.asignaciones", title: "Asignaciones de cada día", what: "Quién trabaja en cada jornada y con qué. Respeta la forma de organizarse que elegiste en la configuración.",
    effects: [e("Cambiar a una persona o un vehículo", "Las operaciones y sus documentos siguen en la misma jornada."), e("Solo un día o siempre", "Un cambio de un día no toca los demás."), e("Pasar trabajo", "Se mueve todo lo pendiente o una sola operación, sin duplicarla."), e("Reorganizar lo ya asignado", "Ves cómo quedaría cada operación y decides. Sin confirmar, no cambia nada."), e("Asignación habitual", "Se guarda con un nombre en este navegador y se usa otro día.")],
    examples: [s("Muebles", "hoy el ayudante es otro: se cambia solo ese campo."), s("Bebidas", "se avería un camión y su trabajo pasa a otro.")], when: "Cada día, o el día anterior, si algo cambia respecto a lo habitual.",
  },
  {
    id: "configuracion.permanente", title: "Configuración permanente", what: "Cómo trabaja tu empresa. Se mantiene todos los días hasta que alguien de la oficina la cambie.",
    effects: [e("Cambiar una opción", "Queda como borrador hasta que la revisas y la aplicas."), e("Aplicar", "Lo pendiente sigue con quien lo tenía. Los documentos y el historial se conservan."), e("Guardar con un nombre", "Puedes volver a esa configuración cuando quieras.")],
    examples: [s("Paquetería", "una configuración para Navidad y otra para el resto del año.")], when: "Cuando cambie tu forma de trabajar, no cuando cambie quién trabaja hoy.",
  },
  {
    id: "entregas.control", title: "Control de mercancía", what: "Marca el detalle que debe revisar el trabajador antes de confirmar.",
    effects: [e("Confirmación general", "Un botón por visita. Rápido, pero no dice qué producto tuvo problemas."), e("Por factura, pedido o albarán", "Se confirma cada documento por separado."), e("Contar, escanear o leer series", "Más seguridad y más tiempo en cada parada.")],
    examples: [s("Paquetería", "confirmación general."), s("Electrodomésticos", "comprobación visual y foto. La serie, solo si la necesitas.")], when: "Pide más detalle si equivocarse de producto sale caro.",
  },
  {
    id: "entregas.requisitos", title: "Pruebas de la entrega", what: "Qué debe aportar el trabajador según el resultado.",
    effects: [e("Obligatorio", "No se puede confirmar sin ello."), e("Opcional", "Aparece, pero se puede dejar vacío."), e("No", "No se muestra.")],
    examples: [s("Bebidas", "firma y foto del albarán."), s("Paquetería", "un código PIN en lugar de firma.")], when: "Haz obligatorio solo lo que vayas a consultar si hay una reclamación.",
  },
  {
    id: "entregas.destino", title: "Destino de la documentación", what: "A dónde iría la información, con qué nombre de archivo y si alguien la revisa antes.",
    effects: [e("Con revisión", "Los documentos esperan tu aprobación."), e("Con condiciones", "Sale solo lo que las cumple todas; el resto espera."), e("Sin revisión", "Se envían al sincronizar el móvil."), e("Los envíos", "Se simulan: no sale nada de tu navegador.")],
    examples: [s("Reparto", "copia a facturación y archivo por cliente."), s("Alimentación", "aviso a calidad si algo llega dañado.")], when: "Activa la revisión si los albaranes suelen llegar con errores.",
  },
  {
    id: "comun.bandeja", title: "Necesita tu decisión", what: "Todo lo que está parado hasta que alguien de la oficina decide, de entregas y recogidas, en una sola lista.",
    effects: [e("Prioridad", "«Urgente» tiene a alguien esperando o el trabajo de hoy sin hacer. «Hoy» frena algo. «Puede esperar» no."), e("Resolver", "Se decide aquí mismo. Es lo mismo que hacerlo en su apartado: no hay que repetirlo."), e("Elegir varios", "Solo se juntan los que admiten la misma decisión. Las discrepancias, los permisos y las anulaciones se miran uno a uno."), e("Avisos", "Informan, no detienen nada y no suman en el contador."), e("Dejar para otro día", "Solo lo que puede esperar. Vuelve ese día, o antes si cambia.")],
    examples: [s("Paquetería", "treinta visitas sin nadie se asignan de una vez a quien suele ir."), s("Bebidas", "se aprueban juntos los envíos que esperaban revisión.")], when: "Al empezar el día y cada vez que el contador de Inicio suba.",
  },
  {
    id: "comun.preparar", title: "Preparar el día", what: "Reutiliza la organización de un día anterior para no volver a introducirla.",
    effects: [e("Personas y vehículos", "Se copian solo para ese día. Lo que ya habías cambiado se respeta."), e("Sin asignar", "Se propone quien fue ese día a la misma tienda o, si no, quien suele ir."), e("Orden de las rutas", "Las tiendas van en el orden de aquel día. Las nuevas, al final."), e("Hasta que confirmas", "No cambia nada. Puedes quitar cualquiera de las tres partes.")],
    examples: [s("Bebidas", "el martes se prepara como el martes pasado."), s("Paquetería", "mañana se trabaja con los mismos equipos que hoy.")], when: "Al dejar listo el día siguiente, si se parece a otro.",
  },
  {
    id: "comun.resumen", title: "Resumen de la jornada", what: "Lo que se ha hecho y lo que falta, sin que nadie rellene un parte.",
    effects: [e("De dónde sale", "De lo registrado. No se puede escribir encima."), e("Si llega algo tarde", "Se actualiza solo."), e("Sin registrar", "Lo que nadie ha hecho o confirmado. No se da por entregado."), e("Descargar PDF", "El mismo resumen, para archivarlo.")],
    examples: [s("Muebles", "se ve que quedan dos mesas en el furgón."), s("Paquetería", "se compara lo hecho por cada ruta.")], when: "Durante el día para ver cómo va, y al cerrarlo.",
  },
  {
    id: "comun.pegar", title: "Pegar una lista", what: "Añade muchos productos de una vez a partir de un texto copiado.",
    effects: [e("Un producto por línea", "Entiende «3 x Silla», «Mesa, 2», «2 cajas de vasos» y columnas copiadas de una hoja de cálculo."), e("Línea dudosa", "Se marca y hay que mirarla antes de añadir."), e("Sin cantidad", "Se pone 1 y se avisa.")],
    examples: [s("Hostelería", "el cliente manda el pedido por mensaje y se pega entero.")], when: "Cuando el pedido ya está escrito en otro sitio.",
  },
  {
    id: "comun.envio-automatico", title: "Qué sale sin revisión", what: "Condiciones que debe cumplir un registro para enviarse sin que nadie lo apruebe.",
    effects: [e("Cumple todas las marcadas", "Se envía al llegar y queda escrito que salió solo."), e("Falla una", "Espera en Envíos con el motivo."), e("Ninguna marcada", "Todo sale sin revisión: equivale a enviar directamente.")],
    examples: [s("Bebidas", "solo se revisa lo parcial y lo rechazado."), s("Electrodomésticos", "además, todo lo que pase de 1.000 €.")], when: "Cuando revisar lo que ha ido bien ocupe más tiempo que resolver lo que ha ido mal.",
  },
  {
    id: "entregas.vuelta", title: "Mercancía que vuelve", what: "Lo rechazado y lo no entregado que sigue en los vehículos.",
    effects: [e("Ha llegado todo", "Recibe de una vez lo que se esperaba en ese vehículo."), e("Falta algo", "Se indica cuánto: se abre una incidencia y no se da por recibido."), e("Se queda o pasa a otro vehículo", "Cambia quién responde de ella. No se duplica ni se pierde su recorrido.")],
    examples: [s("Muebles", "una mesa no entregada se queda en el camión para mañana."), s("Alimentación", "lo rechazado vuelve siempre el mismo día.")], when: "Al descargar cada vehículo.",
  },
  {
    id: "entregas.reglas", title: "Automatizaciones", what: "Una regla dice cuándo, con qué condición y qué se hace.",
    effects: [e("Activa", "Se ejecuta cuando los datos llegan a la empresa."), e("Desactivada", "Se guarda, pero no hace nada."), e("Impedir la confirmación", "Se comprueba en el móvil, antes de confirmar.")],
    examples: [s("Muebles", "si algo llega dañado, avisar al responsable."), s("Reparto", "al acabar el día, generar un informe.")], when: "Cuando una persona haga siempre lo mismo ante la misma situación.",
  },
  {
    id: "recogidas.perfil", title: "Qué recoges", what: "Prepara las condiciones habituales de cada tipo de recogida.",
    effects: [e("Elegir un tipo", "Cambia solo las condiciones de este paso, no lo que comprueba el almacén. Puedes retocarlas una a una."), e("Residuos", "No está incluido: necesita documentación propia.")],
    examples: [s("Electrodomésticos", "revisión visual y foto."), s("Maquinaria", "accesorios y estado del equipo."), s("Bebidas", "envases vacíos, por cantidad.")], when: "Al empezar, antes de tocar las condiciones.",
  },
  {
    id: "recogidas.condiciones", title: "Condiciones de recogida", what: "Lo que el trabajador comprueba antes de cargar. Se aplica a toda la empresa, salvo que un producto o una orden digan otra cosa.",
    effects: [e("Obligatorio", "Si no se cumple, se aplica lo que hayas elegido más abajo: bloquear, pedir permiso o abrir una incidencia."), e("Opcional", "Se puede contestar, pero no detiene la recogida."), e("Informativo", "Solo se muestra."), e("No", "No aparece.")],
    examples: [s("Electrodomésticos", "embalaje original solo en los productos nuevos."), s("Maquinaria", "vaciado de agua obligatorio.")], when: "Haz obligatorio lo que haría que el destino rechazara la mercancía.",
  },
  {
    id: "recogidas.incumplimiento", title: "Si no se cumple algo obligatorio", what: "Qué ocurre cuando falta una condición obligatoria.",
    effects: [e("Impedir la recogida", "No se recoge. Se registra el motivo y la orden sigue pendiente."), e("Pedir autorización", "Alguien decide antes de cargar. Sin respuesta, no hay permiso."), e("Recoger con incidencia", "Se recoge y la oficina lo revisa después.")],
    examples: [s("Devoluciones a fábrica", "bloquear si falta el embalaje."), s("Reparación", "recoger con incidencia si falta un cable.")], when: "Bloquea si volver con el producto sería peor que dejarlo.",
  },
  {
    id: "recogidas.pruebas", title: "Firmas y pruebas", what: "Qué se pide a cada parte. Puede ser distinto si se recoge y si no.",
    effects: [e("Obligatorio", "Hace falta para guardar. Si la tienda se niega, se registra una excepción con su motivo."), e("Opcional", "Se ofrece sin exigirlo."), e("Papel sellado", "Una foto del documento con el sello de la tienda.")],
    examples: [s("Grandes superficies", "sello y nombre del encargado."), s("Tiendas pequeñas", "firma en pantalla.")], when: "Pide también una prueba cuando no se recoge: demuestra que se acudió.",
  },
  {
    id: "recogidas.copia", title: "Copia de la tienda", what: "Cómo se queda la tienda con su justificante.",
    effects: [e("Varios canales", "El trabajador puede usar cualquiera de los elegidos."), e("Ninguno", "Solo queda el expediente interno."), e("En la demostración", "Impresión, QR, PDF y envíos se simulan."), e("Contenido", "Nunca incluye notas internas.")],
    examples: [s("Reparto", "papel impreso en ruta."), s("Paquetería", "un código QR en la pantalla.")], when: "Elige lo que la tienda te pida hoy.",
  },
  {
    id: "recogidas.imprevistas", title: "Recogidas imprevistas", what: "En la tienda aparece algo que no estaba en la lista.",
    effects: [e("Prohibidas", "El móvil no ofrece la opción."), e("Con autorización", "El trabajador la pide y espera. El silencio no es un permiso."), e("Permitidas", "La orden se crea al momento, con el nombre de quien la añadió."), e("Aprobar", "Da permiso, pero no significa que se haya recogido.")],
    examples: [s("Electrodomésticos", "una segunda avería: con autorización."), s("Palés", "envases vacíos: permitidas.")], when: "Con autorización es lo más prudente si cargar algo de más tiene coste.",
  },
  {
    id: "recogidas.reprogramar", title: "Volver a recoger", what: "Qué pasa con una orden después de un intento fallido. Conserva su número y no se escribe otra vez.",
    effects: [e("Decide la oficina", "Espera en Pendientes hasta que alguien elija."), e("Próxima visita automática", "Se añade sola a la siguiente visita a esa tienda."), e("Fecha concreta", "Nunca se adelanta a la primera fecha posible."), e("Sin fecha o en espera", "No entra en ninguna visita.")],
    examples: [s("Reparto semanal", "próxima visita: ya se va a pasar."), s("Muebles", "fecha concreta, acordada con la tienda.")], when: "Usa la automática si visitas las tiendas a menudo. Gestio no crea viajes por su cuenta.",
  },
  {
    id: "recogidas.avisos", title: "Avisos de órdenes atascadas", what: "Señalan lo que lleva demasiado tiempo o falla siempre por lo mismo.",
    effects: [e("Con un número", "La orden aparece marcada al llegar a él."), e("Con 0", "Ese aviso se desactiva."), e("Siempre", "Ningún aviso cancela ni pausa la orden.")],
    examples: [s("Electrodomésticos", "tres veces «no preparado»: toca llamar a la tienda.")], when: "Ponlos algo por encima de lo que tardáis normalmente.",
  },
  {
    id: "recogidas.recepcion", title: "Recepción y control", what: "Recoger no es recibir. La mercancía está en tránsito hasta que llega y alguien la comprueba.",
    effects: [e("Control simple", "Quien recibe también verifica."), e("Doble control", "Verifica otra persona."), e("Exigir la serie", "La lee el almacén en cada producto que la tenga. No depende de lo que se pida al repartidor."), e("Diferencias", "Lo que falta, sobra o no coincide lo resuelve la oficina con un motivo.")],
    examples: [s("Informática", "doble control y serie."), s("Palés", "control simple, por cantidad.")], when: "Usa el doble control solo si hay dos personas: con una, las órdenes no se podrían cerrar.",
  },
  {
    id: "recogidas.envios", title: "Expediente y copia", what: "El expediente interno va a la empresa. La copia de la tienda es otro documento.",
    effects: [e("Expediente interno", "Incluye notas, historial e incidencias."), e("Copia de la tienda", "Solo lo que la tienda debe ver."), e("Si un envío falla", "Se reintenta sin duplicarlo."), e("En la demostración", "No se envía nada de verdad.")],
    examples: [s("Reparto", "expediente a administración y copia impresa a la tienda.")], when: "Activa la revisión si quieres comprobar el expediente antes de enviarlo.",
  },
  {
    id: "recogidas.reglas", title: "Reglas de Recogidas", what: "Una regla dice cuándo, con qué condición y qué se hace.",
    effects: [e("Activa", "Se ejecuta cuando los datos llegan a la empresa."), e("Desactivada", "Se guarda, pero no hace nada."), e("Límite", "Ninguna regla puede anular una orden.")],
    examples: [s("Reparto", "al tercer intento fallido, avisar al responsable.")], when: "Cuando una persona haga siempre lo mismo ante la misma situación.",
  },
  {
    id: "recogidas.discrepancias", title: "Registros distintos", what: "Dos móviles han contado cosas diferentes sobre el mismo intento.",
    effects: [e("Mientras se decide", "Las unidades en duda no se cuentan como recogidas ni se pueden cerrar."), e("Al elegir un registro", "Ese es el que vale. El otro queda en el historial.")],
    examples: [s("Reparto en pareja", "uno dice tres unidades y el otro dos.")], when: "Pregunta a los dos y mira las fotos antes de decidir.",
  },
  {
    id: "recogidas.anulacion", title: "Anular una orden", what: "Una orden solo se anula si alguien lo pide y la oficina lo valida.",
    effects: [e("Al registrar la petición", "La orden se pausa."), e("Validar", "Se anula lo que sigue en la tienda."), e("Rechazar", "La orden sigue como antes."), e("Lo que está en camino", "No se anula: tiene que recibirse o devolverse.")],
    examples: [s("Electrodomésticos", "la tienda ha vendido el producto que iba a devolver.")], when: "Solo con una petición clara. Que la tienda no conteste no es una petición.",
  },
];
