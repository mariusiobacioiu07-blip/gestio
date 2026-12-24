# Pruebas de Gestio

Protegen lo ya aprobado. Se ejecutan en cada fase, junto con las de la fase nueva.

## Preparar (una vez por equipo)

Probado con Node 22.

```bash
npm install
npx playwright install chromium
```

En las sesiones de Claude Code en la nube, Chromium ya está instalado: basta con `npm install`.
Para usar otro ejecutable de Chrome: `NAVEGADOR=/ruta/a/chrome npm test`.

## Ejecutar

| Orden | Qué hace | Duración aproximada |
|---|---|---|
| `npm test` | Compila la web, la arranca en un puerto libre, ejecuta todo y la cierra | 5 minutos |
| `npm run test:logica` | Solo la lógica, sin navegador ni compilación | 5 segundos |
| `npm test -- entregas` | Todas las de Entregas | 1-2 minutos |
| `npm test -- recogidas` | Todas las de Recogidas | 2 minutos |
| `npm test -- mercancia` | Mercancía y documentos de cada visita | 1 minuto |
| `npm test -- ayuda` | Todas las de la ayuda | 2 minutos |
| `npm test -- acceso` | Primer acceso, configuración y asignaciones | 2 minutos |
| `npm test -- web` | Todas las de navegador | 5 minutos |
| `npm test -- sitio inicio` | Solo las que se nombren | |
| `CAPTURAS=1 npm test -- entregas-diseno` | Guarda capturas en `.pruebas/capturas/` (no se suben) | 1 minuto |
| `BASE=https://www.gestio.com.es npm test -- entregas-recorrido` | Prueba la web publicada, sin compilar | 1 minuto |

Termina con `Todo correcto` y código 0. Si algo no se cumple, indica qué y termina con código 1.

## Qué cubre cada archivo

