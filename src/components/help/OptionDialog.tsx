"use client";

import { Footprints, HelpCircle } from "lucide-react";
import { Badge } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { groupOf, optionById, valueText } from "@/features/catalog/catalog";
import { listText } from "@/features/catalog/summary";
import { templates } from "@/features/pickups/config";
import { HelpDialog } from "./HelpDialog";
import { useHelp } from "./HelpProvider";

/** Información ampliada de una opción del catálogo. */
export function OptionDialog({ id }: { id: string }) {
  const { setActive } = useHelp();
  const option = optionById(id);
  const { text } = option;
  const choosing = option.kind === "una" ? "Solo puede haber una opción elegida en esta pregunta." : groupOf(option.group).choosing;
  const tour = option.tour ?? "configuracion.inicio";
  const values = option.scopes ? undefined : templates.map((t) => `${t.name}: ${valueText(option, option.read(t.config)).toLowerCase()}`);
  const part = (title: string, content: React.ReactNode) => <section><h3 className="mb-1 font-extrabold">{title}</h3>{content}</section>;
  return (
    <HelpDialog title={option.name} note={groupOf(option.group).title} onClose={() => setActive(undefined)}>
      <div className="min-h-0 space-y-4 overflow-y-auto p-4 pb-6" tabIndex={0} role="region" aria-label="Explicación">
        <p className="text-lg">{text.short}</p>
        {option.simulated && <Badge tone="blue">Simulado en la demostración</Badge>}
        {part("Qué hace exactamente", <p>{text.long}</p>)}
        {part("Para qué sirve", <p>{text.benefit}</p>)}
        {part("Qué empresas pueden necesitarla", <p>{text.who}</p>)}
        {part("Cómo afecta a tus empleados", <p>{text.staff}</p>)}
        {part("Ejemplo", <p>{text.example}</p>)}
        {part("Requisitos y combinaciones", (
          <ul className="list-disc space-y-1 pl-5">
            {option.requires?.map((r) => <li key={r.id}>Necesita «{optionById(r.id).name}». {r.why}</li>)}
            <li>{choosing}</li>
            {option.simulated && <li>{option.simulated}</li>}
          </ul>
        ))}
        {part("Dónde lo notarás", <p>{option.effect}</p>)}
        {values && part("En las plantillas", <p>{listText(values)}.</p>)}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass("primary", "sm")} onClick={() => setActive({ kind: "tour", id: tour, step: 0 })}><Footprints className="size-4" aria-hidden="true" /> Ver el tutorial</button>
          <button type="button" className={buttonClass("soft", "sm")} onClick={() => setActive({ kind: "chat", view: "preguntar", article: option.article })}><HelpCircle className="size-4" aria-hidden="true" /> Preguntar</button>
        </div>
      </div>
    </HelpDialog>
  );
}
