# Auditoría de simplificación: reducir el trabajo de toda la empresa

> **Estado (24-12-2026).** Los apartados 1 a 11 y los anexos A y B son la auditoría original del 23-12-2026 y describen la
> aplicación **antes** de los cambios. El [apartado 0](#0-resultado-después-de-aplicar-las-mejoras) recoge lo que se ha hecho después y lo que
> se ha medido. El repositorio es público: no escribir aquí datos de clientes.

## 0. Resultado después de aplicar las mejoras

### Conclusión

1. **Mejora mucho la excepción y la oficina.** Una entrega de 30 productos con uno mal pasa de 130 pulsaciones a 12. Con 292
   decisiones pendientes, la oficina resuelve 282 con 30 pulsaciones; las otras 10 son permisos y se deciden una a una.
2. **El día sin problemas del repartidor baja de 77 pulsaciones a 60** (22 % menos), mejor que las 64 estimadas. Se ahorra en recoger
   varias órdenes juntas, en no pulsar «Terminar visita» y en no volver atrás. **No se ha quitado ninguna comprobación:** las 28 pruebas
   pasan a 26 porque tres firmas iguales del conductor son ahora una, que dice qué órdenes cubre.
3. **Tres tareas cuestan más, a propósito:** cerrar una incidencia (ahora pide cómo se resolvió), finalizar la jornada con
   trabajo pendiente (ahora avisa) y asignar una sola visita (ahora se confirma).
4. **Nada de esto demuestra la capacidad de un servicio real.** La empresa grande se simula entera en un navegador: sin servidor,
   sin red y sin personas trabajando a la vez.

### Pulsaciones, antes y después

Las dos columnas están **medidas** con el mismo programa y las mismas reglas del apartado 2.

| Proceso | Antes | Después | Observaciones |
|---|---|---|---|
| Entrega de 30 productos × 4 unidades, 1 mal (Z04) | 130 | **12** | «El resto está bien» |
| Entrega de 30 productos × 1 unidad, 1 mal (Z02) | 40 | **12** | |
| 3 facturas juntas, 9 productos, 1 unidad mal (T08) | 42 | **12** | |
| 1 factura de 3 productos, 1 unidad mal (T07) | 21 | **12** | |
| Cliente ausente (T10) | 6, 1 campo | **6, sin teclear** | Frases frecuentes |
| Ver qué necesita atención (C01) | 15, 13 vistas | **0, 1 vista** | Al entrar en el panel |
| Pasar 3 visitas a otra ruta (C07) | 19 | **10** | «Elegir varias» |
| Reprogramar una recogida fallida (C17) | 3 | **2** | Desde la bandeja |
| Aprobar un permiso de la calle (C20) | 2 | **1** | Desde la bandeja |
| Volver a entregar algo no entregado | No se podía | **2** | Con la misma factura |
| Volver a entregar 4 a la vez | No se podía | **3** | |
| Importar un Excel la segunda vez (C03) | 8 | **5** | Recuerda la columna |
| Recibir recogidas sin diferencias (A03) | 13 | **3** | «Ha llegado todo», un toque por vehículo |
| Recibir lo que vuelve del reparto (A02) | 5 para 5 líneas | **2** para 9 líneas | No es la misma carga: ahora incluye lo no entregado |
| 2.º registro del ayudante en una recogida (K02) | 7, 1 campo | **7, sin teclear** | El escáner ya funciona |
| Jornada entera sin problemas (J01) | 77 | **60** | 5 visitas y 6 recogidas. Confirmaciones: de 16 a 9 |
| La misma con la plantilla Esencial (J02) | 25 | **16** | 3 visitas, dos ya hechas |
| Tres recogidas en la misma tienda (R02) | 20 | **11** | Una firma y un guardado |
| Crear una entrega de 30 productos (C05) | 97, 61 campos | **9**, 2 campos | Pegando la lista. Si solo está en papel, hay que teclearla |
| Crear una entrega de 3 productos (C04) | 16, 7 campos | **9**, 2 campos | Pegando la lista |
| Añadir una visita futura (C19) | 8 | **6** | Quien suele ir viene propuesto |
| Preparar el día con 30 visitas sin asignar | 61 (estimado) | **3** | Empresa grande. Por la bandeja son 5 |
| Ver el resultado del día | No existía | **1** | Se calcula solo |
| Posponer un aviso | No se podía | **3** | |
| 3 facturas con una firma por documento | No se podía elegir | **9** | Solo si la empresa la exige. Con firma conjunta, 7 |
| Entrega completa con atajos (T06) | 7 | **7** | Igual |
| Asignar la visita que no tiene nadie (C11) | 3 | **4** | Un paso más: confirmar |
| Cerrar una incidencia (C13) | 2 | **4**, 1 campo | Explica cómo se resolvió |
| Finalizar jornada con pendientes (T12) | 1 | **2** | Dice qué falta |

Los demás procesos del anexo A se han repetido y dan las mismas pulsaciones que antes.

### Empresa con 100 repartidores, 100 vehículos, 1.000 facturas y 200 recogidas

Datos inventados que se cargan desde «Reiniciar», «Probar con una empresa grande». «Antes» es una **estimación**: las pulsaciones por
unidad del anexo A multiplicadas por la cantidad. «Después» está **medido**.

| Trabajo | Antes (estimado) | Después (medido) |
|---|---|---|
| Asignar 30 visitas a quien suele ir a cada cliente | 61 | 5 |
| Programar 80 recogidas sin visita | 82 | 5 |
| Aprobar 50 envíos | 51 | 5 |
| Reintentar 26 envíos con error | 27 | 5 |
| Pasar de fecha 20 entregas de días anteriores | 80 o más | 5 |
| Volver a entregar 76 no entregadas | No se podía | 5 |
| Importar 1.000 facturas y asignarlas a quien suele ir | 8, y asignar aparte | 9, todo incluido |
| Repartir el trabajo de una baja entre varias rutas | Una visita cada vez | 6 |

| Qué se ha revisado | Qué fallaba con este tamaño | Qué se ha hecho |
|---|---|---|
| Importación masiva | El lote se revisaba entero, sin prioridad, y se asignaba después | Primero lo dudoso y lo repetido, elegir día y asignar a quien suele ir |
| Asignaciones habituales | Solo había combinaciones guardadas | Propuesta según las visitas anteriores de cada cliente. Siempre se confirma |
| Preparación de jornadas | 100 jornadas sin buscador ni filtro | Buscador, filtro «Sin personas» y páginas |
| Cambios de última hora | Todo o una | Todo, varias elegidas o una |
| Reasignaciones masivas | Una a una | «Repartir su trabajo entre varias jornadas», con vista previa |
| Recogidas pendientes y reintentos | Una a una | Conjunta, con quien suele ir a cada tienda |
| Recepción de mercancía | Línea a línea | Por vehículo, con «Ha llegado todo». Buscador de vehículos |
| Gestión documental | Listas de miles de archivos | Buscador y carpetas que se cargan al abrirlas |
| Cierre y comprobación de jornadas | Sin aviso de lo pendiente | El móvil dice qué falta y la oficina lo recibe en la bandeja |
| Resolución de excepciones | 13 vistas | Una bandeja con prioridad, filtros y resolución conjunta |

**Rapidez, medida en el ordenador de pruebas** (Chromium, 428 × 926). Un móvil real será más lento.

| Operación | Tiempo |
|---|---|
| Reunir la bandeja completa | 3 ms |
| Importar 1.000 facturas | 0,1 a 0,3 s |
| Asignar 30 visitas | 11 a 38 ms |
| Abrir cada apartado del panel | 0,1 a 0,6 s |
| Almacén | De 8.015 elementos en pantalla a 3.033 |

**Dos defectos encontrados al medir, ya corregidos:** el almacén juntaba la carga de todos los conductores si la empresa no se
organiza por vehículos, y programar 80 recogidas creaba 80 visitas sin asignar, que era cambiar un trabajo por otro.

### Qué se ha hecho de cada propuesta

| Estado | Mejoras |
|---|---|
| Hecho | M0 (F1–F9), M1, M2, M3, M5, M6, M9, M10, M17. Posponer avisos (apartado 7) |
| Hecho de otra forma | M12: «Preparar el día» copia de otra jornada equipos, asignaciones y orden, con vista previa |
| En parte | M4: en la bandeja y en Asignaciones, no en el listado de Entregas · M7: recuerda la columna y propone quién va, no el remitente · M8: sugiere productos ya usados y acepta listas pegadas; falta repetir la última entrega · M16: recuerda quién decide en ese navegador; la identidad real exige cuentas |
| Sin hacer, y no se recomienda | M11, M13 y M15 (motivos debajo) |
| Sin hacer, puede esperar | M14 (una sola vista para el autónomo) y M18 (ordenar arrastrando) |

### Revisión de otras acciones repetitivas

| Quién | Acción | Decisión |
|---|---|---|
| Trabajador | Buscar la siguiente recogida de la tienda | **Hecho:** «Siguiente recogida» o «Siguiente: confirmar la entrega» |
| Trabajador | Contar al terminar el día qué ha hecho | **Hecho:** el resumen se calcula |
| Trabajador | El ayudante firma lo mismo que su compañero (M11) | **No.** Sería una segunda prueba sin que nadie mire |
| Trabajador | Escanear código y serie del mismo producto (M15) | **No.** Ya decide la empresa si pide una cosa, otra o las dos |
| Administración | Elegir quién va al crear una entrega o una visita | **Hecho:** viene propuesto quien suele ir. Antes quedaba sin asignar y daba trabajo después |
| Administración | Explicar cómo se cerró una incidencia | **Se mantiene a mano.** Una frase hecha se elegiría sin leer |
| Administración | Aprobar permisos o elegir entre dos registros | **Nunca se automatiza** |
| Empresario | Reunir los resultados | **Hecho:** «Resumen del día», con PDF |
| Empresario | Preguntas de una respuesta que avancen solas (M13) | **No.** Se hace una vez y saltaría la explicación de cada opción |
| Almacén | Confirmar lo que ha llegado | Ya era un toque por vehículo. **Sin cambios:** quitarlo sería dar por recibido lo que nadie ha visto |
| Almacén | Segunda comprobación | **Sin cambios.** Su valor es que la haga otra persona |

### «Repetir la última entrega»: descartada por ahora

Decisión del propietario (24-12-2026). No se ha implementado nada. Se conserva el análisis por si se retoma.

**Para qué serviría.** Para clientes que piden casi lo mismo cada semana y cuyo pedido no llega en un archivo. Se elegiría el cliente y
se copiarían los productos de su última entrega. Quedarían por escribir el número de factura y las cantidades que cambien.

**Cuánto ahorra.** Poco sobre lo que ya hay: pegar una lista son 9 pulsaciones y repetir serían unas 8 (**estimado**). La ventaja real es no
necesitar la lista a mano. No sirve a quien importa sus facturas. **El riesgo** es enviar las cantidades de la semana pasada.

**Cómo se evitarían las duplicidades:**

1. No es una segunda copia de la entrega: es un formulario nuevo con los productos escritos. **Nunca copia** número de factura, pedido, albarán,
   fecha, series, lotes, precios, fotos, firmas ni resultado.
2. El número de factura queda vacío y es obligatorio. Gestio ya rechaza uno que exista.
3. Si lo último **no se entregó o se entregó en parte**, no se ofrece repetir: se ofrece «Volver a entregar» esa misma factura. Es el caso más
   peligroso, porque la mercancía ya está en el vehículo o en el almacén y se cargaría dos veces.
4. Si el cliente ya tiene una entrega ese día, se enseña y hay que confirmar que es otra.
5. Las cantidades copiadas se marcan «de la última vez» y hay que revisarlas antes de crear.
6. Al crear se vacía el formulario, y pulsar dos veces crea una sola. Con varias oficinas a la vez, la clave única debe estar en el servidor.
7. Queda escrito de qué entrega se copió.

**Recomendación:** esperar. Solo compensa si una empresa real confirma que crea a mano entregas repetidas.

## 1. Conclusión

1. **Lo normal ya es corto. Lo que cuesta es la excepción.** Confirmar entera una entrega de 30 productos son 7
   pulsaciones. Si falla **una** unidad de **un** producto, son **130** (30 productos de 4 unidades) o 40 (de 1 unidad).
   Es el mayor exceso de trabajo encontrado y tiene arreglo sin perder control.
2. **Hay fallos que obligan a trabajar fuera de Gestio.** Una entrega fallida no se puede volver a entregar, lo no
   entregado no se puede recibir en almacén y un número de serie no se puede teclear. Van antes que cualquier mejora:
   ahorrar pulsaciones en un proceso que no se puede terminar no sirve.
3. **La oficina tiene que buscar los problemas.** Están repartidos en 13 vistas y el inicio no enseña casi ninguno. La bandeja
   única que pides está justificada.
4. **La reducción en una jornada sin problemas es modesta:** de 77 pulsaciones a unas 64 en una ruta de 5 visitas y 6
   recogidas. Quien espere reducir a la mitad el día normal del repartidor se equivoca: 28 de esas 77 son fotos,
   firmas y lecturas que exige la propia empresa.
5. **No hay ninguna cifra de tiempo.** Se han contado pulsaciones, no minutos, y nadie de una empresa real ha usado Gestio.

## 2. Cómo se ha medido

Un programa ha recorrido **64 procesos** en el navegador, sobre la aplicación compilada y con sus datos de ejemplo. Los del
trabajador, a 428 × 926 (iPhone grande). Los de oficina y almacén, a 1440 × 900 y también en móvil: las
pulsaciones coinciden en los dos tamaños. Resultados completos en el [anexo A](#anexo-a-mediciones).

| Medida | Cómo se cuenta |
|---|---|
| Pulsación | Cada toque o clic. Una lista desplegable cuenta 2: abrir y elegir. Entrar en un campo de texto, 1 |
| Escritura | Campos en los que hay que teclear, y caracteres. Van aparte de las pulsaciones |
| Pantalla | Vista o ventana distinta, contando la primera |
| Confirmación | Pulsación que guarda o decide algo |
| Prueba | Foto, firma o lectura |
| Desplazamiento | Lo que hay que mover la página para llegar al siguiente control, en alturas de pantalla |

**Qué es cada cifra.** «Actual» está **medido**. «Después» es una **estimación**: se cuentan los pasos del proceso
propuesto ([anexo B](#anexo-b-cómo-salen-las-estimaciones)) y habrá que medirlo cuando exista. El resto son valoraciones.

**Límites.**

- La cámara, la firma y el escáner son simulados: cuentan 1 pulsación y en la calle cuestan más.
- Se mide el camino correcto más corto, sin dudas ni errores. Una persona nueva hará más.
- El desplazamiento es un mínimo: no incluye bajar para leer.
- La demostración tiene 15 paradas, no 300. Con más volumen empeoran las búsquedas y todo lo que va de uno en uno.
- **Los perfiles no existen todavía en la aplicación.** Empresario, administrador, oficina y encargado comparten el
  mismo panel, sin permisos ni acceso propio. El transportista subcontratado usa la aplicación del repartidor.
- La importación es simulada: no se abre ningún archivo.
- De **Incidencias** no hay ningún trabajo empezado como módulo. Se ha auditado lo que existe dentro de Entregas y Recogidas.

## 3. Fallos que impiden trabajar (antes que las mejoras)

Comprobados todos en el navegador. **No se han corregido:** has pedido no tocar la aplicación. Están también en la versión
publicada.

| Código | Qué ocurre | Consecuencia | Gravedad |
|---|---|---|---|
| **F1** | En una recogida con serie obligatoria y conocida, al teclear la **primera letra** la pantalla decide que la serie no coincide y quita el campo. Solo deja «No se ha podido recoger» o volver sin guardar | Con el código roto o ilegible no se puede recoger. Solo funciona el escáner | Alta |
| **F2** | Una entrega «No realizada» no se puede volver a entregar. La oficina puede cambiarle la fecha y aparece mañana en el móvil, pero **sin botón para confirmarla** | Hay que crear otra entrega a mano con otro número de factura, porque el mismo se rechaza por repetido | Alta |
| **F3** | «No entregado: vuelve en el vehículo» es una lista sin ninguna acción | El almacén no puede registrar que esa mercancía ha llegado. Se pierde su rastro | Alta |
| **F4** | «Terminar visita» con facturas sin registrar no avisa de ellas (solo de las recogidas) y quita el botón de confirmar | La entrega queda «En reparto». Se recupera si la oficina le cambia la fecha a mañana, pero nadie recibe un aviso | Alta |
| **F5** | En el panel integrado, el móvil no tiene «Finalizar jornada» | La jornada no se cierra y la regla «Al finalizar la jornada, generar informe» no se ejecuta nunca | Media |
| **F6** | Cambiar el resultado, o volver atrás a mitad de un registro, borra fotos, firma, receptor y recuento sin avisar | Se repite todo. Es justo lo que pasa al descubrir tarde un producto dañado | Media |
| **F7** | «Finalizar jornada» (demostración de Entregas) cierra con 5 paradas pendientes sin decir cuáles ni preguntar | La oficina lo descubre después | Media |
| **F8** | En el segundo registro de una recogida (ayudante), el escáner de series está desactivado y solo queda teclear: choca con F1 | El ayudante no puede aportar su registro | Media |
| **F9** | «Resolver» una incidencia no pide motivo ni solución | Se cierra sin rastro. **Aquí conviene añadir un paso, no quitarlo** | Media |

## 4. Configuración inicial frente a trabajo diario

| | Se hace | Pulsaciones medidas | Valoración |
|---|---|---|---|
| Primer acceso con preguntas, empresa con empleados | Una vez | 49 (22 preguntas) | Aceptable: es una sola vez y se puede terminar antes |
| Primer acceso con preguntas, autónomo | Una vez | 33 (14 preguntas) | Aceptable |
| Primer acceso con plantilla | Una vez | 4 | Bien |
| Cambiar una opción permanente | De vez en cuando | 6 | Bien |
| Reorganizar lo asignado tras un cambio | De vez en cuando | 3, con vista previa | Bien. **No tocar** |
| Jornada de una ruta: 5 visitas, 6 recogidas | **Cada día y cada ruta** | 77 | Donde se multiplica cualquier mejora |
| Buscar qué necesita atención | **Cada día, varias veces** | 15, en 13 vistas | Prioritario |

**El esfuerzo debe ir a lo diario.** Recortar el cuestionario ahorra pulsaciones una vez en la vida de cada cliente.

## 5. Principales hallazgos

**Trabajo que Gestio obliga a hacer sin necesidad**

- En «Entrega parcial» desaparece el botón «Confirmar todos» y hay que contar cada unidad de los productos que están bien.
- Los productos con control de estado, código o serie no tienen acción conjunta: 9 productos son 34 pulsaciones.
- La oficina mueve entregas de una en una: pasar 3 visitas a otra ruta son 19 pulsaciones. No hay selección múltiple en ningún listado.
- El almacén empieza el recuento en 0 aunque Gestio sabe cuánto viene, y recibe las devoluciones línea a línea.
- Tres facturas confirmadas una a una son 19 pulsaciones; juntas, 7. El botón conjunto existe, pero está al final de la pantalla.

**Información que se repite o que Gestio ya conoce**

- El nombre del receptor se teclea en cada confirmación, aunque sea la misma persona de siempre.
- El conductor firma en cada recogida de la misma tienda, aunque la aplicación sabe quién es.
- «Quién decide» y «Quién recibe» se eligen a mano porque no hay acceso propio.
- «Cliente ausente» obliga a escribir una observación que repite el motivo elegido (plantilla Profesional).
- La columna de la factura se vuelve a indicar en cada Excel.
- La plantilla Profesional pide foto del albarán firmado **y** firma en pantalla **y** nombre: tres pruebas de lo mismo. Es decisión
  de cada empresa, pero debería explicarse.

**Trabajo que pasa a otro empleado sin que nadie lo vea**

| Origen | Quién lo acaba haciendo |
|---|---|
| Lo importado de un cliente nuevo entra sin asignar | La oficina, en otra pantalla |
| Cada registro correcto espera «Aprobar y enviar» (Profesional) | La oficina, uno por uno: 3 facturas, 3 aprobaciones |
| Entrega fallida que no se puede repetir (F2) | La oficina, creándola otra vez |
| Mercancía no entregada sin recepción (F3) | El almacén, con papel o memoria |
| Jornada sin cierre (F5) y visitas cerradas a medias (F4) | La oficina, llamando al conductor |

**Lo que ya funciona y no hay que tocar:** consultar la jornada (0 pulsaciones), una entrega completa con atajos (7), usar una
asignación habitual (2), pasar una ruta entera (5), aprobar un permiso (2), el aviso de facturas repetidas y la vista previa al reorganizar.

## 6. Mejoras propuestas

| Código | Mejora | Qué hace | Prioridad |
|---|---|---|---|
| **M0** | Corregir F1–F9 | Ver el apartado 3 | **1** |
| **M1** | Confirmar por excepciones | Se marca solo el producto con problema. «El resto está bien» confirma los demás de una vez. Las lecturas y fotos obligatorias se mantienen | **1** |
| **M2** | Bandeja «Necesita tu decisión» | Todo lo que espera a una persona, en el inicio y resuelto desde ahí (apartado 7) | **1** |
| **M3** | «Ha llegado todo» en almacén | Enseña lo esperado y se confirma con una acción expresa. Si falta algo, se marca solo eso | **1** |
| **M4** | Selección múltiple | Marcar varias entregas o visitas y asignar o cambiar de fecha, con vista previa | **2** |
| **M5** | Recoger varias órdenes juntas | Una pantalla por tienda: series y fotos por producto, una sola firma y un solo guardado | **2** |
| **M6** | Terminar la visita al guardar lo último | Un botón: «Guardar y terminar visita». Vuelve directamente a la jornada | **2** |
| **M7** | Importar sin repetir | Recuerda columnas y remitente. La asignación se decide en la misma revisión, con propuesta | **2** |
| **M8** | Crear entregas con menos escritura | Repetir la última del cliente, pegar una lista y buscar en productos ya usados | **2** |
| **M9** | Envíos por excepción | Si la empresa lo activa, lo correcto sale solo y se retiene lo que tenga rechazos, daños o pruebas que faltan | **2** |
| **M10** | Sugerencias en vez de teclear | Receptores habituales y frases hechas. Siempre lo elige la persona | **2** |
| **M11** | «Confirmo lo mismo» del ayudante | Firma con su nombre lo que registró su compañero, o indica qué fue distinto | **3** |
| **M12** | Asignación habitual por día | «Hoy es sábado: ¿usar Sábados?». Nunca se aplica sola | **3** |
| **M13** | Primer acceso más corto | Las preguntas de una sola respuesta avanzan solas, con «Anterior» siempre a la vista | **3** |
| **M14** | Una sola vista para el autónomo | Crear, hacer y revisar sin cambiar entre «Panel» y «Trabajador» | **2** |
| **M15** | No leer dos veces lo mismo | Si se lee la serie, no se pide también el código de barras. Comprobaciones a la vista con acción conjunta | **3** |
| **M16** | La identidad sale del acceso | «Quién decide» y «Quién recibe» se rellenan solos | **3**, exige cuentas reales |
| **M17** | Cierre del día | Resumen por ruta: hecho, pendiente, diferencias y documentos. Se cierra lo limpio de una vez y queda lo que falta | **2** |
| **M18** | Ordenar arrastrando | Mover una parada con un gesto, manteniendo los botones por accesibilidad | **3** |

Prioridad: **1**, bloquea o cuesta mucho cada día · **2**, frecuente · **3**, útil y puede esperar.

### El caso de los 30 productos

| | Hoy (medido) | Con M1 (estimado) |
|---|---|---|
| Todo correcto | 7 | 7 |
| 1 producto mal, 1 unidad de cada | 40 | 12 |
| 1 producto mal, 4 unidades de cada | 130 | 12 |

1. Se abre la entrega y se toca «Hay un problema» en el producto afectado.
2. Se indica cuántas unidades, el motivo y la foto si la empresa la exige.
3. «Los otros 29 están bien» los confirma con una acción expresa. Queda escrito que se confirmaron **en conjunto**, quién y cuándo.
4. Firma, receptor y guardar.

**Riesgo real:** una confirmación conjunta comprueba menos que contar. Por eso la empresa debe poder exigir recuento individual
en todos los productos o en los que elija, y el registro nunca dirá «contado» si no se contó.

## 7. Bandeja central

Hoy el inicio enseña dos cifras (entregas por hacer y órdenes abiertas) y avisa de las visitas sin asignar. **No** enseña discrepancias,
permisos, diferencias, envíos con error, entregas fallidas ni incidencias.

Tres niveles que no se mezclan:

- **Información:** cifras de hoy. No pide nada y no lleva número rojo.
- **Aviso:** puede acabar en problema. Se puede posponer con fecha.
- **Necesita tu decisión:** algo está parado hasta que una persona decide. Solo esto suma en el contador.

| Asunto | Nivel | Se resuelve desde la bandeja | Dato |
|---|---|---|---|
| Visita sin asignar | Decisión | Elegir ruta | Ya existe |
| Permiso pedido desde la calle | Decisión, **el primero: hay alguien esperando** | Aprobar, rechazar o preguntar | Ya existe |
| Registros distintos entre dos personas | Decisión | Comparar y elegir, con motivo | Ya existe |
| Diferencia de recepción | Decisión | Elegir qué pasó, con motivo | Ya existe |
| Petición de anulación | Decisión | Validar o rechazar, con motivo | Ya existe |
| Recogida sin fecha | Decisión | Aceptar la visita propuesta u otra | Ya existe |
| Entrega fallida | Decisión | Volver a entregar, devolver o anular | **Falta (F2)** |
| Envío con error o sin destinatario | Decisión | Reintentar o corregir | Ya existe |
| Envío pendiente de revisión | Decisión | Aprobar varios a la vez | Ya existe |
| Prueba que falta | Aviso | Marcar como revisada | Ya existe |
| Incidencia abierta | Aviso, o decisión si paraliza algo | Resolver con motivo | Ya existe, sin motivo (F9) |
| Muchos intentos, muchos días o demasiado en tránsito | Aviso | Abrir la orden | Ya existe |
| Jornada terminada con pendientes | Aviso | Ver qué falta | **Falta (F5, F7)** |

- Cada asunto dice **qué pasa, desde cuándo, a quién afecta y qué ocurre si no se hace nada**.
- La bandeja **no guarda una copia**: lee lo que ya existe. Resolver aquí o en el módulo es lo mismo.
- Con cuentas reales, cada uno verá lo suyo. Hasta entonces, un filtro por responsable.
- **Riesgo:** si todo es «urgente», nadie la mirará. Los avisos no deben sumar en el contador.
- El futuro módulo Incidencias debe alimentar esta bandeja, no crear otra.

## 8. Qué se puede automatizar y qué no

| Tarea | Propuesta | Por qué |
|---|---|---|
| Unir facturas del mismo cliente y día | **Ya es automático** | Funciona al crear e importar |
| Descartar facturas repetidas | **Ya es automático** | Con aviso |
| Añadir una recogida a la próxima visita | **Ya es automático, si la empresa lo elige** | Es una opción permanente |
| Asignar lo nuevo según la zona | **Ya existe, si se elige. Falta proponer por cliente habitual** | Se propone; la oficina confirma |
| Enviar lo correcto y retener lo dudoso | **Sola, si la empresa lo activa** (M9) | Son reglas claras. Cada envío queda registrado |
| Terminar la visita | **Con el mismo toque** de guardar lo último (M6) | Lo decide el trabajador |
| Proponer fecha para una entrega fallida | **Proponer y confirmar** | Puede haber que llamar al cliente |
| Aplicar la asignación habitual del día | **Proponer y confirmar** | Alguien puede estar de baja |
| Leer datos de un PDF | **Proponer y confirmar lo dudoso** | Todavía no existe lectura real |
| Resumen del día | **Sola** | No decide nada |
| Confirmar una entrega o una recepción | **Nunca** | Comprobación física |
| Firmar por alguien o rellenar el receptor sin elegirlo | **Nunca** | Consentimiento y valor de prueba |
| Elegir entre dos registros distintos | **Nunca** | Decisión con responsabilidad |
| Aprobar permisos o anulaciones por falta de respuesta | **Nunca** | El silencio no autoriza |
| Dar por perdida mercancía | **Nunca** | Consecuencia económica |
| Reorganizar lo asignado al cambiar la configuración | **Nunca** | Norma del proyecto |

## 9. Comparación por perfil

«Actual» está medido y su código remite al [anexo A](#anexo-a-mediciones). «Después» es estimado. «—» significa que hoy no
existe y no hay nada que medir.

### Empresario

Entra poco y necesita saber si todo va bien. Hoy usa el mismo panel que la oficina.

| Proceso | Funcionamiento actual | Actual | Problema | Mejora | Después | Automatización posible | Prioridad | Riesgos |
|---|---|---|---|---|---|---|---|---|
| Configurar la empresa (una vez) | 22 preguntas y resumen | 49 (I01) | «Siguiente» en cada pregunta | M13 | 38 | Avanzar sola en las de una respuesta | 3 | Pasar sin leer. «Anterior» siempre visible |
| Cambiar una opción | Buscar, marcar, revisar y aplicar | 6 (I05) | Ninguno relevante | Dejarlo igual | 6 | No: decide la empresa | — | Quitar la revisión rompería una norma |
| Saber qué necesita atención | Recorrer 13 vistas | 15 (C01) | El inicio no enseña los problemas | M2 | 0–1 | Reunir y ordenar los asuntos | 1 | Que se llene de avisos sin importancia |
| Revisar los resultados del día | Cifras y listados sueltos | Incluido en C01 | No hay resumen ni cierre | M17 | 1–2 | Preparar el resumen | 2 | Dar por bueno un día incompleto: debe decir qué falta |
| Decidir entre dos registros | Comparar, elegir, responsable y motivo | 6 (C14) | Bien resuelto. Hay que ir a buscarlo | M2, M16 | 3–5 | Ninguna decisión | 2 | Decidir deprisa: el motivo sigue siendo obligatorio |

### Administrador

Revisa, decide y cierra.

| Proceso | Funcionamiento actual | Actual | Problema | Mejora | Después | Automatización posible | Prioridad | Riesgos |
|---|---|---|---|---|---|---|---|---|
| Saber qué necesita atención | Recorrer 13 vistas | 15 (C01) | El inicio no enseña los problemas | M2 | 0–1 | Reunir y ordenar los asuntos | 1 | Que se llene de avisos sin importancia |
| Decidir entre dos registros | Comparar, elegir, responsable y motivo | 6 (C14) | Bien resuelto. Hay que ir a buscarlo | M2, M16 | 3–5 | Ninguna decisión | 2 | Decidir deprisa: el motivo sigue siendo obligatorio |
| Anular una recogida | Petición y validación separadas | 8 (C21) | 4 campos, aunque pida y decida la misma persona | Un solo paso si quien registra puede validar | 6 | No | 3 | Menos separación entre quien pide y quien valida: que lo decida la empresa |
| Aprobar envíos | Uno por registro | 4 para 3 facturas (C12) | Se aprueba también lo que está bien | M9 | 2, o 0 si se activa | Enviar lo correcto | 2 | Enviar un documento con un error que nadie vio |
| Cerrar incidencias | «Resolver» | 2 (C13) | Sin motivo (F9) | M0, M2 | 3 | Avisar de repetidas | 1 | Un paso más, a cambio de saber cómo se resolvió |
| Revisar los resultados del día | Cifras y listados sueltos | Incluido en C01 | No hay resumen ni cierre | M17 | 1–2 | Preparar el resumen | 2 | Dar por bueno un día incompleto: debe decir qué falta |

### Oficina

Introduce el trabajo y resuelve lo que falla.

| Proceso | Funcionamiento actual | Actual | Problema | Mejora | Después | Automatización posible | Prioridad | Riesgos |
|---|---|---|---|---|---|---|---|---|
| Importar un PDF y asignar lo nuevo | Revisar, importar e ir a Asignaciones | 8 (C02 + C11) | La asignación va en otra pantalla | M7 | 6 | Proponer ruta por cliente | 2 | Propuesta equivocada: se confirma siempre |
| Importar un Excel | Indicar la columna cada vez | 8 (C03) | Se repite con el mismo archivo | M7 | 5 | Recordar el formato | 2 | Si cambia el archivo, hay que avisar y preguntar |
| Crear una entrega de 3 productos | Todo a mano | 16, 7 campos (C04) | Se teclea lo que se envía cada semana | M8: repetir la última | 7, 1 campo | Proponer cantidades habituales | 2 | Copiar cantidades viejas: se enseñan antes de crear |
| Crear una entrega de 30 productos | Línea a línea | 97, 61 campos (C05) | Inviable a diario | M8: pegar lista | 10 | Reconocer las líneas | 2 | Líneas mal leídas: se revisan antes |
| Crear una orden de recogida | Formulario | 7 (C15) | Correcto | Dejarlo igual | 7 | Crear desde un rechazo o una petición | 3 | — |
| Volver a entregar lo fallido | No se puede (F2) | —. Rehacerla son unas 16 (C04) | Entrega nueva y otro número de factura | M0, M2 | 1–2 | Proponer día y ruta | 1 | Cargar dos veces: ligarla a la recepción del almacén |
| Reprogramar una recogida | Pendientes, elegir y guardar | 3 (C17) | Hay que ir a buscarla | M2 | 1 | Ya existe si se elige | 2 | — |
| Autorizar una recogida imprevista | Permisos y aprobar | 2 (C20) | Hay alguien esperando y no se ve en el inicio | M2 | 1 | Avisar; nunca aprobar | 1 | Aprobar sin leer |

### Encargado de transporte

Reparte el trabajo y reacciona a los cambios.

| Proceso | Funcionamiento actual | Actual | Problema | Mejora | Después | Automatización posible | Prioridad | Riesgos |
|---|---|---|---|---|---|---|---|---|
| Pasar 3 visitas a otra ruta | Una a una | 19 (C07) | Sin selección múltiple | M4 | 7 | Proponer reparto | 2 | Mover de más: vista previa y confirmación |
| Pasar una ruta entera (avería) | Un formulario | 5 (C08) | Correcto | Dejarlo igual | 5 | No | — | — |
| Sustituir a alguien hoy | Un formulario | 5 (C09) | Correcto. Avisa de coincidencias | Dejarlo igual | 5 | Proponer quién está libre | 3 | Descansos y permisos no se controlan |
| Usar la asignación habitual | Elegir y usar | 2 (C10) | Hay que acordarse | M12 | 1 | Proponerla por día | 3 | Aplicarla sola sería un error: siempre se confirma |
| Asignar lo que no tiene nadie | Aviso y lista | 3 (C11) | Correcto | M2 | 2 | Proponer ruta por zona o cliente | 2 | Propuesta equivocada: se confirma |
| Añadir una visita futura | Tienda, quién y fecha | 8 (C19) | Sin visitas periódicas de reparto | Proponer quién va | 5 | Visitas fijas por cliente | 3 | Crear visitas que nadie quiere |
| Volver a entregar lo fallido | No se puede (F2) | —. Rehacerla son unas 16 (C04) | Entrega nueva y otro número de factura | M0, M2 | 1–2 | Proponer día y ruta | 1 | Cargar dos veces: ligarla a la recepción del almacén |
| Autorizar una recogida imprevista | Permisos y aprobar | 2 (C20) | Hay alguien esperando y no se ve en el inicio | M2 | 1 | Avisar; nunca aprobar | 1 | Aprobar sin leer |

### Repartidor

Visita muchos establecimientos con varios productos en cada uno.

| Proceso | Funcionamiento actual | Actual | Problema | Mejora | Después | Automatización posible | Prioridad | Riesgos |
|---|---|---|---|---|---|---|---|---|
| Consultar la jornada | Al abrir | 0 (T01) | Ninguno | Dejarlo igual | 0 | Ya lo es | — | — |
| Consultar productos y documentos | Visita y documentos | 2 (T02) | Ninguno | Dejarlo igual | 2 | — | — | — |
| Poner primero la 5.ª parada | Flechas, de una en una | 4 (T03) | Crece con la ruta | M18 | 1 gesto | No sin mapas | 3 | Arrastrar sin querer: poder deshacer |
| Entrega completa de 3 facturas | Una a una, o juntas | 19 o 7 (T05, T06) | El atajo está al final | Botón conjunto primero | 7 | No: es comprobación física | 1 | Confirmar sin mirar. Recuento exigible |
| Entrega parcial: 1 de 9 productos | Contar los 9 | 42 (T08) | No hay «el resto está bien» | M1 | 12 | No | 1 | Menos recuento: queda como confirmado en conjunto |
| Entrega parcial: 1 de 30 productos | Contar los 30 | 40 a 130 (Z02, Z04) | El mismo, multiplicado | M1 | 12 | No | 1 | El mismo |
| Rechazo de toda la parada | Resultado, motivo y pruebas | 10 (T09) | Teclear receptor | M10 | 10, sin teclear | Avisar al almacén: ya lo hace | 2 | Elegir mal al receptor |
| Cliente ausente | Motivo y observación | 6, 1 campo (T10) | La observación repite el motivo | M10 | 6, sin teclear | Proponer nuevo día | 2 | Frases hechas poco precisas |
| Registrar una incidencia | Tipo, texto y foto | 7 (T11) | No se liga a un producto | Elegir producto y frase | 7, sin teclear | Avisar a quien toque | 2 | — |
| Jornada entera sin problemas | 5 visitas y 6 recogidas | 77 (J01) | Volver y «Terminar visita» en cada parada | M5, M6 | 64 | No | 2 | Terminar sin querer: se podrá reabrir |
| Finalizar jornada | Un botón, o ninguno (F5) | 1 (T12) | No dice qué falta | M0 | 2 | Resumen de lo pendiente | 1 | Un paso más, a propósito |

### Conductor

Conduce y, a menudo, también entrega y recoge. Comparte aplicación con el repartidor.

| Proceso | Funcionamiento actual | Actual | Problema | Mejora | Después | Automatización posible | Prioridad | Riesgos |
|---|---|---|---|---|---|---|---|---|
| Consultar la jornada | Al abrir | 0 (T01) | Ninguno | Dejarlo igual | 0 | Ya lo es | — | — |
| Poner primero la 5.ª parada | Flechas, de una en una | 4 (T03) | Crece con la ruta | M18 | 1 gesto | No sin mapas | 3 | Arrastrar sin querer: poder deshacer |
| Entrega completa de 3 facturas | Una a una, o juntas | 19 o 7 (T05, T06) | El atajo está al final | Botón conjunto primero | 7 | No: es comprobación física | 1 | Confirmar sin mirar. Recuento exigible |
| Entrega parcial: 1 de 30 productos | Contar los 30 | 40 a 130 (Z02, Z04) | El mismo, multiplicado | M1 | 12 | No | 1 | El mismo |
| Recoger una orden | Serie, foto, firma y guardar | 6 (R01) | Correcto con escáner. F1 al teclear | M0 | 6 | No | 1 | — |
| Recoger 3 órdenes en una tienda | Una a una | 20 (R02) | 3 firmas iguales y 3 vueltas | M5 | 11 | No | 2 | Una firma para varias órdenes: el papel debe listarlas todas |
| Recogida parcial con series | Bajar cantidad y leer | 8 (R03) | Correcto | Dejarlo igual | 8 | No | — | — |
| Recogida fallida | Motivo, firma y nombre | 6 (R04) | Teclear nombre | M10 | 6, sin teclear | Proponer próxima visita: ya existe | 2 | — |
| Jornada entera sin problemas | 5 visitas y 6 recogidas | 77 (J01) | Volver y «Terminar visita» en cada parada | M5, M6 | 64 | No | 2 | Terminar sin querer: se podrá reabrir |
| Finalizar jornada | Un botón, o ninguno (F5) | 1 (T12) | No dice qué falta | M0 | 2 | Resumen de lo pendiente | 1 | Un paso más, a propósito |

### Ayudante

Comparte la jornada. Su registro es una segunda prueba.

| Proceso | Funcionamiento actual | Actual | Problema | Mejora | Después | Automatización posible | Prioridad | Riesgos |
|---|---|---|---|---|---|---|---|---|
| Consultar la jornada | Al abrir | 0 (T01) | Ninguno | Dejarlo igual | 0 | Ya lo es | — | — |
| Añadir su registro a una entrega | Lo repite todo | 7 (T14) | Teclea y prueba lo mismo | M11 | 3 | No | 3 | Firmar sin mirar. Solo si la empresa lo permite |
| Añadir su registro a una recogida | Repetir, sin escáner (F8) | 7 (K02) | No puede teclear la serie | M0, M11 | 3 | No | 1 | El mismo |
| Entrega parcial: 1 de 9 productos | Contar los 9 | 42 (T08) | No hay «el resto está bien» | M1 | 12 | No | 1 | Menos recuento: queda como confirmado en conjunto |
| 9 productos con estado, código y serie | Tres acciones por producto | 34 (K01) | Dos lecturas de lo mismo | M15 | 16–25 | No | 3 | Una serie mal etiquetada: comparar con el pedido |

### Personal de almacén

Recibe lo que vuelve.

| Proceso | Funcionamiento actual | Actual | Problema | Mejora | Después | Automatización posible | Prioridad | Riesgos |
|---|---|---|---|---|---|---|---|---|
| Recibir lo rechazado en reparto | Línea a línea | 5 para 5 líneas (A02) | No hay acción conjunta | M3 | 2 | Preparar la lista esperada | 1 | Confirmar sin mirar: acción expresa y con nombre |
| Recibir lo no entregado | No se puede (F3) | — | Mercancía sin rastro | M0, M3 | 2 | Preparar la lista esperada | 1 | Decidir antes si se queda en el vehículo |
| Recibir recogidas sin diferencias | Abrir y contar desde 0 | 13 para 2 órdenes (A03) | Gestio ya sabe la cantidad | M3 | 5 | Rellenar lo esperado | 1 | Donde se exige serie, se sigue leyendo cada una |
| Segunda comprobación | Cambiar de persona y verificar | 3 (A04) | Identidad a mano | M16 | 1 | Avisar a la segunda persona | 3 | Nunca la misma persona |
| Falta algo | «No ha llegado nada más» | Sin medir aparte | Correcto: abre una diferencia | M3: marcar solo lo que falta | Sin estimar | Crear la diferencia: ya lo hace | 1 | — |

### Autónomo

Es oficina, conductor y almacén a la vez: todo ahorro es suyo y ningún trabajo se puede pasar a otro.

| Proceso | Funcionamiento actual | Actual | Problema | Mejora | Después | Automatización posible | Prioridad | Riesgos |
|---|---|---|---|---|---|---|---|---|
| Configurar Gestio (una vez) | 14 preguntas y resumen | 33 (I02), o 4 con plantilla (I04) | «Siguiente» en cada pregunta | M13 | 29 | Avanzar sola | 3 | Pasar sin leer |
| Entrega completa | Atajos | 7 (U01) | Pruebas pensadas para una empresa grande | Plantilla con menos pruebas, a su elección | 5–7 | No | 2 | Menos pruebas ante una reclamación |
| Crear una entrega y empezarla | Panel, crear, cambiar de vista y buscarla | 9 (U02) | Es la misma persona en dos aplicaciones | M14 | 7 | Asignársela: ya lo hace | 2 | — |
| Entrega parcial: 1 de 30 productos | Contar los 30 | 40 a 130 (Z02, Z04) | El mismo, multiplicado | M1 | 12 | No | 1 | El mismo |
| Enviar documentos | Se aprueba a sí mismo si usa revisión | 4 para 3 facturas (C12) | Revisar lo que acaba de hacer | M9 | 0 | Enviar lo correcto | 2 | Enviar con error: poder reenviar |
| Ver qué queda pendiente | Las mismas vistas que una empresa | 15 (C01) | Demasiadas para una persona | M2, M14 | 0–1 | Reunir asuntos | 2 | — |
| Volver a entregar lo fallido | No se puede (F2) | —. Rehacerla son unas 16 (C04) | Entrega nueva y otro número de factura | M0, M2 | 1–2 | Proponer día y ruta | 1 | Cargar dos veces: ligarla a la recepción del almacén |

### Transportista subcontratado

Usa la aplicación del repartidor, sin acceso propio.

| Proceso | Funcionamiento actual | Actual | Problema | Mejora | Después | Automatización posible | Prioridad | Riesgos |
|---|---|---|---|---|---|---|---|---|
| Recibir la ruta (lo hace la oficina) | Elegir el transportista en la jornada | 5 (S01) | Correcto | M12 | 5, o 1 si es habitual | Proponerla por día | 3 | — |
| Entrega completa | La misma aplicación | 7 (S02) | Igual que el repartidor | Las suyas: M1, M10 | 7 | No | 1 | — |
| Entrega parcial: 1 de 30 productos | Contar los 30 | 40 a 130 (Z02, Z04) | El mismo, multiplicado | M1 | 12 | No | 1 | El mismo |
| Acceder a su trabajo | No tiene acceso propio | — | Depende de que la oficina le prepare el móvil | Acceso limitado a sus jornadas | Sin estimar | Avisar de una jornada nueva | 2 | Datos de clientes ajenos: exige permisos reales |
| Saber qué ha hecho, para facturar | No existe | — | Lo cuenta a mano | Resumen de sus servicios (M17) | Sin estimar | Prepararlo sola | 3 | No es una factura y debe decirlo |

## 10. ¿Se traslada el trabajo a otra persona?

| Mejora | Quién trabaja menos | ¿Alguien trabaja más? |
|---|---|---|
| M1 | Repartidor | La oficina, solo si la confirmación conjunta es descuidada y aumentan las reclamaciones. **Hay que vigilarlo** |
| M2 | Oficina y administrador | Nadie |
| M3 | Almacén | La oficina, si se confirma sin mirar. Por eso queda el nombre de quien confirma |
| M5, M6 | Conductor | Nadie |
| M7, M8 | Oficina | Nadie. La primera importación de cada formato cuesta lo mismo que hoy |
| M9 | Oficina | El cliente puede recibir un documento con un error que antes se paraba. Debe poder corregirse y reenviarse |
| M11 | Ayudante | Nadie, pero la segunda prueba vale menos si se firma sin mirar |
| F7, F9 corregidos | Oficina | Conductor y oficina hacen **un paso más**. Se justifica: evita una llamada o una duda después |

**Descartadas** por trasladar trabajo o quitar garantías: que el repartidor cree las entregas para ahorrárselo a la oficina, aprobar permisos
por falta de respuesta, dar por recibido lo que el conductor dice que trae y rellenar el receptor sin preguntar.

## 11. Garantías que no se tocan

- Lo confirmado en conjunto se guarda como tal, con persona y hora. No se disfraza de recuento.
- Lo que la empresa marca como obligatorio sigue siéndolo en la acción conjunta.
- Cada acción masiva deja una línea en el historial de **cada** entrega, y enseña antes qué va a cambiar.
- Lo automático se identifica como «Lo hizo Gestio por la regla X».
- Cada mejora con efecto en el control es una opción del catálogo central, con su explicación, ayuda y pruebas.
- Configuración permanente, asignaciones y aplicación del trabajador siguen separadas.

## 12. Orden recomendado

1. **Corregir F1–F9.** F1 a F4 bloquean trabajo real.
2. **M1 y M3:** confirmar por excepciones en la calle y en el almacén. Comparten la misma idea y las mismas garantías.
3. **M2, con M17 después.** Conviene hacerla antes que el módulo Incidencias, que la usará.
4. **M5, M6, M4, M7, M9, M10, M14 y M8.**
5. **M11, M12, M13, M15 y M18.** M16 espera a que haya cuentas de usuario.

Después de cada bloque se repiten las mismas mediciones y se anota la cifra real junto a la estimada, aunque sea peor.

**Lo que más valor aportaría y no puede hacerse aquí:** ver a dos o tres repartidores y a una persona de oficina usarlo durante media
jornada. Esta auditoría encuentra pasos sobrantes, no dice cuáles molestan de verdad.

## 13. Decisiones que te corresponden

1. **¿Se corrigen ya los fallos F1–F9**, sin esperar al resto?
2. **Confirmación conjunta:** ¿activada de fábrica, con recuento individual como opción? Recomiendo que sí.
3. **Envíos correctos sin revisión:** ¿opcional y apagado de fábrica? Recomiendo que sí.
4. **Entrega fallida:** ¿la mercancía vuelve siempre al almacén o puede quedarse en el vehículo para el día siguiente? Cambia F2 y F3.

## Anexo A: mediciones

Letras: T entregas, R recogidas y J jornada del trabajador · C oficina · A almacén · I configuración · K control ampliado ·
U autónomo · S subcontratado · Z entrega de 30 productos creada para la prueba. Plantilla Profesional, salvo donde se indica.
«Escritura» son campos (caracteres). Desplazamiento en alturas de pantalla. «—» no se ha medido en ese tamaño.

| Código | Proceso | Pulsaciones | Pantallas | Escritura | Confirmaciones | Pruebas | Desplaz. móvil | Desplaz. ordenador |
|---|---|---|---|---|---|---|---|---|
| A01 | Recibir una devolución de reparto | 1 | 1 | 0 | 1 | 0 | 0 | 0 |
| A02 | Recibir todo lo que vuelve del reparto | 5 | 1 | 0 | 5 | 0 | 0 | 0 |
| A03 | Recibir recogidas en camino, sin diferencias | 13 | 1 | 0 | 2 | 0 | 1 | 0,5 |
| A04 | Segunda comprobación (doble control) | 3 | 1 | 0 | 1 | 0 | 1,5 | 1,2 |
| C01 | Ver qué necesita atención hoy (recorrer todos los sitios) | 15 | 13 | 0 | 0 | 0 | 2,2 | 0 |
| C02 | Importar PDF con 1 dato dudoso (2 facturas) | 5 | 3 | 0 | 2 | 0 | 0 | 0 |
| C03 | Importar Excel (3 facturas) | 8 | 3 | 0 | 1 | 0 | 0 | 0 |
| C04 | Crear entrega a mano, 3 productos | 16 | 3 | 7 (54) | 1 | 0 | 0 | 0 |
| C05 | Crear entrega a mano, 30 productos | 97 | 3 | 61 (507) | 1 | 0 | — | 0,5 |
| C06 | Cambiar de ruta 1 entrega | 5 | 2 | 0 | 1 | 0 | 6,1 | 4,8 |
| C07 | Pasar 3 visitas sueltas a otra ruta (Asignaciones) | 19 | 3 | 0 | 3 | 0 | 0,5 | 0 |
| C08 | Pasar toda una ruta a otra (avería) | 5 | 3 | 0 | 1 | 0 | 0,5 | 0 |
| C09 | Sustituir al ayudante solo hoy | 5 | 3 | 0 | 1 | 0 | 0,5 | 0 |
| C10 | Aplicar una asignación habitual ya guardada | 2 | 2 | 0 | 1 | 0 | 1 | 0,6 |
| C11 | Asignar la visita que no tiene nadie | 3 | 2 | 0 | 0 | 0 | 0 | 0 |
| C12 | Aprobar envíos retenidos tras 3 facturas | 4 | 2 | 0 | 3 | 0 | 2,3 | 1,6 |
| C13 | Cerrar una incidencia | 2 | 1 | 0 | 1 | 0 | 1,2 | 0,4 |
| C14 | Resolver una discrepancia | 6 | 2 | 1 (23) | 1 | 0 | 1,1 | 0,7 |
| C15 | Orden de recogida nueva, 1 producto | 7 | 3 | 2 (20) | 1 | 0 | 0,3 | 0 |
| C16 | Importar órdenes de recogida | 5 | 3 | 0 | 1 | 0 | 0 | 0 |
| C17 | Reprogramar una recogida fallida | 3 | 3 | 0 | 1 | 0 | 1,7 | 0,6 |
| C18 | Reprogramar todas las recogidas por decidir | 4 | 3 | 0 | 1 | 0 | 1 | 0,5 |
| C19 | Añadir una visita para otro día | 8 | 3 | 1 (10) | 1 | 0 | 1 | 0 |
| C20 | Aprobar un permiso pedido desde la calle | 2 | 2 | 0 | 1 | 0 | 0,8 | 0 |
| C21 | Anular una orden: petición y validación | 8 | 2 | 4 (45) | 2 | 0 | 5 | 3,6 |
| C22 | Dar por revisada una prueba que falta | 2 | 2 | 0 | 1 | 0 | 0,6 | 0 |
| I01 | Primer acceso con todas las preguntas, 1 respuesta en cada una | 49 | 49 | 0 | 1 | 0 | 7,4 | 5,1 |
| I02 | Primer acceso de un autónomo | 33 | 33 | 0 | 1 | 0 | 7,4 | 5,1 |
| I03 | Primer acceso con subcontratas | 52 | 51 | 0 | 1 | 0 | 7,4 | 5,1 |
| I04 | Primer acceso con plantilla | 4 | 5 | 0 | 1 | 0 | 3,8 | 1,9 |
| I05 | Cambiar una opción permanente | 6 | 3 | 1 (6) | 1 | 0 | 2 | 1,4 |
| I06 | Reorganizar lo asignado tras cambiar la organización | 3 | 3 | 0 | 1 | 0 | 2,4 | 1,1 |
| J01 | Jornada entera de una ruta, sin problemas (Profesional) | 77 | 14 | 5 (40) | 16 | 28 | 54,2 | — |
| J02 | Jornada entera de una ruta, sin problemas (Esencial) | 25 | 9 | 0 | 7 | 7 | 22,3 | — |
| K01 | 9 productos con estado, código y serie en cada uno | 34 | 3 | 1 (8) | 1 | 20 | 14 | — |
| K02 | Ayudante: 2.º registro de una recogida | 7 | 4 | 1 (8) | 1 | 2 | 5,6 | — |
| R01 | Recogida completa de 1 ud. con serie | 6 | 4 | 0 | 1 | 3 | 3 | — |
| R02 | Tres órdenes de la misma tienda, todas recogidas | 20 | 6 | 0 | 3 | 9 | 12,2 | — |
| R03 | Recogida parcial: 2 de 3 uds. con serie | 8 | 4 | 0 | 1 | 4 | 3,4 | — |
| R04 | Recogida fallida: producto ausente | 6 | 4 | 1 (8) | 1 | 1 | 2,7 | — |
| R05 | Pedir permiso para una recogida imprevista | 5 | 3 | 2 (27) | 1 | 0 | 4,2 | — |
| R06 | Terminar la visita dejando órdenes sin tocar | 2 | 2 | 0 | 1 | 0 | 3,6 | — |
| S01 | Dar una ruta a un transportista subcontratado | 5 | 3 | 0 | 1 | 0 | 0,5 | 0 |
| S02 | Subcontratado: entrega completa | 7 | 3 | 1 (8) | 1 | 2 | 3,7 | — |
| T01 | Consultar jornada | 0 | 1 | 0 | 0 | 0 | 0 | — |
| T02 | Consultar productos y un documento | 2 | 3 | 0 | 0 | 0 | 1,6 | — |
| T03 | Subir la 5.ª parada al primer lugar | 4 | 1 | 0 | 0 | 0 | 0,5 | — |
| T04 | Completa, 3 facturas una a una, contando | 48 | 3 | 3 (24) | 3 | 6 | 10,4 | — |
| T05 | Completa, 3 facturas una a una, «Confirmar todos» | 19 | 3 | 3 (24) | 3 | 6 | 10,4 | — |
| T06 | Completa, 3 facturas juntas con los atajos | 7 | 3 | 1 (8) | 1 | 2 | 4,3 | — |
| T07 | Parcial, 1 factura de 3 productos, 1 unidad mal | 21 | 3 | 1 (8) | 1 | 2 | 3,5 | — |
| T08 | Parcial, 3 facturas juntas (9 productos), 1 unidad mal | 42 | 3 | 1 (8) | 1 | 2 | 4,9 | — |
| T09 | Rechazo total de una parada | 10 | 3 | 1 (8) | 1 | 2 | 3,2 | — |
| T10 | No realizada: cliente ausente | 6 | 3 | 1 (14) | 1 | 0 | 2,9 | — |
| T11 | Registrar incidencia con foto | 7 | 3 | 1 (14) | 1 | 1 | 2,3 | — |
| T12 | Finalizar jornada (con paradas pendientes) | 1 | 1 | 0 | 1 | 0 | 0,5 | — |
| T13 | Nueva entrega por foto | 5 | 2 | 0 | 1 | 2 | 1 | — |
| T14 | Ayudante añade su registro a una factura ya registrada | 7 | 3 | 1 (8) | 1 | 2 | 4 | — |
| U01 | Autónomo: entrega completa | 7 | 3 | 1 (8) | 1 | 2 | 3,8 | — |
| U02 | Autónomo: crear una entrega y encontrarla en su móvil | 9 | 5 | 2 (23) | 1 | 0 | 0,8 | — |
| Z01 | Entrega de 30 productos × 1 ud.: completa | 7 | 3 | 1 (8) | 1 | 2 | 7 | — |
| Z02 | Entrega de 30 productos × 1 ud.: 1 con problema | 40 | 3 | 1 (8) | 1 | 2 | 12,2 | — |
| Z03 | Entrega de 30 productos × 4 uds.: completa | 7 | 3 | 1 (8) | 1 | 2 | 7 | — |
| Z04 | Entrega de 30 productos × 4 uds.: 1 con problema | 130 | 3 | 1 (8) | 1 | 2 | 12,2 | — |
J01 y J02 no se comparan entre sí: con Esencial, el trabajo se asigna por persona y la jornada medida tiene 3 visitas en lugar de 5.
C05 incluye la cantidad de cada línea. K02 se completó pegando la serie, porque tecleándola no es posible (F1).

## Anexo B: cómo salen las estimaciones

| Proceso | Cuenta |
|---|---|
| Parcial con M1 | Abrir 1 + confirmar 1 + resultado 2 + unidad 1 + motivo 2 + «el resto está bien» 1 + foto 1 + firma 1 + receptor 1 + guardar 1 = **12**, sea cual sea el número de productos |
| 3 recogidas con M5 | Abrir 1 + recoger las 3 1 + series 3 + embalaje 1 + fotos 3 + firma 1 + guardar 1 = **11** |
| Jornada con M5 y M6 | 77 − 5 «Terminar visita» − 6 vueltas tras el justificante − 2 firmas repetidas = **64** |
| Mover 3 visitas con M4 | Asignaciones 1 + marcar 3 + destino 2 + confirmar 1 = **7** |
| 30 productos pegados con M8 | Entregas 1 + nueva 1 + cliente 2 + factura 1 + pegar 1 + aceptar 1 + asignar 2 + crear 1 = **10** |
| Repetir la última con M8 | Entregas 1 + nueva 1 + cliente 2 + repetir 1 + factura 1 + crear 1 = **7**, si no cambian las cantidades |
| PDF con M7 | Las 5 de hoy + aceptar la ruta propuesta 1 = **6** |
| Excel con M7 | 8 − columna 2 − continuar 1 = **5** |
| Recepción con M3 | Devoluciones: «ha llegado todo» 1 + confirmar 1 = **2**. Dos recogidas sin serie: apartado 1 + (leer orden 1 + completa 1) × 2 = **5** |
| Envíos con M9 | Envíos 1 + aprobar los 3 1 = **2** |
| Ayudante con M11 | Abrir 1 + añadir 1 + confirmo lo mismo 1 = **3** |
| Control ampliado con M15 | 34 − 9 estados = **25**; si la serie sustituye al código, − 9 = **16** |
| Primer acceso con M13 | Se resta una pulsación por pregunta de respuesta única: 11 de 22 (**38**) y 4 de 14 (**29**) |
| Autónomo con M14 | 9 − cambiar de vista 1 − buscar la visita 1 = **7** |
| Visita futura | 8 − elegir quién va 2 − entrar en «Visitas» 1 = **5** |
