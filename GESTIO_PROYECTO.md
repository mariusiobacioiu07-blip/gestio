# Gestio — Documento maestro del proyecto

> Fuente única de verdad. **Leer antes de trabajar y actualizar al cerrar cada fase.**
> El repositorio es público: no escribir aquí claves, datos personales ni datos de clientes.

Última actualización: 23-12-2026 · Fase 1 aprobada; a la espera de instrucciones de la fase 2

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

- **Fase 1:** terminada. El propietario ha aprobado la limpieza de la web anterior.
- **Producción:** `main` (commit `f969552`) ya contiene la web limpia, publicada el 23-12-2026 tras
  autorizarlo el propietario. **No hay autorización para nuevas publicaciones**: cada una se pide
  aparte.
- **Vista previa:** Vercel la genera con cada push a la rama (requiere iniciar sesión en Vercel).
- **Revisión externa:** el propietario quiere un enlace compartido de la vista previa para que
  ChatGPT revise el diseño. Lo crea en Vercel (botón **Share** del despliegue, "Anyone with the
  link", enlace de la rama). No guardar ese enlace en este repositorio: es público.
- **Fase 2:** **no autorizada**. Se esperan las instrucciones del propietario.
- **No existe todavía:** base de datos, autenticación, registro, correo, envío del formulario,
  paneles, PWA, pagos ni almacenamiento.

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

## Estructura de archivos

```
GESTIO_PROYECTO.md        Este documento
CLAUDE.md                 Instrucciones para las sesiones de trabajo
src/app/                  Inicio, contacto, aviso-legal, privacidad, cookies, terminos y 404
src/assets/               Fotografía principal
src/components/layout/    Armazón común, cabecera y pie
src/components/sections/  Una sección de la portada por archivo
src/components/contact/   Formulario de contacto (demostración)
src/components/legal/     Plantilla de las páginas legales
src/components/ui/        Logotipo, botones, encabezados y aviso "En preparación"
src/content/              Menú, funciones, sectores, preguntas y titular
```

Orden de la portada: Hero, Funcionalidades, Cómo funciona, Sectores, Aplicación móvil, Panel
empresarial, Precios, Preguntas frecuentes, Contacto y pie.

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

Ninguna está desarrollada. Las seis primeras se muestran de entrada.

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
| 2 | Plataforma visual con datos ficticios, priorizando el reparto | Sin autorizar |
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
