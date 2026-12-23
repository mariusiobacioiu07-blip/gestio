import type { Metadata } from "next";
import { LegalPage, Pending, type LegalSection } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Política de cookies — Gestio",
  description: "Cookies y tecnologías similares que se usan en gestio.com.es.",
  alternates: { canonical: "/cookies" },
};

const sections: LegalSection[] = [
  {
    id: "que-son",
    title: "1. Qué son las cookies",
    content: (
      <p>Son pequeños archivos que un sitio web guarda en tu navegador para recordar información entre visitas o páginas.</p>
    ),
  },
  {
    id: "paginas",
    title: "2. Inicio, contacto y páginas legales",
    content: (
      <p>
        Estas páginas no instalan cookies ni usan el almacenamiento local del navegador, y no cargan publicidad ni analítica. Solo al enviar el formulario de contacto se transmiten sus datos a Formspree.
      </p>
    ),
  },
  {
    id: "herramientas",
    title: "3. Herramientas gratuitas",
    content: (
      <>
        <ul>
          <li><strong>Google AdSense:</strong> Google y sus socios pueden instalar cookies publicitarias para mostrar anuncios y medir su rendimiento.</li>
          <li><strong>Cloudflare Web Analytics:</strong> mide visitas. Según Cloudflare, no usa cookies ni almacenamiento local.</li>
        </ul>
        <Pending>
          hacer el inventario real de cookies (nombre, proveedor, finalidad y duración) en el sitio publicado. No hay un sistema para aceptar o rechazar las cookies publicitarias: debe implantarse o retirarse la publicidad.
        </Pending>
      </>
    ),
  },
  {
    id: "pago",
    title: "4. Pago de la plantilla de Excel",
    content: <p>El pago se realiza en la web de Stripe, que aplica su propia política de cookies.</p>,
  },
  {
    id: "gestion",
    title: "5. Cómo gestionarlas",
    content: (
      <p>
        Puedes borrar o bloquear las cookies desde los ajustes de tu navegador. Para los anuncios de Google, también desde la <a href="https://adssettings.google.com">configuración de anuncios</a>.
      </p>
    ),
  },
];

export default function Page() {
  return <LegalPage title="Política de cookies" sections={sections} />;
}