| Archivo | Cubre |
|---|---|
| `entregas-logica.js` | Lógica: datos, cantidades, asignación, importación, envíos, archivos, idempotencia. **Automatizaciones:** 99 combinaciones de reglas |
| `entregas-discrepancias.js` | **Discrepancias:** coincidencias, contradicciones, decisión, devoluciones, envíos bloqueados y rectificados, historial |
| `entregas-recorrido.js` | **Navegación** por la demostración: asistente, dos móviles, sin cobertura, discrepancia, almacén, reglas, reinicio |
| `entregas-diseno.js` | **Responsive** en 14 tamaños (320 a 1920 px, incluido 428×926) y accesibilidad con axe |
| `recogidas-logica.js` | Lógica: órdenes, intentos, saldos, reprogramación, anulación, imprevistas, almacén, dos móviles, envíos, plantillas, sectores y cada opción |
| `recogidas-recorrido.js` | **Escenarios A a F** en el navegador, alta, importación, visitas, configuración y reinicio |
| `recogidas-diseno.js` | **Responsive** en 14 tamaños, zonas táctiles y accesibilidad con axe |
| `custodia-logica.js` | **Simplificación:** mercancía no entregada (almacén, vehículo, traspaso), volver a entregar, confirmaciones conjuntas, envíos con condiciones y cierre de jornada |
| `bandeja-logica.js` | **Bandeja y volumen:** 1.000 facturas y 200 recogidas, resolución conjunta, quien suele ir, reparto, importación. Que programar no deje más trabajo sin asignar |
| `bandeja-recorrido.js` | **Bandeja y volumen en el navegador:** filtros, decisiones conjuntas, empresa grande, almacén. Que se vea todo antes de «Confirmar entrega» y no haya que escribir dos veces |
| `agilidad-logica.js` | **Agilidad:** qué cubre cada firma, recogidas juntas, cierre automático, resumen del día, listas pegadas, avisos pospuestos y preparar el día. Que nada se pierda, se duplique ni se dé por hecho sin estarlo |
| `agilidad-recorrido.js` | Lo mismo en el navegador, incluido lo empezado tras recargar y una firma por documento |
| `firmas-logica.js` | **Norma de firmas:** qué anula una firma y qué no, y que lo firmado y registrado no cambia con correcciones, discrepancias, nuevos intentos ni cambios de dirección |
| `firmas-recorrido.js` | Lo mismo en el navegador: aviso previo, cancelar, volver atrás, recargar, una firma por documento, firma propia reutilizada y envío rápido. **Todo formulario nuevo que se firme se añade aquí** |
| `mercancia-logica.js` | **Mercancía y documentos:** Supermercado La Plaza, todas las visitas y órdenes, las cuatro vistas, parciales, rechazos, registros distintos, permisos (también dentro del PDF) y que consultar no cambie nada |
| `mercancia-recorrido.js` | Lo mismo en el navegador: visor, gestos, descargas, versión sin precios, empresa, trabajador, ayudante y almacén, Recogidas y primer acceso |
| `catalogo-logica.js` | **Catálogo:** opciones sin explicación o sin efecto, dependencias, incompatibilidades, plantillas, resumen y guardado. **Recomendaciones:** ningún motivo afirma algo sin contestar, y la serie solo se exige si se pide. **Perfiles de transporte:** autónomo, pequeña distribución, palés, gran empresa, subcontratas y ninguna funcionalidad útil |
| `asignacion-logica.js` | **Asignación combinable:** todas las combinaciones. **Cambiar la configuración no modifica ninguna operación existente**; reorganizar solo toca lo elegido. Habituales e historial |
| `acceso-recorrido.js` | **Primer acceso** completo, Configuración, asignaciones de cada día, reorganización con vista previa, habituales tras recargar y diferencias entre configuración y móvil del trabajador. Tres perfiles completos: autónomo, empresa con subcontratas y empresa a la que nada le sirve |
| `acceso-diseno.js` | **Responsive** del primer acceso y del panel en 14 tamaños, zonas táctiles y accesibilidad con axe |
| `ayuda-logica.js` | Buscador (sinónimos, faltas, desconocidas), árbol, contexto, progreso, recomendaciones y que todos los enlaces, anclas y contenidos existan |
| `ayuda-recorrido.js` | Cada recorrido guiado de principio a fin en 4 tamaños, práctica, pausa y repetición; chat; «Llévame allí»; explicaciones; configuración recomendada; que el botón no tape nada |
| `inicio.js` | **Regresión** de la página de inicio: menú, avisos, funciones, precios, preguntas |
| `inicio-diseno.js` | **Responsive** de la página de inicio en 25 tamaños |
| `sitio.js` | **Regresión** de todas las páginas: enlaces, cabecera y pie, sin cookies ni peticiones externas, formulario que no envía, 404, tamaños y accesibilidad |
| `direcciones-antiguas.js` | **Regresión:** las direcciones de la web anterior siguen sin existir |
| `apoyo.js`, `ejecutar.js` | Piezas comunes y lanzador |

## Normas para las siguientes fases

1. Ejecutar `npm test` completo antes de cerrar una fase y antes de publicar. No se publica con fallos.
2. No borrar, saltar ni rebajar una comprobación para que pase. Solo se cambia si el propietario ha
   cambiado ese comportamiento, y se explica en el commit.
3. Cada funcionalidad añade sus archivos (`recogidas-logica.js`, etc.) y se registra en `PRUEBAS`,
   dentro de `ejecutar.js`. Las páginas nuevas se añaden a `PAGES` en `sitio.js`.
4. Los textos con cantidades llevan singular y plural. Las pruebas de diseño fallan ante «1 cambio(s)» o «1 entregas».
5. Cada error corregido añade una comprobación que lo habría detectado.

6. **Cada funcionalidad nueva trae su ayuda** y se comprueba aquí. `ayuda-logica.js` y
   `ayuda-recorrido.js` recorren todo lo que haya en `src/content/help/`: los contenidos nuevos se
   prueban solos. Hay que añadir a mano sus preguntas reales con sinónimos y faltas.

7. **Cada opción nueva va en el catálogo central.** `catalogo-logica.js` las recorre todas: falla si falta
   la explicación o si marcarla no cambia nada.

## Límites

- Solo se usa Chromium. **No sustituyen** a probar en Safari con un iPhone real ni en Android real.
- Detectan desbordes, recortes y problemas de accesibilidad automáticos, pero no si un diseño ha
  quedado feo: no comparan imágenes.
- Se ejecutan a mano; no hay integración continua que las lance con cada cambio.
