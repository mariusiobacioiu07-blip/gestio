/** Envío sin revisión: solo sale lo que cumple todas las condiciones que ha puesto la empresa. */
import { listed } from "../common/text";
import type { DeliveryConfig } from "./config";

/** Lo que se sabe de un registro al llegar a la empresa. `amount` falta en lo que no lleva importe. */
export type SendFacts = { complete: boolean; damaged: boolean; missingProofs: boolean; incident: boolean; amount?: number };

/** Condiciones que no se cumplen. Vacío: puede salir solo. */
export function autoFailures({ auto }: Pick<DeliveryConfig, "auto">, facts: SendFacts): string[] {
  return [
    auto.complete && !facts.complete && "no está completo",
    auto.undamaged && facts.damaged && "hay daños o desperfectos",
    auto.proofs && facts.missingProofs && "falta una prueba obligatoria",
    auto.noIncidents && facts.incident && "hay una incidencia abierta",
    auto.max > 0 && facts.amount !== undefined && facts.amount > auto.max && `supera los ${auto.max.toLocaleString("es-ES")} €`,
  ].filter((x): x is string => Boolean(x));
}

/** Si un expediente espera revisión y por qué. */
export function reviewFor(config: Pick<DeliveryConfig, "review" | "auto">, facts: () => SendFacts): { review: boolean; note?: string } {
  if (!config.review) return { review: false };
  if (!config.auto.on) return { review: true };
  const failures = autoFailures(config, facts());
  return failures.length
    ? { review: true, note: `Pendiente de revisión: ${listed(failures)}` }
    : { review: false, note: "Sale sin revisión: cumple las condiciones que ha puesto la empresa" };
}
