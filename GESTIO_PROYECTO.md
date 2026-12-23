# Gestio — Documento maestro del proyecto

> Fuente única de verdad. **Leer antes de trabajar y actualizar al cerrar cada fase.**
> El repositorio es público: no escribir aquí claves, datos personales ni datos de clientes.

Última actualización: 23-12-2026 · Fase 1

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

- **Fase 1 (página de inicio):** construida. Diseño general aprobado por el propietario desde
  iPhone; ajustes posteriores aplicados y pendientes de su revisión.
- **Rama de trabajo:** `claude/focused-mayer-4fkokx`. **Este documento y la web nueva solo están
  en esa rama**, no en `main`.
- **Producción:** sin cambios. Sirve `main` (commit `f6c459a`, la web anterior).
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

- La portada se genera como HTML estático. Solo la cabecera, las funciones y los avisos ejecutan
  JavaScript en el navegador.
- Textos y listas separados de la presentación (`src/content/`).
- Lo que aún no existe abre un único diálogo "En preparación".
- La portada no carga publicidad, analítica ni cookies, y no tiene base de datos.

Heredado de la web anterior (se mantiene mientras existan esas páginas):

- `src/pages/api/producto.js` y `verificar-pago.js` (Supabase y Stripe), sin cambios de código.
- Variables de entorno en Vercel: `SUPABASE_URL`, `SUPABASE_ANON_KEY`,
  `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`.

## Estructura de archivos

```
GESTIO_PROYECTO.md        Este documento
CLAUDE.md                 Instrucciones para las sesiones de trabajo
src/app/                  Portada, metadatos, estilos, icono, sitemap y robots
src/assets/               Fotografía principal
src/components/layout/    Cabecera y pie
src/components/sections/  Una sección de la portada por archivo
src/components/ui/        Logotipo, botones, encabezados y aviso "En preparación"
src/content/              Menú, funciones, sectores y preguntas frecuentes
src/pages/api/            Funciones de servidor heredadas
public/                   Contacto, legales y herramientas gratuitas (HTML)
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
| 1 | Página comercial de inicio | Construida, en revisión final |
| 2 en adelante | Sin definir | Pendiente de autorización |

**Propuesta de orden, no aprobada:** (2) base de datos, cuentas y separación entre empresas;
(3) panel de empresa mínimo; (4) PWA de trabajadores; (5) almacén; (6) panel del propietario;
(7) suscripciones y pagos.

**Recomendación antes de la fase 2:** recortar el primer producto a reparto (entregas, recogidas,
incidencias, fotos y firmas) y contrastarlo con varias empresas reales. Construir los 18 módulos
antes de tener un cliente es el principal riesgo del proyecto.

## Decisiones tomadas

- Los textos y el menú siguen la especificación escrita; la imagen de referencia manda en el estilo.
- Sin precios ni pagos en Gestio. Los nombres y contenidos de los planes son provisionales.
- La web no menciona la versión anterior: el cliente nuevo no la conoce.
- Las herramientas gratuitas se mantienen **provisionalmente**, enlazadas solo en el pie y fuera
  del sitemap. Probablemente se eliminen antes del lanzamiento.
- La fotografía actual es provisional.
- La maqueta del móvil usa proporciones de iPhone (9:19).
- `/index.html` redirige (307) a `/herramientas.html` porque las herramientas enlazan así.
- En contacto y páginas legales solo se cambiaron los enlaces de vuelta y la firma del pie.

## Tareas pendientes

Antes de publicar:

- [ ] Foto definitiva: mínimo 1600 px de ancho y uso comercial confirmado. La actual es un recorte
      retocado de la imagen de referencia (795 × 490 px).
- [ ] Imagen para compartir en redes (Open Graph).
- [ ] Rediseñar contacto, aviso legal y privacidad con la identidad nueva (hoy tienen el diseño
      anterior). Requiere autorización.
- [ ] Revisión legal: aviso legal y privacidad describen las herramientas gratuitas y AdSense, no
      una suscripción. Faltan política de cookies y términos. Verificar qué analítica cargan las
      páginas heredadas y que esté declarada.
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
