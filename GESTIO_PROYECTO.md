# Gestio — Documento maestro del proyecto

> Fuente única de verdad. **Leer antes de trabajar y actualizar al cerrar cada fase.**
> El repositorio es público: no escribir aquí claves, datos personales ni datos de clientes.

Última actualización: 24-12-2026 · norma general de firmas publicada. **Fase 2.2 aprobada y cerrada.** Fase 2.3 sin autorizar

## Normas de trabajo

- Se trabaja por fases. **Ninguna fase empieza sin autorización expresa del propietario.**
- No se publica en producción ni se tocan DNS sin autorización.
- No se contratan servicios de pago.
- No se inventan testimonios, clientes, cifras, certificaciones ni colaboradores.
- No se presenta como disponible nada que no esté desarrollado.
- **Toda funcionalidad nueva incluye tutorial interactivo, ayuda contextual, preguntas frecuentes y
  conocimientos para el chat.** Requisito permanente del propietario: sin eso no está terminada.
- **Toda funcionalidad nueva usa el catálogo central de opciones** (ver «Configuración de la empresa»).
  Requisito permanente del propietario.

## Objetivo

Plataforma SaaS multiempresa, por suscripción, para la gestión diaria de empresas de **transporte,
distribución y logística de mercancías**. Conecta conductores, almacén y oficina, reduce el papeleo y
digitaliza las operaciones. Dominio: **gestio.com.es**. Cada empresa activará solo lo que necesite.

### Especialización permanente (decisión del propietario, 23-12-2026)

Gestio **ya no se dirige a cualquier empresa con empleados fuera de la oficina**. Todo texto, ejemplo, pregunta,
ayuda y funcionalidad nueva se piensa para quien mueve mercancías:

- Transportistas autónomos, empresas de transporte y conductores subcontratados.
- Distribución con flota propia, mayoristas y fabricantes.
- Mensajería, paquetería y última milla. Mudanzas. Operadores logísticos.
- Transporte frigorífico, logística inversa y devoluciones.

Desde un autónomo con una furgoneta hasta cientos de vehículos. Mensaje principal: «La gestión diaria de tu
empresa de transporte, en un solo lugar». Si una empresa necesita algo que no existe, se dice: no se simula ni
se da a entender que está.

Componentes previstos:

1. Web comercial.
2. Panel de administración para empresas.
3. Aplicación móvil PWA para trabajadores (Android y iPhone).
4. Panel de gestión de almacén.
5. Panel privado del propietario de Gestio.
6. Base de datos centralizada y sincronización.
7. Módulos configurables según la actividad, la mercancía y la organización.

### Reducir el trabajo (prioridad general del propietario, 23-12-2026)

La empresa debe hacer lo mismo con menos trabajo, menos pulsaciones y menos intervención manual. Afecta a todos los
perfiles y a toda funcionalidad, existente o nueva:

- **Por excepciones:** si casi todo está bien, solo se gestiona lo que falla. El resto se confirma junto, con una acción expresa.
- **Nadie introduce dos veces lo que Gestio ya sabe** (principio permanente, 24-12-2026). Se propone, y la persona lo confirma cuando
  importa. Vale para nombres, productos, columnas, quién suele ir y lo que se dejó a medias. Nunca se rellena solo un dato que da fe de algo.
- **No trasladar trabajo** (principio permanente, 24-12-2026). Cada automatización debe reducir el trabajo **total** de la empresa. Si
  ahorra a un departamento y carga a otro, no vale. Se comprueba contando lo que queda pendiente después, no solo las pulsaciones.
- **Los asuntos pendientes van a la persona,** no al revés. Se separan información, avisos y decisiones.
- **Nunca se automatiza** lo que exige autorización, comprobación física o consentimiento. El silencio no aprueba nada.
- **Sin perder rastro:** lo confirmado en conjunto o hecho por una regla se guarda como tal, con quién y cuándo.
- **Primero lo diario.** La configuración se hace una vez; la jornada, cada día y en cada ruta.
- **Medir, no suponer.** Se cuentan pulsaciones antes y después. No se publican ahorros de tiempo sin comprobarlos.
- A veces hay que **añadir** un paso, si evita un error o una llamada.

Mediciones, fallos y propuestas: [`AUDITORIA_SIMPLIFICACION.md`](AUDITORIA_SIMPLIFICACION.md).

## Estado actual

- **Fase 1:** terminada y aprobada.
- **Fase 2.1 (Entregas):** terminada, publicada en `main` y **aprobada por el propietario** como
  demostración interactiva (23-12-2026). No modificar sin que lo pida.
- **Fase 2.2 (Recogidas, sistema universal de ayuda y configuración inicial del empresario):** terminada, publicada en `main` y **aprobada y cerrada por el propietario** como demostración
  interactiva (24-12-2026). No modificar sin que lo pida. Correcciones del propietario aplicadas (23-12-2026):
  asignaciones, recomendaciones y textos. Añadido el cambio estratégico: web, asistente inicial y ayuda
  especializados en transporte. Corregido que quien reparte no veía la mercancía ni los documentos antes de confirmar
  (ver «Mercancía y documentos de cada visita»). Añadida la simplificación integral (ver «Simplificación integral»). Último cambio: la norma general de firmas (ver «Norma de firmas»).
- **Publicaciones:** cada una se autoriza aparte. La autorización de una fase no vale para la
  siguiente.
