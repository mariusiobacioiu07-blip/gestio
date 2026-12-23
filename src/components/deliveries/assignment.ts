import type { DeliveryConfig } from "@/features/deliveries/config";
import type { Data } from "@/features/deliveries/types";

/** El selector de asignación se nombra según cómo reparte el trabajo la empresa. */
export function assignmentOptions(data: Data, config: DeliveryConfig) {
  const modes = config.assignment;
  const worker = (id: string) => data.workers.find((w) => w.id === id)!.name;
  const vehicle = (id: string) => data.vehicles.find((v) => v.id === id)!.name;
  const label = modes.includes("ruta") ? "Ruta" : modes.includes("pareja") ? "Conductor y ayudante" : modes.includes("equipo") ? "Equipo" : modes.includes("vehiculo") ? "Vehículo" : modes.includes("trabajador") ? "Trabajador" : modes.includes("zona") ? "Zona" : "Jornada";
  const options = data.routes.map((r) => {
    const parts = [
      modes.includes("ruta") && r.name,
      (modes.includes("pareja") || modes.includes("equipo")) && `${worker(r.driverId)} y ${worker(r.helperId)}`,
      modes.includes("trabajador") && !modes.includes("pareja") && !modes.includes("equipo") && worker(r.driverId),
      modes.includes("vehiculo") && vehicle(r.vehicleId),
      modes.includes("zona") && `Zona ${r.zone}`,
    ].filter(Boolean);
    return { id: r.id, text: parts.join(" · ") || r.name };
  });
  return { label, options };
}
