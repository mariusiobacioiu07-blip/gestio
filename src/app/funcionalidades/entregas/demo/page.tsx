import type { Metadata } from "next";
import { DeliveriesDemo } from "@/components/deliveries/DemoApp";

export const metadata: Metadata = {
  title: "Demostración de Entregas — Gestio",
  description: "Demostración interactiva con datos ficticios del módulo Entregas de Gestio.",
  alternates: { canonical: "/funcionalidades/entregas/demo" },
  robots: { index: false, follow: true },
};

export default function Page() {
  return <DeliveriesDemo />;
}