- **Vista previa:** Vercel la genera con cada push a la rama (requiere iniciar sesión en Vercel).
- **Revisión externa:** el propietario quiere un enlace compartido de la vista previa para que
  ChatGPT revise el diseño. Lo crea en Vercel (botón **Share** del despliegue, "Anyone with the
  link", enlace de la rama). No guardar ese enlace en este repositorio: es público.
- **Siguiente fase, la 2.3:** **no autorizada**. No empezar ninguna de las otras 16.
- **Pendiente de decisión:** [`PROPUESTA_FUNCIONALIDADES.md`](PROPUESTA_FUNCIONALIDADES.md), con el inventario de las 18 y
  los cambios propuestos. No aplicar nada sin aprobación.
- **Simplificación:** completada en lo autorizado (24-12-2026). La jornada normal baja de 77 pulsaciones a 60. Qué falta y qué se ha descartado, en
  el apartado 0 de [`AUDITORIA_SIMPLIFICACION.md`](AUDITORIA_SIMPLIFICACION.md).
- **No existe todavía:** base de datos, autenticación, registro, correo, envío del formulario,
  paneles reales, PWA, pagos, almacenamiento ni ninguna integración. Los paneles de Entregas y
  Recogidas son demostraciones.

## Metodología

1. Primero se desarrolla **visualmente** toda la plataforma, con sus pantallas interiores y
   navegación, usando datos ficticios.
2. Después se conectan los servicios reales: bases de datos, autenticación, pagos, correo,
   Cloudflare y almacenamiento.

No se contratan ni configuran servicios nuevos por ahora.

**Aplazado al final por decisión del propietario:** correo corporativo, Stripe, Cloudflare,
Supabase, hosting y textos legales definitivos. No modificar servicios externos sin que lo pida.

## Arquitectura y tecnologías

| Pieza | Elección |
|---|---|
| Framework | Next.js 16 (App Router) |
| Lenguaje | TypeScript 5 |
| Estilos | Tailwind CSS 4 |
| Iconos | Lucide (licencia ISC) |
| Tipografía | Inter variable autoalojada (licencia OFL) |
| Alojamiento | Vercel (`vercel.json` fija `framework: nextjs`) |
| Node | 20.9 o superior |

- Todas las páginas se generan como HTML estático y comparten armazón
  (`components/layout/SiteShell.tsx`). No hay funciones de servidor.
- El formulario de contacto es una demostración: no envía ni guarda nada.
- Sin publicidad, analítica, cookies, base de datos ni servicios externos.
- Textos y listas separados de la presentación (`src/content/`).
- Lo que aún no existe abre un único diálogo "En preparación".
- Las demostraciones se ejecutan enteras en el navegador y guardan su estado solo en memoria: se
  pierde al recargar.
- Almacenamiento local, sin datos operativos y explicado en `/cookies`: `gestio-ayuda` (avance de los
  recorridos), `gestio-configuracion` (respuestas y configuración de la empresa de ejemplo) y
  `gestio-asignaciones` (asignaciones habituales de la demostración).

## Estructura de archivos

```
GESTIO_PROYECTO.md        Este documento
CLAUDE.md                 Instrucciones para las sesiones de trabajo
AUDITORIA_SIMPLIFICACION.md  Mediciones y propuestas para reducir el trabajo
src/app/                  Inicio, contacto, aviso-legal, privacidad, cookies, terminos y 404
src/app/funcionalidades/  Página comercial de cada módulo y su demostración (/demo, noindex)
src/app/primer-acceso/    Primer acceso de una empresa y su panel de ejemplo (noindex)
src/content/catalog/es/   Textos de todas las opciones y plantillas
src/features/catalog/     Catálogo: comportamiento, dependencias, cambios, recomendación y guardado
src/components/config/    Opciones, plantillas y resumen, comunes a toda configuración
src/components/access/    Primer acceso, panel de empresa y centro de configuración
src/components/assign/    Asignaciones de cada día
src/features/common/      Dos móviles, colas y sincronización (común a los módulos)
src/features/deliveries/  Entregas sin interfaz: tipos, opciones, datos de ejemplo y lógica
src/features/pickups/     Recogidas sin interfaz
src/features/goods/       Mercancía y documentos de cada visita: cantidades, permisos, páginas y PDF
src/features/help/        Motor de la ayuda: buscador, conversación, progreso y recomendaciones
src/content/help/es/      Contenidos de la ayuda en español, un archivo por módulo
src/components/demo/      Piezas reutilizables para cualquier demostración
src/components/deliveries/ Pantallas de Entregas: asistente, empresa, trabajador y almacén
src/components/pickups/   Pantallas de Recogidas
src/components/help/      Botón de ayuda, chat, recorridos, explicaciones y configuración recomendada
src/assets/               Fotografía principal
src/components/layout/    Armazón común, cabecera y pie
src/components/sections/  Una sección de la portada por archivo
src/components/contact/   Formulario de contacto (demostración)
src/components/legal/     Plantilla de las páginas legales
src/components/ui/        Logotipo, botones, encabezados y aviso "En preparación"
src/content/              Menú, funciones, sectores, preguntas, titular y textos por módulo
```

Orden de la portada: Hero, Funcionalidades, Cómo funciona, Sectores, Aplicación móvil, Panel
empresarial, Precios, Preguntas frecuentes, Contacto y pie.

## Módulo Entregas (fase 2.1)

Rutas: `/funcionalidades/entregas` (comercial) y `/funcionalidades/entregas/demo`. Se llega desde
la tarjeta "Entregas" y el botón "Ver demo" de la portada.

### Cómo está separado

| Archivo | Contenido | Al conectar servicios reales |
|---|---|---|
| `features/deliveries/types.ts` | Modelo de datos | Base del esquema de la base de datos |
| `features/deliveries/config.ts` | Opciones y plantillas Esencial, Profesional y Personalizada | Configuración por empresa |
| `features/deliveries/logic.ts` | Cantidades, requisitos, reglas, visitas, nombres de archivo y envíos | Las reglas deben ejecutarse en el servidor |
| `features/deliveries/discrepancies.ts` | Cuándo dos registros coinciden o se contradicen | Se reutiliza en el servidor |
| `features/deliveries/seed.ts` | Datos ficticios | Se elimina |
| `features/deliveries/service.ts` | Acciones de oficina y almacén | Se sustituye por la API |
| `features/deliveries/store.tsx` | Estado, dos móviles con su propia cola y envíos simulados | Se sustituye por la sincronización |

### Qué se reutiliza en las próximas funcionalidades

Conservar por decisión del propietario. No borrar ni rehacer sin motivo.

| Pieza | Dónde | Estado |
|---|---|---|
| Armazón de demostración, paneles, campos, ventanas, fotos y firma | `components/demo/` | Genérico, se usa tal cual |
| Estructura de página comercial | `app/funcionalidades/entregas/`, `content/modules/` | Copiar el patrón |
| Dos móviles, trabajo sin cobertura y cola | `features/common/`, `components/demo/Phone.tsx` | Genérico desde la fase 2.2 |
| Editor de reglas y lista de envíos | `components/demo/RulesEditor.tsx`, `SendList.tsx` | Genérico desde la fase 2.2 |
| Tutoriales, chat, ayuda contextual y configuración recomendada | `features/help/`, `components/help/` | Genérico: solo se añaden contenidos |
| Opciones, plantillas, resumen y asistente | `features/catalog/`, `components/config/` | Genérico: solo se añaden opciones |
| Coincidencias y discrepancias | `discrepancies.ts`, `Discrepancies.tsx` | Ligado a Entregas |
| Importación y escaneo | `ImportSimulator.tsx`, `ScanSimulator.tsx` | Ligado a Entregas |

Lo «ligado a Entregas» usa sus tipos de datos (visitas, facturas, líneas). Si otra
funcionalidad lo necesita, hay que extraer la parte común en lugar de copiarla, y repetir las pruebas de Entregas.

La separación facilita el cambio, pero no lo hace automático: las pantallas dan por hecho que los
datos están disponibles al instante y habrá que añadirles estados de carga y de error.

### Decisiones

- Las tres plantillas son modelos de configuración, no planes de precios. Todo se puede cambiar.
- La unidad de trabajo es la **visita**: un establecimiento y un día, con varios documentos. Las
  facturas nuevas se suman a la visita abierta; dos direcciones son dos establecimientos.
- Una factura repetida se descarta (alta, importación, entrega rápida y reintentos).
- La empresa no ve nada registrado en el móvil hasta que se simula la sincronización.
- Las automatizaciones se ejecutan al recibir la operación. Las devoluciones, avisos e
  incidencias automáticas existen solo si hay una regla activa.
- Con entrega parcial siempre se indican los productos rechazados, también con confirmación general.
- Lo no disponible se presenta como "previsto", "en desarrollo" o simulado.
- Se puede empezar con la plantilla Profesional sin pasar por el asistente. Los pasos quedan como
  configuración avanzada.
- **Asignación:** rutas, zonas, vehículos, equipos, conductores, ayudantes y trabajadores se combinan.
  Sustituye al criterio principal único (decisión del propietario, ampliación de la fase 2.2). Detalle en
  «Configuración de la empresa».
- **Archivos:** cada foto, firma y registro es un archivo con nombre según su contenido
  (`F-1001_mercancia.jpg`, `F-1001_rechazo-frigorifico-combi.jpg`). Las carpetas siguen el orden en
  que la empresa las marca.
- **Envíos:** uno por registro, destino y destinatario, con archivos, estado e historial. La oficina
  aprueba registro a registro. Correo y WhatsApp sin destinatario quedan señalados, no se ocultan.
- **Dos móviles:** cada uno tiene su conexión, su copia y su cola. También se puede añadir un
  segundo registro a una entrega que ya registró otra persona («Añadir mi registro»).
- **Registros dobles que coinciden:** cuentan una sola vez. Las fotos, la firma, el receptor y las
  observaciones del segundo se conservan con su autor y se añaden a los envíos que no han salido.
- **Registros que se contradicen:** se comparan solo resultado, cantidades, motivo de rechazo y
  números de serie. Un receptor u observación distintos se suman, no son discrepancia. Se decide
  factura a factura, aunque se hayan registrado juntas.
- **Mientras hay discrepancia:** sus unidades salen de las estadísticas («en discrepancia»), sus
  devoluciones no se pueden recibir y sus envíos quedan bloqueados. El panel sí muestra ambos
  registros, porque es donde se decide.
- **Al resolver** (Empresa → Discrepancias) son obligatorios responsable y motivo. Si vale la primera
  versión, se desbloquea. Si vale otra, se anulan sus consecuencias automáticas y envíos, y se
  aplican los de la validada. La versión descartada y sus archivos se conservan.
- Lo que ya se envió no se puede retirar: se emite una rectificación. Lo que ya se recibió en
  almacén no se borra: solo se genera la diferencia, o se avisa si sobra.
- **Reglas:** el editor solo ofrece acciones con sentido para cada suceso. Las ejecuciones se ven en
  Empresa → Reglas.
- Cambiar la configuración rehace los datos de ejemplo solo si aún no se ha usado la demostración.

### Qué es solo demostración

- Todo ocurre en la memoria del navegador y se pierde al recargar. No hay conexiones externas.
- Importación: cada método tiene su flujo y sus datos de ejemplo fijos. No se leen archivos reales.
- Cámara, escáner, reconocimiento, llamada, navegación, ubicación, archivos y envíos: simulados.
- Los dos móviles se simulan en la misma pantalla; no se comunican entre dispositivos reales.
- El reparto automático solo usa la zona. No hay cálculo de rutas ni de capacidad de carga.
- El responsable que resuelve una discrepancia se elige de una lista ficticia: no hay usuarios ni
  permisos. Solo puede validar una de las versiones; no puede corregirlas ni reabrir la decisión.

### Mejoras pendientes para la versión real

Prioritarias, señaladas por el propietario al cerrar la fase:

- [ ] **Corrección manual de discrepancias:** registrar una versión corregida cuando ninguna de las
      recibidas sea exacta, conservando las originales, el autor de la corrección y el motivo.
- [ ] **Reapertura de decisiones:** reabrir una discrepancia resuelta, con motivo e historial, y
      rectificar mercancía, estadísticas y envíos sin duplicarlos.
- [ ] **Permisos reales:** autenticación, roles (quién registra, resuelve, corrige y reabre) y
      aislamiento de datos entre empresas.
- [ ] **Pruebas en Safari** con iPhone real, y en Android real. Hasta ahora solo se ha usado Chromium.

Resto:

- [ ] Base de datos, API y almacenamiento de fotos y firmas.
- [ ] Historial inalterable de registros y decisiones.
- [ ] PWA con almacenamiento local y sincronización entre dispositivos reales.
- [ ] Importadores de PDF, Excel y CSV; lectura de códigos y reconocimiento de documentos.
- [ ] WhatsApp Business, correo, Drive, OneDrive, Dropbox, ERP, API y webhooks (requieren
      cuentas, costes y revisión de condiciones).
- [ ] Editor de reglas con varias condiciones y ejecución en servidor.
- [ ] Integración continua: lanzar las pruebas en cada cambio (hoy se ejecutan a mano).
- [ ] Textos legales sobre fotos, firmas, ubicación y datos de clientes antes de usar datos reales.
- [ ] Contrastar el flujo con empresas de reparto antes de construir el servidor.

## Módulo Recogidas (fase 2.2)

Rutas: `/funcionalidades/recogidas` y `/funcionalidades/recogidas/demo`. Comparte con Entregas
tiendas, equipos, visitas del día, móviles y envíos; no cambia su funcionamiento.

### Conceptos

- **Orden:** el encargo. Conserva su número hasta que se cierra o se anula.
- **Visita:** ir a una tienda un día. Puede tener entregas y varias órdenes.
- **Intento:** lo que pasó con una orden en una visita: recogida, parcial o constancia de visita.
- **Movimiento:** unidades que cambian de sitio. Cada unidad está en un solo estado: en tienda, en
  tránsito, recibida, verificada, anulada o en una diferencia resuelta.

### Decisiones

- **Nunca se anula sola:** ni por tiempo, intentos, silencio o fin de ruta. Hace falta que alguien lo
  pida y que la oficina lo valide. Mientras decide, la orden se pausa. No se anula lo que ya viaja.
- **Reprogramación:** por defecto decide la oficina (próxima visita, fecha, sin fecha o esperar
  confirmación). Se puede activar la próxima visita automática. Una fecha sin visita queda en espera:
  Gestio no crea viajes. Los avisos por días o intentos no cancelan nada.
- **Terminar la visita sin intentar una orden** no cuenta como intento; vuelve a la oficina.
- **Condiciones:** norma de la empresa → norma del producto → lo indicado en la orden; manda la más concreta. Si no se cumplen: bloquear,
  pedir autorización o recoger con incidencia. Autorizar no las da por cumplidas.
- **Tipos de recogida** (mercancía general, electrodomésticos, paquetería, muebles, maquinaria, palés y envases, textil en sacos):
  cambian las condiciones y unidades de partida. Son ejemplos: no garantizan cumplir ninguna normativa. Residuos, fuera de alcance.
- **Dos documentos distintos:** justificante si se retira mercancía y constancia si no. La copia de la
  tienda no lleva notas internas. Sin firma se registra una excepción que la oficina revisa.
- **Imprevistas:** prohibidas, permitidas o con autorización previa (por defecto). Aprobar no acredita
  la recogida; repetir la aprobación no duplica; si ya se fueron, queda pendiente de otra visita.
- **Almacén:** comprobación simple o doble. Faltante, sobrante, serie incorrecta y daño abren una diferencia que
  resuelve la oficina con motivo. Una orden no se cierra con algo pendiente.
- **Dos móviles:** el mismo intento cuenta una vez; si se contradicen, decide la oficina. Un intento en
  otra visita es otro intento.
- No se suman unidades de distinto tipo (palés, sacos, piezas…).
- «Simular próxima visita» avanza la fecha de la demostración y cambia el equipo.

### Qué es solo demostración

Todo: escáner, fotos, firmas, impresión, QR, PDF, correo, WhatsApp, importación, permisos y paso del
tiempo. Los usuarios se eligen de una lista: no hay identidades ni permisos reales.

### Mejoras pendientes para la versión real

- [ ] Las cuatro prioritarias de Entregas valen también aquí (corrección, reapertura, permisos y Safari).
- [ ] Base de datos con saldos calculados en el servidor y claves que impidan duplicar operaciones.
- [ ] Avisos reales a la oficina cuando se pide una autorización.
- [ ] Contrastar condiciones y documentos con empresas de transporte de distinto tipo y con asesoría legal.

## Mercancía y documentos de cada visita (corrección de la fase 2.2)

Quien reparte tiene que saber qué descarga o recoge **antes** de confirmar nada. Un solo cálculo
(`src/features/goods/`) y una sola pantalla (`src/components/goods/`) sirven a oficina, trabajador y
almacén, en Entregas, Recogidas y el panel de primer acceso.

### Decisiones

- **Consultar no es confirmar.** Estas pantallas no registran, cuentan ni cambian nada. También se abren
  a mitad de una confirmación, sin perder lo escrito.
- **Cuatro vistas:** por factura, por pedido, por albarán y todo junto. La unidad se cuenta una vez en cada una.
- **Mismo producto** es el que coincide en referencia, código, nombre, marca, modelo y medida. Si algo
  cambia, son dos. Con precios distintos se suman las unidades y no se enseña un precio único.
- **Tres orígenes, siempre indicados:** original importado, generado por Gestio y ficha digital (sin archivo).
- **Permisos** en «Qué ve quien reparte» (`consulta.*` del catálogo). Si un original lleva algo restringido,
  no se entrega: se crea otra versión con los datos ya filtrados, en pantalla y en la descarga.
  De una foto no se sabe qué lleva escrito, así que con precios o datos comerciales restringidos tampoco se enseña.
- **Siempre se ven** cliente, totales e instrucciones; en recogidas, también el producto. Lo que la empresa
  obliga a comprobar se ve aunque no esté marcado.
- **Por defecto se ve todo, también los precios.** Es provisional: el propietario puede preferir lo contrario.
- Con dos registros distintos no hay comprobante hasta que la oficina decide.
- **Excepción:** el justificante que se entrega a la tienda lleva modelo y serie aunque estén restringidos: identifica lo retirado.
- **Sin cobertura:** cada visita se prepara como un paquete de texto (`VisitPackage`) que ya se puede guardar en
  el móvil. En la demostración vive en memoria: guardarlo de verdad queda pendiente.

### Límites y pendientes para la versión real

- [ ] **Filtrar en el servidor.** En la demostración se filtra en el navegador: lo restringido no llega a la pantalla
      ni a la descarga, pero los datos de ejemplo están en la página. No es una barrera de seguridad.
- [ ] Guardar los archivos reales y mostrarlos. Los documentos actuales son ficticios y se dibujan a partir de los datos.
- [ ] Los permisos son iguales para todos los trabajadores. Distinguir empleados y transportistas externos está sin hacer.
- [ ] La oficina debe poder marcar qué adjuntos puede ver quien reparte: Gestio no sabe qué contiene un PDF ajeno.
- [ ] Probar los gestos y la descarga en un iPhone real. Se han probado simulando los toques en Chromium.

## Simplificación integral (ampliación de la fase 2.2, 24-12-2026)

Autorizada por el propietario tras la auditoría. Mediciones antes y después: apartado 0 de `AUDITORIA_SIMPLIFICACION.md`.

### Decisiones

- **«El resto está bien»** y **«Ha llegado todo»** vienen activados y cada empresa puede quitarlos. No sustituyen a lo obligatorio: series,
  códigos, estado y fotos se siguen pidiendo. Queda escrito «confirmado en conjunto», nunca «contado».
- **Envíos sin revisión:** desactivados de fábrica. Al activarlos, la empresa elige las condiciones, y lo que no las cumple espera.
- **Mercancía no entregada:** vuelve al almacén, se queda en el vehículo o pasa a otro. Una sola ficha por factura (`custody.ts`) con
  ubicación, responsable e historial. Volver a entregarla usa la misma factura: no se crea otra.
- **Bandeja «Necesita tu decisión»:** está en Inicio del panel. No guarda copias: lee lo que hay. Los avisos no suman. Solo se juntan
  asuntos que admiten la misma decisión. Permisos, discrepancias, anulaciones y diferencias van siempre de uno en uno.
- **Quien suele ir:** sale de las visitas anteriores de cada cliente. Se propone y se confirma. Al programar recogidas es lo
  elegido de entrada, para no dejar visitas sin asignar.
- **Antes de «Confirmar entrega»** se ven productos, cantidades, facturas y albaranes, y una línea resume lo que se va a confirmar.
- **Borradores:** volver atrás no borra lo escrito en una confirmación.
- La firma del conductor se puede reutilizar dentro de la misma visita y solo por él. La del comercio, nunca. Condiciones en «Norma de firmas».

Segunda parte, autorizada el 24-12-2026:

- **Recogidas juntas** (`justificante.juntas`): cada orden conserva sus comprobaciones, series, foto y justificante. Se comparten la firma y el
  guardado. Se puede dejar una fuera: sigue pendiente. Las que tienen algo que impide recogerlas no se juntan.
- **Qué cubre cada firma:** se dice antes de firmar y queda escrito (`covers`) en registros, justificantes, comprobantes y archivos. Si la empresa quita
  la firma conjunta (`control.firma`), se pide una por documento.
- **Cierre automático** (`seguimiento.cierre`): la visita se cierra al registrar lo último. No se cierra con entregas, recogidas o permisos sin
  resolver. Queda escrito que se cerró sola y se puede volver a abrir. Marcharse antes sigue siendo una acción expresa.
- **Resumen del día:** se calcula con los registros, no se guarda ni se rellena. Lo que falta por registrar sale primero. Lo que llega tarde lo actualiza.
- **Guardado automático:** guarda lo empezado en ese navegador hasta cerrar la pestaña. Nunca cuenta como hecho: pone «A medias» y sigue pendiente.
- **Listas pegadas:** se enseña lo entendido antes de añadirlo. Un número que puede ser parte del nombre («TV 55») se pregunta. Máximo, 200 líneas.
- **Posponer:** solo avisos y asuntos que pueden esperar. Nunca permisos, urgentes ni lo de hoy. Vuelven ese día, o antes si cambian.
- **Preparar el día:** copia de otra jornada equipos, asignaciones y orden. No crea visitas, no quita trabajo a nadie y respeta lo ya cambiado para ese día.
- **Quién va, propuesto** al crear entregas y visitas. Manda lo que elija la persona, también «Sin asignar».
- **«Repetir la última entrega»: descartada por ahora** por el propietario (24-12-2026). No implementarla sin que la pida. El análisis sigue en el apartado 0 de la auditoría.

### Dónde está

`src/features/inbox/` y `src/components/inbox/` (bandeja), `src/features/deliveries/custody.ts`, `autosend.ts` y `suggest.ts`,
`src/features/common/drafts.ts`, `src/features/pickups/day.ts` (resumen), `src/features/deliveries/prepare.ts` y `paste.ts`,
`src/components/pickups/JointPick.tsx`, `src/components/demo/` (`DayReport`, `Autosave`, `PasteLines`), `src/components/assign/AssignMany.tsx`, `PrepareDay.tsx` y `src/features/scale/company.ts` (empresa grande de ejemplo).

### Límites

- La empresa grande se simula en un solo navegador. No prueba la capacidad de un servicio real con personas a la vez.
- «Quién decide» se recuerda en el navegador: no identifica a nadie. Hará falta acceso propio.
- El guardado automático no pasa de un móvil a otro y se pierde al cerrar la pestaña. En la versión real debe guardarse en el servidor, con cuentas.

## Norma de firmas (decisión del propietario, 24-12-2026)

Vale para toda la aplicación, también para lo que se haga después. **Una firma solo acredita lo que tenía delante quien firmó.**

- **Exige otra firma** cambiar el resultado, los documentos, productos, cantidades, motivos, series, desperfectos, comprobaciones de la
  recogida, fecha sugerida u observaciones que salen en el justificante. También cambiar el nombre de quien firmó: su firma no pasa a otra persona.
- **Conserva la firma** lo que no se firma: nota interna, fotos, recuento, ubicación, campos propios, escribir después el nombre que faltaba
  y explicar por qué falta una prueba. Esa explicación sale en el justificante como «fuera de lo firmado».
- **Avisa antes.** Hasta aceptar no cambia nada. Al aceptar se quita la firma y no vuelve aunque se deshaga el cambio. Con una firma por
  documento, solo cae la del que cambia.
- **Quien firma ve todo lo que firma** («Qué se firma»), y la firma va después del nombre y las observaciones. Esa lista se guarda con la firma (`signed`).
- **Lo registrado no se reescribe.** Si la oficina corrige una cantidad, el justificante sigue como se firmó y la diferencia va aparte. Conserva
  también la dirección de ese día. Los intentos anteriores y las versiones descartadas mantienen su comprobante con su firma.
- **«Usar mi firma de esta visita»** se mantiene: la pone el propio repartidor, orden a orden, con la lista delante, y el justificante lo dice.

**Cómo se usa en algo nuevo:** el formulario declara con `contents` qué lee quien firma, y todos sus cambios pasan por `signing.change`. No hay
que decidir campo a campo: si el cambio altera ese texto, avisa. Está en `src/features/common/signing.ts` y `src/components/demo/Signing.tsx`.

**Límite:** la demostración no da validez legal ni impide manipular los datos en el navegador. La versión real debe sellar lo firmado en el
servidor, con hora y huella del contenido.

## Configuración de la empresa (ampliación de la fase 2.2)

Ruta: `/primer-acceso`. Recorre la entrada simulada, las preguntas, la propuesta, los ajustes, el resumen
y el panel de una empresa de ejemplo con Entregas y Recogidas juntas.

### Tres conceptos separados (decisión del propietario)

1. **Configuración permanente.** Cómo trabaja la empresa. Se decide una vez, vale para todos los días y se
   corrige cuando se quiera en Configuración, sin repetir el asistente ni perder información.
2. **Asignaciones de cada día.** Quién trabaja hoy, con qué vehículo, ruta, zona o turno. Respetan la
   configuración, que no se toca a diario. Se pueden guardar como habituales y reutilizar.
3. **Aplicación del trabajador.** Cada persona recibe sus operaciones, sea cual sea la forma de repartir.
   Activar o quitar una forma de asignar no hace desaparecer operaciones ni el historial.

### Preguntas iniciales (decisión del propietario)

1. **Actividad** (varias), 2. **mercancías** (varias) y, aparte, **trato especial**: frágil, de valor, con cita o peligrosa,
   porque puede darse con cualquier mercancía.
3. **Organización**, separando el tipo de empresa, los vehículos (propios, alquilados, subcontratados o ninguno;
   varios a la vez) y el número de personas y vehículos.
4. **Qué gestionar.** Explica Entregas y Recogidas, enseña las 16 previstas sin poder marcarlas y admite «Ninguna de las
   dos cubre lo que necesito»: deja explorar y no recomienda nada.

- Cada pregunta posterior depende de estas. **A quien trabaja solo** no se le pregunta por personas, equipos, ayudantes,
  delegaciones, permisos ni dobles comprobaciones.
- **«Trabajo solo»** (`shared.solo`) es una opción más: lo nuevo es suyo y no se ven jornadas ni móviles vacíos. No reasigna ni
  esconde lo que ya tuviera otra persona. Lo que pide un equipo queda junto, plegado y con el motivo.
- **«Transportistas subcontratados»** es una forma más de asignar, combinable: dice quién hace cada jornada, siempre o
  un día, y queda en el historial.
- **«Lo que Gestio aún no hace por ti»** (`coverage.ts`) avisa junto a la propuesta de cada necesidad sin cubrir:
  temperatura, ADR, documento de control, saldo de envases, liquidación de subcontratas… Al desarrollar una, se quita de ahí.
- Los ejemplos por mercancía o actividad son recomendaciones iniciales editables, nunca obligatorias.
- Las respuestas guardadas con las preguntas antiguas se aprovechan solo si significan lo mismo.

### Cómo funciona

- **Catálogo central:** cada opción existe una sola vez, con explicación breve y ampliada, ejemplos,
  dependencias, comportamiento y valor en cada plantilla. De él salen asistentes, Configuración, resumen,
  comparaciones, recomendaciones y respuestas del chat.
- **Selección múltiple por defecto.** Solo se elige una cuando no pueden coexistir. Si una opción necesita o
  impide otra, se explica y se pide confirmación: nada cambia en silencio.
- **Recomendación con reglas fijas**, sin IA, con el motivo de cada una. Decide siempre el empresario.
- **Cambios en Configuración:** se preparan como borrador; antes de aplicar se explica cómo afectan a
  trabajadores, a lo que está en marcha y a lo futuro. La configuración anterior se guarda sola.
- **Cambiar la configuración nunca reasigna** (decisión del propietario). Lo que ya tiene persona, vehículo o
  ruta los conserva, se active lo que se active. La organización nueva vale para lo que se cree después.
  Técnicamente, cada operación recuerda en `org` con qué organización se asignó.
- **Reorganizar lo existente es otra acción**, en Asignaciones: enseña cada operación antes y después, se
  elige una a una y no cambia nada sin confirmar. Lo terminado no se toca y queda en el historial.
- **Zonas geográficas ≠ asignación automática por zona.** Las zonas dicen qué cubre cada jornada y no asignan.
  La automática asigna solo lo nuevo. «Asignar pendientes por zona» solo toca lo que no tiene a nadie.
- **Recomendado o sugerencia general.** Un motivo solo habla de la empresa si sale de una respuesta (`by` en
  `recommend.ts`). Lo demás se marca «Sugerencia general», dice de qué pregunta depende y ofrece contestarla.
- **El número de serie no se exige por la mercancía.** Solo si la empresa lo pide. En electrodomésticos se
  propone comprobación visual y foto. Lo que lee el almacén se pregunta y se configura aparte.
- **Asignaciones habituales:** se recuerdan en el navegador y sobreviven a la recarga y a reiniciar los
  ejemplos. Se eliminan una a una, todas a la vez o con «Borrar todo lo guardado».
- **Funcionalidad desactivada con trabajo pendiente:** no se crean operaciones nuevas, pero las existentes
  se ven y se pueden terminar.
- Lo terminado conserva quién lo hizo y con qué se asignó, aunque después cambie la jornada.
- Las plantillas son puntos de partida editables, no planes comerciales.

### Cómo se añade una funcionalidad u opción (obligatorio)

1. Textos en `src/content/catalog/es/` y comportamiento en `src/features/catalog/catalog.ts`.
2. Valor en cada plantilla y, si procede, pregunta y regla de recomendación (`recommend.ts`).
3. Efecto real en la oficina, en el móvil del trabajador y en el almacén, según corresponda. Lo simulado se
   identifica en la propia opción.
4. Ayuda, según «Sistema universal de ayuda».
5. Pruebas. `catalogo-logica.js` falla si una opción no tiene explicación o no cambia nada.

### Límites

- Solo Entregas y Recogidas funcionan. Las otras 16 aparecen como previstas y no se pueden activar.
- La configuración se recuerda en ese navegador. También las asignaciones habituales. Las operaciones de
  ejemplo y los cambios de cada día se pierden al recargar.
- En las demostraciones sueltas de Entregas y Recogidas, si aún no se ha tocado nada, cambiar la
  configuración vuelve a preparar los datos de ejemplo. En el panel de empresa no ocurre nunca.
- La vista previa para reorganizar propone la jornada más parecida o la de su zona. No calcula rutas ni
  carga, y usa las personas que esa jornada tenga en Asignaciones: avisa cuando cambian.
- La entrada es simulada: no hay cuentas, contraseñas, permisos ni varias empresas.
- Las empresas, personas, vehículos y delegaciones son ficticios y fijos: no se dan de alta los propios.
  La demostración tiene 6 trabajadores aunque se responda «Más de 100»: con flotas grandes se prueba la forma de
  organizarse, no el rendimiento ni la comodidad con cientos de jornadas.
- Los transportistas externos no tienen acceso propio como empresa ni liquidaciones.

## Sistema universal de ayuda (fase 2.2)

Funciona **sin inteligencia artificial, API ni servicios externos**, en toda la web.

| Pieza | Qué hace |
|---|---|
| Recorridos guiados | Sobre la interfaz real, por perfil. Practicar, anterior, siguiente, pausar, saltar, repetir |
| Chat | Preguntas guiadas y texto libre con sinónimos y faltas. «Llévame allí» y «Enséñame paso a paso» |
| Ayuda contextual | Icono junto a cada opción: qué hace, qué cambia, ejemplos y cuándo conviene |
| Configuración recomendada | Preguntas y reglas fijas. Explica cada cambio y pide permiso para sobrescribir |

### Cómo se amplía (obligatorio en cada funcionalidad)

1. `src/content/help/es/<módulo>.ts`: preguntas, con otras formas de decirlo, estado (disponible,
   simulado o futuro) y lugar al que lleva. La página comercial reutiliza esas mismas respuestas.
2. `tours.ts`: un recorrido por perfil. En la pantalla, `data-tour="…"` en lo que se resalta.
3. `tips.ts`: una explicación por opción, con `<InfoTip id="…" />` al lado.
4. `tree.ts` y `synonyms.ts`: preguntas guiadas y vocabulario.
5. Opciones y recomendaciones, en el catálogo central. El chat las lee de ahí.
6. En la pantalla, `useHelpScreen` para que la ayuda sepa dónde está la persona.

### Decisiones

- Si no sabe algo, lo dice y ofrece temas. Nunca inventa ni aparenta ser una persona o una IA.
- Un recorrido nunca se bloquea: si falta un elemento, lo avisa y se puede seguir.
- La bienvenida no es una ventana que interrumpa: es un aviso que se cierra.
- El botón se aparta al bajar por la página y vuelve al parar o al subir.
- Para traducir: otra carpeta junto a `es/`. Los textos de los propios botones de la ayuda y de las
  pantallas siguen en el código: habrá que extraerlos cuando se decida otro idioma.

### Límites

- Solo responde lo que está escrito. Las preguntas que falla no se registran en ningún sitio: hay que
  recogerlas preguntando a usuarios reales.
- El avance se guarda en cada navegador; no pasa de un dispositivo a otro.

## Pruebas automáticas

Están en `tests/`; instrucciones y cobertura en [`tests/README.md`](tests/README.md).

- `npm test` compila, arranca la web y lo prueba todo. `npm run test:logica` prueba solo la lógica.
- **Obligatorio en todas las fases** (decisión del propietario): conservarlas, ejecutarlas completas
  antes de cerrar o publicar, y añadir las de cada funcionalidad nueva.
- No se borran ni se rebajan para que pasen.
- Textos con cantidades: `count` de `src/features/common/text.ts`. Las pruebas fallan ante un «1 cambio(s)».
- `playwright` y `axe-core` son dependencias solo de desarrollo: no llegan a la web publicada.

## Identidad visual

**Logotipo:** "G" geométrica sobre un hexágono azul, dibujada en SVG (`components/ui/Logo.tsx`),
con "Gestio" en Inter extranegrita.

| Color | Valor | Uso |
|---|---|---|
| Azul eléctrico | `#002afb` | Principal: botones, iconos, destacados |
| Azul oscuro | `#0021cc` | Estado al pasar el cursor |
| Azul muy claro | `#eef3ff` / `#dfe8ff` | Fondos de iconos y botones suaves |
| Azul marino | `#050b2e` | Texto principal y bloques oscuros |
| Tinta media | `#252c4f` / `#555d7e` | Texto secundario |
| Blanco frío | `#fdfeff` | Fondo |
| Niebla | `#e7f0fd` | Fondo de secciones alternas |
| Línea | `#dbe2f1` | Bordes |
| Verde | `#0f9d4f` | Confirmaciones |

**Tipografía:** Inter (eje de tamaño óptico). Titulares en 800 con interletraje negativo.

**Estilo:** bordes redondeados, sombras suaves, iconos de línea, animaciones discretas
(desactivadas si el usuario pide menos movimiento). Sin emojis en la interfaz.

**Adaptación:** menú completo desde 1200 px y desplegable por debajo. Comprobado de 320 a
2560 px, en vertical y horizontal.

## Las 18 funcionalidades previstas

Ninguna está operativa. Entregas y Recogidas tienen página propia y demostración. Las seis primeras se muestran de
entrada.

1. Entregas — estado y confirmación de cada entrega.
2. Recogidas — planificación y registro por trabajador.
3. Incidencias — aviso con descripción, foto y seguimiento.
4. Documentación — albaranes y justificantes por servicio.
5. Gestión de almacén — entradas, salidas y preparación.
6. Informes y estadísticas — resúmenes para la oficina.
7. Devoluciones — motivo y estado.
8. Fotografías — vinculadas a entrega o incidencia.
9. Gestión de rutas — paradas y asignación.
10. Trabajadores — altas y permisos.
11. Vehículos — ficha, asignaciones y revisiones.
12. Combustible — repostajes por vehículo y trabajador.
13. Gastos — con justificante.
14. Firmas — del destinatario en el móvil.
15. Notificaciones — cambios, incidencias y tareas.
16. Automatizaciones — reglas para tareas repetitivas.
17. Formularios personalizados — campos por empresa.
18. Integraciones — con otras aplicaciones.

## Fases de desarrollo

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Web comercial y páginas legales | Publicada |
| 2.1 | Entregas: página comercial y demostración con datos ficticios | Aprobada y cerrada (23-12-2026) |
| 2.2 | Recogidas: página comercial y demostración. Sistema universal de ayuda. Configuración inicial y permanente de la empresa | Aprobada y cerrada (24-12-2026) |
| 2 (resto) | Plataforma visual de las demás funcionalidades | Sin autorizar |
| 3 | Conexión de servicios reales | Sin autorizar |

- Se mantienen las 18 funcionalidades mientras el propietario no apruebe la propuesta.
- Gestio se especializa en transporte y logística. Sustituye a la decisión anterior de servir a distintos sectores.
- La arquitectura sigue siendo reutilizable: el núcleo común no depende de una mercancía ni de una actividad.
- Conviene contrastar los primeros módulos con varias empresas de transporte reales.

## Decisiones tomadas

- Los textos y el menú siguen la especificación escrita; la imagen de referencia manda en el estilo.
- Sin precios ni pagos. Los nombres y contenidos de los planes son provisionales.
- **La web anterior se elimina por completo** (herramientas, plantilla Excel, AdSense, Cloudflare
  Web Analytics, Stripe, Supabase y Formspree). Solo se conserva el dominio. Las cuentas y bases
  de datos externas no se han tocado.
- Las direcciones antiguas responden 404. Única excepción: `/index.html` lleva a la portada.
- Los textos legales son nuevos y provisionales. No llevan correo hasta que exista uno de empresa.
  Conservan provisionalmente el nombre y la ciudad del titular (decisión del propietario).
- La fotografía actual es provisional.
- La maqueta del móvil usa proporciones de iPhone (9:19).

## Tareas pendientes

### En paneles externos (las hace el propietario; aplazadas al final)

Riesgo abierto mientras se aplazan: los enlaces de pago antiguos de Stripe siguen activos si no
se desactivan, y la web ya no entrega el archivo.

- [ ] **Stripe: desactivar los enlaces de pago de la plantilla Excel.** Sin la función de entrega,
      quien pague desde un enlace antiguo no recibirá el archivo.
- [ ] Revisar si algún comprador anterior necesita que se le envíe el archivo.
- [ ] Vercel: borrar `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` y
      `STRIPE_SECRET_KEY` (la web publicada ya no las usa).
- [ ] Formspree: desactivar el formulario antiguo (su identificador sigue en el historial de Git).
- [ ] Cloudflare: comprobar que no haya analítica de inserción automática en el dominio.
- [ ] Search Console: pedir la retirada de las direcciones antiguas si siguen apareciendo.

### Legal (revisión profesional antes de ofrecer el servicio)

- [ ] NIF, domicilio completo y forma jurídica del titular.
- [ ] Correo de empresa en aviso legal y privacidad: ahora **no hay ninguna vía de contacto**.
- [ ] Base jurídica y conservación de datos; contrato de encargo y transferencias con Vercel.
- [ ] Tratamiento de datos de la plataforma y del formulario, antes de activarlos.
- [ ] Términos de contratación y uso, antes de abrir registro o suscripciones.

### Producto y diseño

- [ ] Observar a repartidores y personal de oficina reales: la auditoría cuenta pasos, no mide a personas.
- [ ] **Documento de control digital (DeCA):** obligatorio en transporte público de mercancías y sin desarrollar. Confirmar
      excepciones con un profesional.
- [ ] Validar la especialización con empresas de transporte reales: todavía no se ha hecho.
- [ ] Activar el envío del formulario de contacto.
- [ ] Foto definitiva: mínimo 1600 px de ancho y uso comercial confirmado. La actual es un recorte
      retocado de la imagen de referencia (795 × 490 px).
- [ ] Imagen para compartir en redes (Open Graph).
- [ ] Valorar hacer privado el repositorio.
- [ ] Probar en Android real.

## Comandos y recuperación

```bash
npm install
npm run dev        # http://localhost:3000
npm run build
npm run typecheck
```

La web anterior sigue recuperable en el historial de Git (commit `f6c459a`):
`git switch --detach f6c459a`.
