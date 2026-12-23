import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Política de cookies — Gestio",
  description: "Uso de cookies en el sitio de Gestio.",
  alternates: { canonical: "/cookies" },
};

const sections: LegalSection[] = [
  {
    id: "que-son",
    title: "1. Qué son las cookies",
    content: <p>Son pequeños archivos que un sitio web guarda en tu navegador para recordar información entre visitas o páginas.</p>,
  },
  {
    id: "uso",
    title: "2. Uso en este sitio",
    content: <p>Este sitio no instala cookies ni usa el almacenamiento local del navegador, y no carga publicidad ni analítica.</p>,
  },
  {
    id: "cambios",
    title: "3. Cambios",
    content: <p>Si en el futuro se incorporan cookies, se informará aquí y, cuando sea necesario, se pedirá tu consentimiento antes de usarlas.</p>,
  },
];

export default function Page() {
  return <LegalPage title="Política de cookies" sections={sections} />;
}
