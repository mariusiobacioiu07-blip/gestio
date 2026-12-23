import type { Notice } from "@/components/ui/ComingSoon";

export const site = {
  name: "Gestio",
  url: "https://gestio.com.es",
  title: "Gestio — Gestión de reparto y operaciones para empresas",
  description:
    "Plataforma en desarrollo para gestionar entregas, recogidas, incidencias y documentación de equipos en ruta.",
  /** Formulario de contacto ya existente (envía mediante Formspree). */
  contactHref: "/contacto.html",
  freeToolsHref: "/herramientas.html",
};

export const navigation = [
  { href: "#inicio", label: "Inicio" },
  { href: "#funcionalidades", label: "Funcionalidades" },
  { href: "#sectores", label: "Sectores" },
  { href: "#como-funciona", label: "Cómo funciona" },
  { href: "#precios", label: "Precios" },
  { href: "#contacto", label: "Contacto" },
];

const contactLink = { href: site.contactHref, label: "Contactar" };

export const notices = {
  demo: {
    title: "La demo todavía no está disponible",
    message:
      "Estamos preparando la demo interactiva. Mientras tanto puedes ver una maqueta del panel con datos ficticios.",
    link: { href: "#panel", label: "Ver la maqueta" },
  },
  trial: {
    title: "La prueba gratuita todavía no está abierta",
    message:
      "El registro de empresas está en preparación. No se recoge ningún dato ni se crea ninguna cuenta desde este botón.",
    link: contactLink,
  },
  login: {
    title: "Inicio de sesión en preparación",
    message: "Las cuentas de empresa y de trabajador aún no existen. Este acceso se activará más adelante.",
  },
  cookies: {
    title: "Política de cookies en preparación",
    message:
      "Esta página de inicio no instala cookies propias ni publicitarias. El texto específico se publicará antes del lanzamiento.",
    link: { href: "/privacidad.html", label: "Ver privacidad" },
  },
  terms: {
    title: "Términos y condiciones en preparación",
    message: "Se publicarán antes de ofrecer cualquier suscripción.",
  },
  help: {
    title: "Centro de ayuda en preparación",
    message: "Mientras tanto puedes consultar las preguntas frecuentes o escribirnos.",
    link: contactLink,
  },
} satisfies Record<string, Notice>;
