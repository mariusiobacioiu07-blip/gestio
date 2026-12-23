# Gestio

Sitio de [gestio.com.es](https://gestio.com.es): página comercial de Gestio (plataforma en desarrollo)
más las herramientas gratuitas que ya existían.

## Puesta en marcha

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # compilación de producción
npm run typecheck
```

Requiere Node 20.9 o superior.

## Estructura

```
src/app/                  Portada, metadatos, sitemap, robots
src/components/layout/    Cabecera y pie
src/components/sections/  Una sección de la portada por archivo
src/components/ui/        Logotipo, botones, encabezados, aviso "En preparación"
src/content/              Textos y listas (menú, funciones, sectores, preguntas)
src/pages/api/            Funciones de servidor que ya existían (Stripe y Supabase)
public/                   Páginas HTML anteriores, servidas en las mismas URL
docs/DECISIONES.md        Decisiones técnicas y pendientes
```

## Variables de entorno (solo en Vercel, nunca en el código)

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`.
Las usan únicamente `/api/producto` y `/api/verificar-pago`. La portada no necesita ninguna.
