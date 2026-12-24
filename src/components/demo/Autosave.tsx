import { CloudCheck } from "lucide-react";
import type { DraftState } from "@/features/common/drafts";

type Props = { draft: Pick<DraftState<unknown>, "recovered" | "kept" | "restart"> };
/** Al volver a algo empezado. */
export const Recovered = ({ draft }: Props) => draft.recovered && (
  <p role="status" className="rounded-xl bg-brand-50 p-3 text-sm">Sigues donde lo dejaste: no se ha borrado nada. <button type="button" className="min-h-11 font-semibold text-brand-600 underline" onClick={draft.restart}>Empezar de cero</button></p>
);
/** Dice que está guardado y, a la vez, que todavía no está hecho. */
export const Autosaved = ({ draft, pending = "Hasta que lo confirmes, sigue pendiente." }: Props & { pending?: string }) => draft.kept && (
  <p className="flex items-start gap-2 text-sm text-ink-500" data-tour="guardado-automatico"><CloudCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> <span>Guardado automático. Puedes salir y seguir después. {pending}</span></p>
);
