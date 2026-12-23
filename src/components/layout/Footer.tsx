import { ComingSoonButton, type Notice } from "@/components/ui/ComingSoon";
import { Logo } from "@/components/ui/Logo";
import { notices, site } from "@/content/site";

type Item = { label: string } & ({ href: string } | { notice: Notice });

const columns: { title: string; items: Item[] }[] = [
  {
    title: "Producto",
    items: [
      { label: "Funcionalidades", href: "#funcionalidades" },
      { label: "Sectores", href: "#sectores" },
      { label: "Cómo funciona", href: "#como-funciona" },
      { label: "Precios", href: "#precios" },
    ],
  },
  {
    title: "Contacto y ayuda",
    items: [
      { label: "Contacto", href: site.contactHref },
      { label: "Ayuda", notice: notices.help },
      { label: "Preguntas frecuentes", href: "#preguntas" },
      { label: "Herramientas gratuitas", href: site.freeToolsHref },
    ],
  },
  {
    title: "Legal",
    items: [
      { label: "Aviso legal", href: "/aviso-legal.html" },
      { label: "Política de privacidad", href: "/privacidad.html" },
      { label: "Política de cookies", notice: notices.cookies },
      { label: "Términos y condiciones", notice: notices.terms },
    ],
  },
];

const linkClass = "inline-block py-2 text-left text-ink-500 transition-colors hover:text-brand-600";

export function Footer() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-3 lg:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="sm:col-span-3 lg:col-span-1">
          <Logo />
          <p className="mt-4 max-w-xs leading-relaxed text-ink-500">
            Plataforma en desarrollo para digitalizar las operaciones de empresas con equipos en ruta.
          </p>
        </div>
        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="font-bold">{column.title}</h2>
            <ul className="mt-3">
              {column.items.map((item) => (
                <li key={item.label}>
                  {"href" in item ? (
                    <a href={item.href} className={linkClass}>
                      {item.label}
                    </a>
                  ) : (
                    <ComingSoonButton notice={item.notice} className={linkClass}>
                      {item.label}
                    </ComingSoonButton>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <p className="container-page py-6 text-sm text-ink-500">
          © {new Date().getFullYear()} Gestio. Todos los derechos reservados.
        </p>
      </div>
    </footer>
  );
}
