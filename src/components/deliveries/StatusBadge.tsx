import { Badge, type Tone } from "@/components/demo/ui";
import { statusLabels, type StopStatus } from "@/features/deliveries/logic";

const tones: Record<StopStatus, Tone> = { pendiente: "neutral", reparto: "blue", completada: "green", parcial: "amber", rechazada: "red", no_realizada: "red" };

export function StatusBadge({ status }: { status: StopStatus }) {
  return <Badge tone={tones[status]}>{statusLabels[status]}</Badge>;
}
