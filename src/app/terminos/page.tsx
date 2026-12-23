import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Términos y condiciones — Gestio",
  description: "Condiciones provisionales del sitio de Gestio, plataforma en desarrollo.",
  alternates: { canonical: "/terminos" },
};

const sections: LegalSection[] = [
  {
    id: "estado",
    title: "1. Servicio en desarrollo",
    content: <p>Gestio todavía no ofrece ningún servicio que se pueda contratar. No existen cuentas, suscripciones ni pagos.</p>,
  },
  {
    id: "uso",
    title: "2. Uso de este sitio",
    content: <p>Este sitio sirve para informar sobre el proyecto. Puedes consultarlo libremente, respetando la legislación aplicable.</p>,
  },
  {
    id: "condiciones",
    title: "3. Condiciones del servicio",
    content: <p>Las condiciones de contratación y uso de la plataforma se publicarán antes de abrir el registro o de ofrecer cualquier suscripción.</p>,
  },
];

export default function Page() {
  return <LegalPage title="Términos y condiciones" sections={sections} />;
}
