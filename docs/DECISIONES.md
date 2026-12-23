# Decisiones técnicas — Fase 1 (portada)

## Versión anterior y recuperación

- La versión anterior es el commit `f6c459a` de `main`, que esta rama no modifica.
- La portada antigua se conserva íntegra en `public/herramientas.html` (solo cambian
  `canonical` y `og:url`).
- Para revisar el árbol anterior: `git switch --detach f6c459a`.

## Arquitectura

- **Next.js (App Router) + TypeScript + Tailwind CSS v4.** La portada se genera como HTML
  estático; solo cabecera, funciones y avisos ejecutan JavaScript en el navegador.
- **Contenido separado de la presentación** en `src/content/`.
- **Un único diálogo** (`<dialog>` nativo) para todo lo que aún no existe.
- **`src/pages/api/`**: las dos funciones de servidor se han movido sin cambiar su código.
  El enrutador `pages` admite la misma firma `(req, res)`.
- **`public/`**: las páginas HTML anteriores se sirven en las mismas URL.
- `/index.html` redirige (temporalmente, 307) a `/herramientas.html`, porque las
  herramientas enlazan a `index.html` como su portada.
- `vercel.json` fija `"framework": "nextjs"`; la reescritura `/productos/:slug` pasa a
  `next.config.ts`.

## Diseño, accesibilidad y rendimiento

- Fuente Inter autoalojada (licencia OFL). Sin peticiones a Google Fonts.
- Iconos Lucide (licencia ISC). Logotipo dibujado en SVG propio.
- Menú completo a partir de 1200 px; por debajo, menú desplegable.
- Animaciones solo en CSS y desactivadas con `prefers-reduced-motion`.
- La portada nueva no carga AdSense, analítica ni cookies.

## Fotografía principal (provisional)

`src/assets/reparto-almacen.jpg` es un recorte de 795 × 490 px de la imagen de referencia,
con la tarjeta incrustada borrada. Se ve algo blanda en pantallas de alta densidad.
Antes de publicar hay que sustituirla por un original de al menos 1600 px de ancho cuyo
origen y licencia de uso comercial estén confirmados.

## Pendiente antes de publicar

- Foto definitiva.
- Revisar aviso legal y privacidad: describen las herramientas gratuitas y AdSense,
  no una plataforma por suscripción.
- Redactar política de cookies y términos y condiciones (hoy muestran "en preparación").
- Decidir el futuro de las herramientas gratuitas y de la plantilla Excel.
- Probar en un iPhone con Safari real (las pruebas automáticas usan Chromium).
