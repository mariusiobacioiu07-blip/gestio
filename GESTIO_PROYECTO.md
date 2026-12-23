# Gestio — Documento maestro del proyecto

> Fuente única de verdad. **Leer antes de trabajar y actualizar al cerrar cada fase.**
> El repositorio es público: no escribir aquí claves, datos personales ni datos de clientes.

Última actualización: 23-12-2026 · Fase 1 publicada en producción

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

- **Fase 1:** completada y pendiente de revisión del propietario. Incluye inicio, contacto, aviso
  legal, privacidad y cookies con la misma identidad. El diseño de la portada ya está aprobado.
- **Fase 2:** definida a grandes rasgos, **no autorizada**.
- **Rama de trabajo:** `claude/focused-mayer-4fkokx`.
- **Producción:** el propietario autorizó el 23-12-2026 publicar la web nueva en `main`
  (gestio.com.es), aun con tareas de la lista "Antes de publicar" sin resolver. La web anterior es
  el commit `f6c459a`; se puede restaurar con "Instant Rollback" en Vercel. Cada publicación
  posterior en `main` necesita una autorización nueva.
- **Vista previa:** Vercel la genera con cada push a la rama (requiere iniciar sesión en Vercel).
- **No existe todavía:** base de datos de Gestio, autenticación, registro, paneles, PWA ni pagos
  de suscripción.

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

- Las cinco páginas públicas se generan como HTML estático y comparten armazón
  (`components/layout/SiteShell.tsx`): mismo encabezado, navegación y pie.
- El formulario de contacto envía a Formspree (el mismo formulario que ya se usaba), sin scripts
  externos.
- Textos y listas separados de la presentación (`src/content/`).
- Lo que aún no existe abre un único diálogo "En preparación".
- Las páginas nuevas no cargan publicidad, analítica ni cookies, y no hay base de datos.

Heredado de la web anterior (se mantiene mientras existan esas páginas):

- `src/pages/api/producto.js` y `verificar-pago.js` (Supabase y Stripe), sin cambios de código.
- Variables de entorno en Vercel: `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`.

## Estructura de archivos

```
GESTIO_PROYECTO.md        Este documento
CLAUDE.md                 Instrucciones para las sesiones de trabajo
src/app/                  Rutas: inicio, contacto, aviso-legal, privacidad y cookies
src/assets/               Fotografía principal
src/components/layout/    Armazón común, cabecera y pie
src/components/sections/  Una sección de la portada por archivo
src/components/contact/   Formulario de contacto
src/components/legal/     Plantilla legal y aviso "Pendiente de revisión"
src/components/ui/        Logotipo, botones, encabezados y aviso "En preparación"
src/content/              Menú, funciones, sectores, preguntas y datos del titular
src/pages/api/            Funciones de servidor heredadas
public/                   Herramientas gratuitas (HTML heredado)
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
| 1 | Web comercial: inicio, contacto y páginas legales | Completada, pendiente de aprobación |
| 2 | Inicio de la plataforma, priorizando el reparto | Sin autorizar |
| 3 en adelante | Resto de módulos, de forma progresiva | Sin definir |

**Decisión del propietario sobre la fase 2:**

- Se mantienen las 18 funcionalidades.
- Gestio es una plataforma modular y configurable para distintos sectores.
- Las funciones se desarrollan progresivamente, primero las relacionadas con el reparto.
- Se conserva una arquitectura universal: el reparto no puede condicionar el núcleo.

**Propuesta técnica para la fase 2, no aprobada:**

1. Núcleo común, independiente del sector: empresas (separación estricta de datos), usuarios,
   roles y activación de módulos por empresa.
2. Primeros módulos: entregas, recogidas, incidencias, fotografías y firmas.
3. Panel de empresa mínimo y PWA de trabajador para esos módulos.

Antes de construirlo conviene contrastar esos módulos con varias empresas de reparto reales.

## Decisiones tomadas

- Los textos y el menú siguen la especificación escrita; la imagen de referencia manda en el estilo.
- Sin precios ni pagos en Gestio. Los nombres y contenidos de los planes son provisionales.
- La web no menciona la versión anterior: el cliente nuevo no la conoce.
- Las herramientas gratuitas se mantienen **provisionalmente**, sin rediseñar, enlazadas solo en
  el pie y fuera del sitemap. Probablemente se eliminen antes del lanzamiento.
- La fotografía actual es provisional.
- La maqueta del móvil usa proporciones de iPhone (9:19).
- `/index.html` redirige (307) a `/herramientas.html` porque las herramientas enlazan así.
- "Contacto" del menú abre la página `/contacto`. Las direcciones antiguas terminadas en `.html`
  redirigen (307).
- Los textos legales conservan los datos que ya estaban publicados; no se ha añadido ningún dato
  del titular. Lo que falta está marcado en cada página como "Pendiente de revisión".
- Términos y condiciones no tiene página: el enlace muestra "En preparación".

## Tareas pendientes

Pendiente desde antes de publicar (la web ya está publicada, así que es prioritario):

- [ ] Foto definitiva: mínimo 1600 px de ancho y uso comercial confirmado. La actual es un recorte
      retocado de la imagen de referencia (795 × 490 px).
- [ ] Imagen para compartir en redes (Open Graph).
- [ ] Revisión legal profesional y **retirada de todos los avisos "Pendiente de revisión"**:
      NIF, domicilio y forma jurídica; condiciones de venta de la plantilla Excel; base jurídica,
      conservación y encargados (Formspree, Vercel, Google, Cloudflare, Stripe, Supabase).
- [ ] Consentimiento de cookies: las herramientas cargan AdSense sin forma de aceptar o rechazar.
      Implantarlo o quitar la publicidad.
- [ ] Redactar términos y condiciones.
- [ ] Usar un correo de empresa en lugar del publicado ahora (`src/content/legal.ts`).
- [ ] Enviar un mensaje de prueba real desde el formulario.
- [ ] Decidir si las páginas nuevas medirán visitas (hoy no miden nada) y declararlo.
- [ ] Decidir sobre herramientas gratuitas, plantilla Excel y sus ingresos (AdSense, Stripe).
      Si se eliminan: quitar también `/api`, `ads.txt`, las redirecciones y el enlace del pie.
- [ ] Valorar hacer privado el repositorio.
- [ ] Probar en Android real.

## Comandos y recuperación

```bash
npm install
npm run dev        # http://localhost:3000
npm run build
npm run typecheck
```

La web anterior está intacta en `main` (`f6c459a`): `git switch --detach f6c459a`.
