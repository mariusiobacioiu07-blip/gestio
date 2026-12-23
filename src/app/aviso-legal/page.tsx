import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { owner } from "@/content/legal";

export const metadata: Metadata = {
  title: "Aviso legal — Gestio",
  description: "Titular y condiciones de este sitio web de Gestio.",
  alternates: { canonical: "/aviso-legal" },
};

const sections: LegalSection[] = [
  {
    id: "titular",
    title: "1. Titular del sitio",
    content: (
      <>
        <p>
          gestio.com.es es el sitio web de presentación de Gestio. Su titular es {owner.name}, con domicilio en {owner.location}.
        </p>
        <p>Los datos identificativos completos y el correo de contacto se incorporarán antes de finalizar este documento.</p>
      </>
    ),
  },
  {
    id: "proyecto",
    title: "2. Estado del proyecto",
    content: (
      <p>
        Gestio es una plataforma en desarrollo para empresas de transporte y logística. Todavía no se puede contratar, no admite registros y no hay pagos. Las funciones y pantallas que se muestran son las previstas y pueden cambiar; los datos que aparecen en las maquetas son ficticios.
      </p>
    ),
  },
  {
    id: "contenidos",
    title: "3. Contenidos",
    content: (
      <>
        <p>La información de este sitio es orientativa y no constituye una oferta comercial ni un compromiso de disponibilidad.</p>
        <p>Los contenidos no pueden reproducirse con fines comerciales sin autorización del titular o de quien tenga los derechos sobre ellos.</p>
      </>
    ),
  },
  {
    id: "legislacion",
    title: "4. Legislación aplicable",
    content: <p>Este aviso legal se rige por la legislación española.</p>,
  },
];

export default function Page() {
  return <LegalPage title="Aviso legal" sections={sections} />;
}
