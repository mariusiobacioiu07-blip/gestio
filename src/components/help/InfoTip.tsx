"use client";

import { Info } from "lucide-react";
import { tips } from "@/content/help/es/tips";
import { useHelp } from "./HelpProvider";

/** Icono de información junto a una opción. Se abre al pulsar, no al pasar el ratón. */
export function InfoTip({ id }: { id: string }) {
  const { setActive } = useHelp();
  const tip = tips.find((t) => t.id === id);
  if (!tip) throw new Error(`Falta la ayuda «${id}»`);
  return (
    <button type="button" aria-haspopup="dialog" aria-label={`Qué significa: ${tip.title}`} data-tour={`ayuda-${id}`} onClick={() => setActive({ kind: "tip", id })}
      className="grid size-11 shrink-0 place-items-center rounded-full text-brand-600 hover:bg-brand-50">
      <Info className="size-5" aria-hidden="true" />
    </button>
  );
}
