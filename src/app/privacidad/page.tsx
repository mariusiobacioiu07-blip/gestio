import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { owner } from "@/content/legal";

export const metadata: Metadata = {
  title: "Política de privacidad — Gestio",
  description: "Qué datos se tratan al visitar el sitio de Gestio.",
  alternates: { canonical: "/privacidad" },
};

const sections: LegalSection[] = [
  {
    id: "resumen",
    title: "Resumen",
    content: (
      <ul>
        <li>No hay registro ni cuentas de usuario.</li>
        <li>El formulario de contacto todavía no está operativo: no envía ni guarda datos.</li>
        <li>El sitio no muestra publicidad ni usa herramientas de analítica.</li>
      </ul>
    ),
  },
  {
    id: "responsable",
    title: "1. Responsable",
    content: (
      <p>
        El responsable del sitio es {owner.name}, con domicilio en {owner.location}. El correo de contacto para asuntos de privacidad se publicará cuando esté disponible.
      </p>
    ),
  },
  {
    id: "datos",
    title: "2. Datos que se tratan",
    content: (
      <p>
        El sitio está alojado en Vercel. Para servir las páginas, Vercel trata datos técnicos de la conexión, como la dirección IP y el tipo de navegador. No se recogen otros datos a través de este sitio.
      </p>
    ),
  },
  {
    id: "derechos",
    title: "3. Tus derechos",
    content: (
      <p>
        La normativa de protección de datos reconoce los derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad. También puedes presentar una reclamación ante la <a href="https://www.aepd.es">Agencia Española de Protección de Datos</a>.
      </p>
    ),
  },
  {
    id: "cambios",
    title: "4. Cambios",
    content: (
      <p>Antes de activar cuentas, formularios o pagos, este documento se completará para describir los tratamientos de datos que correspondan.</p>
    ),
  },
];

export default function Page() {
  return <LegalPage title="Política de privacidad" sections={sections} />;
}
