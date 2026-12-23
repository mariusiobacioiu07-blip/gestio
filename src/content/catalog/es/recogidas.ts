/** Explicaciones de las opciones de Recogidas. */
import type { PieceText, Text } from "../../../features/catalog/types";
import type { ActionId, BreachMode, ConditionId, ProfileId, ReceiptChannel, TriggerId, UnplannedMode } from "../../../features/pickups/config";
import type { ProofId } from "../../../features/pickups/types";
import { t } from "./comunes";

const same = "Al elegirla cambian solo las condiciones de recogida. Lo que comprueba el almacén se decide aparte. Después se puede retocar cada una.";
export const profiles: Record<ProfileId, Text> = {
  reparto: t("Permite recoger productos sueltos con su serie y una foto antes de cargar.", same, "Cada aparato queda identificado desde la tienda.", "Empresas de reparto que identifican cada producto.", "Comprueban la serie y hacen una foto.", "Un televisor devuelto por una tienda."),
  electro: t("Permite comprobar cada aparato a simple vista y dejar una foto antes de cargarlo.", same, "Se detectan golpes y equivocaciones sin escribir números.", "Electrodomésticos, imagen, sonido y electrónica.", "Miran que sea el modelo correcto y hacen una foto. No se les pide la serie si no la activas.", "Una lavadora que vuelve de una tienda."),
  paqueteria: t("Permite aceptar solo los paquetes que presentan su código de devolución.", same, "No se carga nada que no esté autorizado.", "Paquetería y comercio en línea.", "Piden el código a la tienda.", "Una devolución con código RET-4410."),
  muebles: t("Permite asegurar que los muebles están listos para retirar.", same, "Se evitan viajes en los que no se puede cargar.", "Muebles y colchones.", "Comprueban que está preparado y hacen una foto.", "Un sofá desmontado y embalado."),
  reparacion: t("Permite registrar los accesorios y el estado con que se recoge un equipo.", same, "El taller sabe qué ha llegado y cómo.", "Transporte de maquinaria y equipos averiados o alquilados.", "Revisan accesorios y serie, y hacen una foto.", "Una máquina de café sin su depósito."),
  pales: t("Permite recoger por cantidad, sin controlar cada pieza.", same, "Rapidez cuando solo importa cuántos vuelven.", "Distribución de bebidas y alimentación, y mercancía en palés.", "Indican cuántos se llevan.", "Cuatro palés vacíos."),
  lavanderia: t("Permite recoger sacos y confirmar el peso al llegar.", same, "La tienda no espera a que se pese la ropa.", "Transporte de ropa y textil a granel.", "Cuentan los sacos.", "Cinco sacos de mantelería."),
};
export const checks: Record<string, Text> = {
  embalaje: t("Permite aceptar un producto solo si vuelve en su embalaje original.", "El trabajador indica si lo tiene. Si es obligatorio y falta, se aplica lo que decidas en «Si no se cumple algo obligatorio».", "Evita devoluciones que la fábrica rechazaría.", "Las que devuelven producto nuevo al fabricante.", "Comprueban la caja antes de cargar.", "Un frigorífico sin su caja no se admite."),
  estado: t("Permite comprobar que el producto no tiene daños ni señales de uso.", "El trabajador compara el estado con lo que exige la orden.", "Los daños se detectan en la tienda, no en el almacén.", "Las que abonan devoluciones según su estado.", "Revisan el producto antes de cargarlo.", "Una devolución que debía estar sin estrenar."),
  accesorios: t("Permite asegurar que el producto vuelve con todas sus piezas.", "Muestra los accesorios que indica cada orden.", "No hay que volver a por un cable.", "Transporte de maquinaria y equipos con varias piezas.", "Repasan la lista de accesorios.", "Un taladro con su batería y su maletín."),
  modelo: t("Permite confirmar que se recoge el modelo correcto.", "El trabajador comprueba el modelo que indica la orden.", "Evita traer un producto parecido.", "Las que manejan muchos modelos.", "Comparan el modelo con la orden.", "Dos lavadoras casi iguales en la misma tienda."),
  serie: t("Permite relacionar cada recogida con la unidad exacta.", "Se lee la serie de los productos que la tienen y se compara con la orden.", "Sabes que vuelve el aparato vendido, no otro.", "Electrodomésticos, electrónica y maquinaria.", "Escanean la serie.", "La serie no coincide y queda registrado."),
  codigo: t("Permite recoger solo lo que la marca o el cliente han autorizado.", "Pide el código de devolución que presenta la tienda.", "Nada se carga sin autorización.", "Paquetería y devoluciones a proveedor.", "Comprueban el código.", "RET-4410 en la etiqueta."),
  foto: t("Permite conservar una imagen del producto antes de cargarlo.", "Pide una foto en el momento de recoger.", "Demuestra cómo estaba al salir de la tienda.", "Cualquiera que discuta daños.", "Hacen una foto.", "Una pantalla que ya estaba rota."),
};
export const conditionOwn = {
  customChecks: t("Permite exigir comprobaciones propias de tu actividad.", "Cada condición que añadas aparece en el móvil y puedes hacerla obligatoria, opcional o informativa.", "El control se adapta a tu producto.", "Las que tienen exigencias que no están en la lista.", "Contestan esa condición.", "«Vaciado de agua» en cafeteras."),
  productRules: t("Permite aplicar una condición distinta a determinados productos.", "Si el nombre contiene el texto que indiques, se aplica esa exigencia por encima de la general.", "Exiges más donde hace falta, sin frenar el resto.", "Las que recogen productos muy distintos.", "Ven la exigencia solo en esos productos.", "El embalaje solo se exige en televisores."),
};
export const breach: Record<BreachMode, Text> = {
  bloquear: t("Permite impedir que se cargue mercancía que no cumple lo acordado.", "El móvil no deja recoger. Se registra el motivo y la orden sigue pendiente.", "No vuelve al almacén nada que se vaya a rechazar.", "Las que devuelven a fábrica.", "Explican por qué no se recoge.", "Falta la caja y el producto se queda en la tienda."),
  autorizar: t("Permite que la oficina decida caso a caso.", "El trabajador pide permiso y espera. Sin respuesta, no hay permiso.", "Las excepciones las aprueba quien debe.", "Las que tienen a alguien atento en la oficina.", "Piden permiso desde el móvil.", "Falta el embalaje, pero se acepta por ser buen cliente."),
  incidencia: t("Permite recoger igualmente y revisar el problema después.", "Se recoge y queda una incidencia abierta en la oficina.", "No se pierde el viaje.", "Las que prefieren traer el producto en cualquier caso.", "Recogen e indican qué falta.", "Falta un cable y se reclama después."),
};
export const proofs: Record<ProofId, Text> = {
  firma_repartidor: t("Permite saber qué trabajador se hizo cargo de la mercancía.", "El trabajador firma en su móvil.", "Hay un responsable desde que sale de la tienda.", "Cualquiera.", "Firman al recoger.", "Laura firma que se lleva dos cajas."),
  firma_comercio: t("Permite obtener la conformidad de la tienda.", "La tienda firma en el móvil. Si se niega, se registra una excepción.", "Demuestras que se recogió o que se acudió.", "Las que tratan con tiendas y encargados.", "Piden la firma a la tienda.", "El encargado firma que no tenía el producto."),
  receptor: t("Permite saber quién atendió en la tienda.", "Pide el nombre de quien firma.", "Sabes a quién llamar.", "Las que visitan grandes superficies.", "Escriben el nombre.", "Atendió Pedro, de almacén."),
  foto_mercancia: t("Permite conservar una imagen de lo que se recoge.", "Pide una foto de la mercancía.", "Evita discusiones sobre el estado.", "Las que recogen producto delicado.", "Hacen una foto.", "Una vitrina con una esquina rota."),
  foto_sello: t("Permite aceptar el papel sellado por la tienda como prueba.", "Pide una foto del documento con el sello.", "Sirve donde la tienda no firma en pantalla.", "Las que trabajan con grandes superficies.", "Fotografían el papel sellado.", "El hipermercado solo sella papel."),
  observaciones: t("Permite recoger lo que la tienda quiera hacer constar.", "Añade un texto con las palabras de la tienda. Aparece en su copia.", "Las dos partes tienen la misma versión.", "Cualquiera.", "Escriben lo que dice la tienda.", "«La caja llegará el lunes»."),
};
export const receipts: Record<ReceiptChannel, Text> = {
  papel: t("Permite entregar a la tienda un justificante impreso en el momento.", "Prepara el documento para una impresora portátil.", "La tienda se queda con un papel.", "Las que visitan tiendas que archivan en papel.", "Imprimen la copia.", "El encargado grapa el justificante."),
  qr: t("Permite que la tienda se lleve su justificante sin papel ni correo.", "Muestra en el móvil un código que abre la copia.", "No hay que pedir datos a la tienda.", "Las que quieren prescindir del papel.", "Enseñan el código.", "La tienda lo escanea con su teléfono."),
  pdf: t("Permite generar una copia en un archivo que se puede guardar o reenviar.", "Crea un PDF solo con lo que la tienda debe ver.", "Sirve como documento formal.", "Las que trabajan con centrales de compra.", "Generan el archivo.", "La central pide el PDF de la devolución."),
  correo: t("Permite enviar la copia al correo de la tienda.", "Se envía al terminar, con los datos de esa visita.", "La tienda la tiene archivada sin hacer nada.", "Las que tratan con tiendas organizadas.", "Indican el correo.", "Llega al buzón de administración de la tienda."),
  whatsapp: t("Permite enviar la copia al WhatsApp de la tienda.", "Se envía al terminar, con los datos de esa visita.", "Llega al momento a quien atendió.", "Las que tratan con comercio pequeño.", "Indican el número.", "El dueño la recibe en su teléfono."),
};
export const unplanned: Record<UnplannedMode, Text> = {
  prohibido: t("Permite asegurar que solo se carga lo que estaba previsto.", "El móvil no ofrece la opción de añadir recogidas.", "Nadie se lleva nada sin orden.", "Las que tienen el espacio o el destino muy controlados.", "Solo recogen lo que aparece.", "La tienda ofrece otra avería y no se carga."),
  autorizacion: t("Permite aceptar recogidas inesperadas con el visto bueno de la oficina.", "El trabajador la pide con foto y motivo. Hasta que se aprueba, no puede cargarla.", "Se aprovecha el viaje sin perder el control.", "La mayoría de repartos con devoluciones.", "Piden permiso y siguen trabajando.", "Aparece una segunda lavadora averiada."),
  permitido: t("Permite que el trabajador decida por sí mismo en la tienda.", "Crea la orden al momento, con su nombre y el motivo.", "No hay esperas.", "Envases, palés y productos de poco valor.", "Crean la orden y la recogen.", "Hay dos palés vacíos más de lo previsto."),
};
export const followOwn = {
  warehouseApproves: t("Permite que el almacén también autorice las recogidas imprevistas.", "Las peticiones aparecen a la vez en la oficina y en el almacén. Vale la primera respuesta.", "Las respuestas llegan antes.", "Las que tienen la oficina ocupada o cerrada por la tarde.", "Reciben respuesta antes.", "El jefe de almacén sabe que hay sitio y aprueba."),
  oficina: t("Permite que una persona decida cuándo volver a cada tienda.", "La orden espera en Pendientes hasta que alguien elige.", "Se llama antes de volver y no se repite el viaje en balde.", "Las que tienen pocas recogidas o tiendas lejanas.", "Solo ven lo que la oficina ha decidido.", "Se llama y el producto estará listo el jueves."),
  automatica: t("Permite aprovechar la siguiente visita sin que nadie lo programe.", "La orden se añade sola a la próxima visita a esa tienda. Gestio no crea viajes por su cuenta.", "Lo pendiente no se olvida.", "Las que pasan a menudo por las mismas tiendas.", "La orden les vuelve a aparecer en la próxima visita.", "No estaba preparado el lunes y aparece el miércoles."),
  warnDays: t("Permite detectar las órdenes que llevan demasiado tiempo abiertas.", "Marca la orden al llegar a esos días. Con 0 se desactiva. Nunca la cancela.", "Nada se queda atascado durante meses.", "Las que esperan productos o embalajes.", "Nada: el aviso es para la oficina.", "Un lavavajillas lleva seis meses esperando su caja."),
  warnAttempts: t("Permite saber cuándo se ha ido demasiadas veces para nada.", "Marca la orden al llegar a esos intentos fallidos. Con 0 se desactiva.", "Dejas de gastar viajes inútiles.", "Las que tienen tiendas difíciles.", "Nada: el aviso es para la oficina.", "Cinco visitas sin poder recoger."),
  warnSame: t("Permite reconocer un problema que se repite siempre igual.", "Marca la orden si el mismo motivo se repite seguido. Con 0 se desactiva.", "Buscas la causa en vez de volver a probar.", "Cualquiera que reprograme a menudo.", "Nada: el aviso es para la oficina.", "Tres veces seguidas «falta el embalaje»."),
  simple: t("Permite cerrar la recepción con una sola persona.", "Quien recibe la mercancía también la da por comprobada.", "Rápido y suficiente en almacenes pequeños.", "Las que tienen una persona en el almacén.", "Reciben y verifican a la vez.", "Llegan cuatro palés y se cierran."),
  doble: t("Permite que dos personas distintas comprueben lo que llega.", "Una recibe y otra verifica. No puede ser la misma.", "Los errores se detectan antes de cerrar la orden.", "Las que manejan producto caro y tienen a dos personas o más.", "La segunda persona repite la comprobación.", "Se escanea al llegar y otra vez al ubicar."),
  verifySerial: t("Permite asegurar que llega al almacén la misma unidad que salió de la tienda.", "Hay que leer la serie al recibir los productos que la tienen.", "Se detectan cambios por el camino.", "Electrónica, electrodomésticos y maquinaria.", "En el almacén se escanea cada serie.", "Llega un terminal con otra serie y queda como diferencia."),
  transitDays: t("Permite saber si algo lleva demasiado tiempo en un vehículo.", "Avisa cuando la mercancía recogida no ha llegado en esos días. Con 0 se desactiva.", "Nada se queda olvidado en una furgoneta.", "Las que no descargan cada día.", "Nada: el aviso es para la oficina.", "Seis barriles recogidos hace cuatro días."),
};

