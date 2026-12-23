import type { Notice } from "@/components/ui/ComingSoon";

export const site = {
  name: "Gestio",
  url: "https://gestio.com.es",
  title: "Gestio — Gestión diaria para empresas de transporte y logística",
  description:
    "Plataforma en desarrollo para empresas de transporte, distribución y logística: conductores, almacén y oficina en un solo lugar.",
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
  trial: {
    title: "La prueba gratuita todavía no está abierta",
    message:
      "El registro de empresas está en preparación. No se recoge ningún dato ni se crea ninguna cuenta desde este botón.",
  },
  login: {
    title: "Inicio de sesión en preparación",
    message: "Las cuentas de empresa y de trabajador aún no existen. Este acceso se activará más adelante.",
  },
} satisfies Record<string, Notice>;
