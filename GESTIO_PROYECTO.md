# Gestio — Documento maestro del proyecto

> Fuente única de verdad. **Leer antes de trabajar y actualizar al cerrar cada fase.**
> El repositorio es público: no escribir aquí claves, datos personales ni datos de clientes.

Última actualización: 23-12-2026 · Fase 2.1 (Entregas) aprobada y cerrada; a la espera de instrucciones de la fase 2.2

## Normas de trabajo

- Se trabaja por fases. **Ninguna fase empieza sin autorización expresa del propietario.**
- No se publica en producción ni se tocan DNS sin autorización.
- No se contratan servicios de pago.
- No se inventan testimonios, clientes, cifras, certificaciones ni colaboradores.
- No se presenta como disponible nada que no esté desarrollado.

## Objetivo

Plataforma SaaS multiempresa, por suscripción, para digitalizar y automatizar las operaciones de
empresas. Dominio: **gestio.com.es**. Cada empresa activará las funciones que necesiten sus
trabajadores.

Componentes previstos:

1. Web comercial.
2. Panel de administración para empresas.
3. Aplicación móvil PWA para trabajadores (Android y iPhone).
4. Panel de gestión de almacén.
5. Panel privado del propietario de Gestio.
6. Base de datos centralizada y sincronización.
7. Módulos configurables por sector.

## Estado actual

- **Fase 1:** terminada y aprobada.
- **Fase 2.1 (Entregas):** terminada, publicada en `main` y **aprobada por el propietario** como
  demostración interactiva (23-12-2026). No modificar sin que lo pida.
- **Fase 2.2:** sin instrucciones todavía. **No empezar.**
- **Publicaciones:** cada una se autoriza aparte. Las autorizaciones de la fase 2.1 no valen para
  las siguientes.
- **Vista previa:** Vercel la genera con cada push a la rama (requiere iniciar sesión en Vercel).
- **Revisión externa:** el propietario quiere un enlace compartido de la vista previa para que
  ChatGPT revise el diseño. Lo crea en Vercel (botón **Share** del despliegue, "Anyone with the
  link", enlace de la rama). No guardar ese enlace en este repositorio: es público.
- **Siguiente funcionalidad:** **no autorizada**. No empezar Recogidas ni ninguna de las otras 17.
- **No existe todavía:** base de datos, autenticación, registro, correo, envío del formulario,
  paneles reales, PWA, pagos, almacenamiento ni ninguna integración. Los paneles de Entregas son
  una demostración.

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
- La demostración de Entregas se ejecuta entera en el navegador y guarda el estado solo en
  memoria: ni cookies ni almacenamiento local, y se pierde al recargar.

## Estructura de archivos

```
GESTIO_PROYECTO.md        Este documento
CLAUDE.md                 Instrucciones para las sesiones de trabajo
src/app/                  Inicio, contacto, aviso-legal, privacidad, cookies, terminos y 404
src/app/funcionalidades/  Página comercial de cada módulo y su demostración (/demo, noindex)
src/features/deliveries/  Entregas sin interfaz: tipos, opciones, datos de ejemplo y lógica
src/components/demo/      Piezas reutilizables para cualquier demostración
src/components/deliveries/ Pantallas de Entregas: asistente, empresa, trabajador y almacén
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
| Asistente y plantillas | `SetupWizard.tsx`, `config.ts` | Ligado a Entregas |
| Dos móviles, trabajo sin cobertura y cola | `store.tsx` | Ligado a Entregas |
| Reglas, archivos con nombre y envíos | `logic.ts`, `Sends.tsx` | Ligado a Entregas |
| Coincidencias y discrepancias | `discrepancies.ts`, `Discrepancies.tsx` | Ligado a Entregas |
| Importación y escaneo | `ImportSimulator.tsx`, `ScanSimulator.tsx` | Ligado a Entregas |

Lo «ligado a Entregas» usa sus tipos de datos (visitas, facturas, líneas). Al llegar la siguiente
funcionalidad hay que extraer la parte común en lugar de copiarla, y repetir las pruebas de Entregas.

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
- Se puede empezar con la plantilla Profesional sin pasar por el asistente. Los siete pasos quedan
  como configuración avanzada.
- **Asignación:** se elige un criterio principal (trabajador, conductor y ayudante, equipo, vehículo,
  ruta o zona) y complementos: por fecha, reparto automático por zona y coger entregas libres. Cada
  criterio reparte las mismas visitas de forma distinta. Sustituye a la selección múltiple anterior,
  que producía combinaciones contradictorias.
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

## Pruebas automáticas

Están en `tests/`; instrucciones y cobertura en [`tests/README.md`](tests/README.md).

- `npm test` compila, arranca la web y lo prueba todo. `npm run test:logica` prueba solo la lógica.
- **Obligatorio en todas las fases** (decisión del propietario): conservarlas, ejecutarlas completas
  antes de cerrar o publicar, y añadir las de cada funcionalidad nueva.
- No se borran ni se rebajan para que pasen.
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

Ninguna está operativa. Entregas tiene página propia y demostración. Las seis primeras se muestran de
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
| 2 (resto) | Plataforma visual de las demás funcionalidades | Sin autorizar |
| 3 | Conexión de servicios reales | Sin autorizar |

- Se mantienen las 18 funcionalidades.
- Gestio es una plataforma modular y configurable para distintos sectores.
- El reparto se desarrolla primero, pero no puede condicionar el núcleo común.
- Conviene contrastar los primeros módulos con varias empresas de reparto reales.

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
