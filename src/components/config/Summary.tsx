"use client";

import { Check } from "lucide-react";
import { Panel } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { summary } from "@/features/catalog/summary";
import type { GroupId } from "@/features/catalog/types";
import type { PickupConfig } from "@/features/pickups/config";

/** «Tu empresa trabajará con…», con acceso a cambiar cada apartado. */
export function ConfigSummary({ config, onEdit, title = "Tu empresa trabajará con:" }: { config: PickupConfig; onEdit: (group: GroupId) => void; title?: string }) {
  return (
    <Panel title={title}>
      <ul className="divide-y divide-line" data-tour="resumen">
        {summary(config).map(({ group, lines }) => (
          <li key={group.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h3 className="font-extrabold">{group.title}</h3>
              <ul className="mt-1 space-y-1 text-sm text-ink-700">
                {(lines.length ? lines : ["Ninguna por ahora"]).map((l) => <li key={l} className="flex items-start gap-2"><Check className={`mt-0.5 size-4 shrink-0 ${lines.length ? "text-green-800" : "opacity-0"}`} aria-hidden="true" /><span className="min-w-0 break-words">{l}</span></li>)}
              </ul>
            </div>
            <button type="button" onClick={() => onEdit(group.id)} className={buttonClass("soft", "sm", "shrink-0 self-start")}>Modificar<span className="sr-only"> {group.title}</span></button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
