import { Armchair, Factory, Handshake, Package, Route, Snowflake, Truck, Undo2, UserRound, Van, Warehouse, type LucideIcon } from "lucide-react";

/** A quién se dirige Gestio: transporte, distribución y logística de mercancías. */
export const sectors: { name: string; icon: LucideIcon }[] = [
  { name: "Transportistas autónomos", icon: UserRound },
  { name: "Transporte de mercancías", icon: Truck },
  { name: "Distribución con flota propia", icon: Van },
  { name: "Mensajería y paquetería", icon: Package },
  { name: "Reparto de última milla", icon: Route },
  { name: "Mayoristas y fabricantes", icon: Factory },
  { name: "Mudanzas", icon: Armchair },
  { name: "Operadores logísticos", icon: Warehouse },
  { name: "Transporte frigorífico", icon: Snowflake },
  { name: "Logística inversa y devoluciones", icon: Undo2 },
  { name: "Conductores subcontratados", icon: Handshake },
];
