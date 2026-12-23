import type { Metadata } from "next";
import { AccessDemo } from "@/components/access/Access";

export const metadata: Metadata = {
  title: "Primer acceso — Gestio",
  description: "Demostración de la configuración inicial de una empresa en Gestio, con datos ficticios.",
  alternates: { canonical: "/primer-acceso" },
  robots: { index: false, follow: true },
};

export default function Page() {
  return <AccessDemo />;
}
