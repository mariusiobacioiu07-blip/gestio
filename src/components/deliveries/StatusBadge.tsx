import { Badge, type Tone } from "@/components/demo/ui";
import { docStatusLabels, statusLabels, type DocStatus, type StopStatus } from "@/features/deliveries/logic";

const tones: Record<StopStatus, Tone> = { pendiente: "neutral", reparto: "blue", completada: "green", parcial: "amber", rechazada: "red", no_realizada: "red", discrepancia: "red" };

export function StatusBadge({ status }: { status: StopStatus }) {
  return <Badge tone={tones[status]}>{statusLabels[status]}</Badge>;
}

const docTones: Record<DocStatus, Tone> = { sin_envios: "neutral", bloqueada: "red", revision: "amber", enviando: "blue", error: "red", enviada: "green" };

export function DocBadge({ status }: { status: DocStatus }) {
  return <Badge tone={docTones[status]}>{docStatusLabels[status]}</Badge>;
}