const p = (short: string, example: string): PieceText => ({ short, example });
export const triggers: Record<TriggerId, PieceText> = {
  recogida: p("Permite actuar cuando todo se ha recogido.", "Avisar al almacén."), parcial: p("Permite actuar cuando solo se recoge una parte.", "Informar al responsable."), no_recogida: p("Permite actuar cuando no se ha podido recoger nada.", "Avisar a tráfico."),
  ausente: p("Permite actuar cuando la tienda no tiene el producto.", "Llamar a la tienda."), embalaje: p("Permite actuar cuando falta el embalaje exigido.", "Informar al tercer intento."), cerrado: p("Permite actuar cuando el comercio está cerrado.", "Avisar a tráfico."),
  danado: p("Permite actuar cuando se recoge algo con daños.", "Informar al responsable."), excepcion: p("Permite actuar cuando falta una firma o una prueba.", "Abrir una incidencia."), recibida: p("Permite actuar cuando la mercancía llega a destino.", "Archivar el expediente."),
  diferencia: p("Permite actuar cuando lo recibido no coincide.", "Abrir una incidencia."),
};
export const conditions: Record<ConditionId, PieceText> = {
  siempre: p("Permite que la regla se aplique en todos los casos.", "Cada recogida completa."), intentos: p("Permite aplicar la regla solo tras varios intentos fallidos.", "Al llegar a 3."), producto: p("Permite aplicar la regla solo a ciertos productos.", "Los que contienen «televisor»."),
};
export const actions: Record<ActionId, PieceText> = {
  archivar: p("Permite que el expediente se guarde sin que nadie lo ordene.", "Queda registrado en la actividad."), responsable: p("Permite que quien decide se entere en el momento.", "Aparece en los avisos."), trafico: p("Permite que tráfico reorganice el trabajo a tiempo.", "Aparece en los avisos."),
  almacen: p("Permite que el almacén se prepare para lo que llega.", "Aparece en los avisos."), incidencia: p("Permite que un problema no se olvide hasta resolverlo.", "Queda abierta en el panel."), informe: p("Permite tener un resumen preparado sin escribirlo.", "Queda en Actividad."),
  drive: p("Permite guardar una copia fuera de Gestio.", "Se guarda en Drive (simulado)."), erp: p("Permite que tu programa de gestión se actualice solo.", "Se envía al ERP (simulado)."),
};
