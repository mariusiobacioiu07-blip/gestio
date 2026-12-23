import type { Notice } from "@/components/ui/ComingSoon";

export const site = {
  name: "Gestio",
  url: "https://gestio.com.es",
  title: "Gestio — Gestión de reparto y operaciones para empresas",
  description:
    "Plataforma en desarrollo para gestionar entregas, recogidas, incidencias y documentación de equipos en ruta.",
  contactHref: "/contacto",
};

// Con "/" delante para que funcionen desde cualquier página.
export const navigation = [
  { href: "/#inicio", label: "Inicio" },
  { href: "/#funcionalidades", label: "Funcionalidades" },
  { href: "/#sectores", label: "Sectores" },
  { href: "/#como-funciona", label: "Cómo funciona" },
  { href: "/#precios", label: "Precios" },
  { href: "/contacto", label: "Contacto" },
];

export const notices = {
  demo: {
    title: "La demo todavía no está disponible",
    message:
      "Estamos preparando la demo interactiva. Mientras tanto puedes ver una maqueta del panel con datos ficticios.",
    link: { href: "/#panel", label: "Ver la maqueta" },
  },
  trial: {
    title: "La prueba gratuita todavía no está abierta",
    message:
      "El registro de empresas está en preparación. No se recoge ningún dato ni se crea ninguna cuenta desde este botón.",
  },
  login: {
    title: "Inicio de sesión en preparación",
    message: "Las cuentas de empresa y de trabajador aún no existen. Este acceso se activará más adelante.",
  },
  help: {
    title: "Centro de ayuda en preparación",
    message: "Mientras tanto puedes consultar las preguntas frecuentes.",
    link: { href: "/#preguntas", label: "Ver preguntas" },
  },
} satisfies Record<string, Notice>;
