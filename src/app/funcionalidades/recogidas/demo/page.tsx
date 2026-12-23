import type { Metadata } from "next";
import { PickupsDemo } from "@/components/pickups/DemoApp";

export const metadata: Metadata = {
  title: "Demostración de Recogidas — Gestio",
  description: "Demostración interactiva con datos ficticios del módulo Recogidas de Gestio.",
  alternates: { canonical: "/funcionalidades/recogidas/demo" },
  robots: { index: false, follow: true },
};

export default function Page() {
  return <PickupsDemo />;
}
