# Pruebas de Gestio

Protegen lo ya aprobado. Se ejecutan en cada fase, junto con las de la fase nueva.

## Preparar (una vez por equipo)

Requiere Node 22 o posterior.

```bash
npm install
npx playwright install chromium
```

En las sesiones de Claude Code en la nube, Chromium ya está instalado: basta con `npm install`.
Para usar otro ejecutable de Chrome: `NAVEGADOR=/ruta/a/chrome npm test`.

## Ejecutar

| Orden | Qué hace | Duración aproximada |
|---|---|---|
| `npm test` | Compila la web, la arranca en un puerto libre, ejecuta todo y la cierra | 2 minutos |
| `npm run test:logica` | Solo la lógica, sin navegador ni compilación | 5 segundos |
| `npm test -- entregas` | Todas las de Entregas | 1-2 minutos |
| `npm test -- web` | Todas las de navegador | 2 minutos |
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
4. Cada error corregido añade una comprobación que lo habría detectado.

## Límites

- Solo se usa Chromium. **No sustituyen** a probar en Safari con un iPhone real ni en Android real.
- Detectan desbordes, recortes y problemas de accesibilidad automáticos, pero no si un diseño ha
  quedado feo: no comparan imágenes.
- Se ejecutan a mano; no hay integración continua que las lance con cada cambio.
