"use client";

import { ArrowLeft, ArrowRight, Check, Smartphone } from "lucide-react";
import { useMemo, useState } from "react";
import { OptionsProvider } from "@/components/config/Options";
import { GroupStep } from "@/components/config/steps";
import { ConfigSummary } from "@/components/config/Summary";
import { inputClass, Panel } from "@/components/demo/ui";
import { useHelpGroup } from "@/components/help/HelpProvider";
import { InfoTip } from "@/components/help/InfoTip";
import { buttonClass } from "@/components/ui/Button";
import { activeModules, groupOf, groupsFor } from "@/features/catalog/catalog";
import { advise, relevant } from "@/features/catalog/recommend";
import type { Access } from "@/features/catalog/storage";
import { workerCan } from "@/features/catalog/summary";
import type { GroupId } from "@/features/catalog/types";
import type { PickupConfig } from "@/features/pickups/config";
import { PickupsProvider } from "@/features/pickups/store";
import { Title } from "./Access";
import { TeamApp } from "./TeamApp";

/** Un apartado cada vez, con las recomendaciones a la vista. */
export function Adjust({ access, group, setGroup, change, onBack, onDone }: { access: Access; group: GroupId; setGroup: (id: GroupId) => void; change: (c: PickupConfig) => void; onBack: () => void; onDone: () => void }) {
  const list = groupsFor(activeModules(access.config));
  const index = Math.max(0, list.findIndex((g) => g.id === group));
  const now = groupOf(list[index].id);
  useHelpGroup(now.id);
  const advice = useMemo(() => (Object.keys(relevant(access.answers)).length ? advise(access.answers) : undefined), [access.answers]);
  return (
    <OptionsProvider config={access.config} change={change} advice={advice} compact>
      <div className="space-y-4" data-tour="apartado">
        <div>
          <p className="text-sm font-bold text-brand-600">Apartado {index + 1} de {list.length}</p>
          <div className="flex items-center gap-1"><Title>{now.title}</Title>{now.tip && <InfoTip id={now.tip} />}</div>
          <p className="mt-1 text-ink-700">{now.intro}</p>
          <p className="mt-2 rounded-xl bg-brand-50 p-3 text-sm">{now.choosing}</p>
        </div>
        <GroupStep key={now.id} group={now.id} />
        <div className="flex flex-wrap items-center gap-2" data-tour="moverse">
          <button type="button" onClick={() => (index ? setGroup(list[index - 1].id) : onBack())} className={buttonClass("outline", "md")}><ArrowLeft className="size-5" aria-hidden="true" /> Anterior</button>
          <button type="button" onClick={() => (index < list.length - 1 ? setGroup(list[index + 1].id) : onDone())} className={buttonClass("primary", "md", "ml-auto")}>{index < list.length - 1 ? "Siguiente" : "Ver el resumen"} <ArrowRight className="size-5" aria-hidden="true" /></button>
          <label className="w-full text-sm font-semibold text-ink-700 sm:w-auto">Ir a otro apartado
            <select className={`${inputClass} mt-1 font-normal`} value={now.id} onChange={(e) => (e.target.value === "resumen" ? onDone() : setGroup(e.target.value as GroupId))}>{list.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}<option value="resumen">Resumen final</option></select>
          </label>
        </div>
      </div>
    </OptionsProvider>
  );
}

export function Review({ access, today, onEdit, onBack, onDone }: { access: Access; today: string; onEdit: (id: GroupId) => void; onBack: () => void; onDone: () => void }) {
  return (
    <div className="space-y-4">
      <div><Title>Resumen de tu empresa</Title><p className="mt-1 text-ink-700">Se mantiene igual todos los días hasta que alguien de la oficina la cambie en Configuración. Si te has equivocado en algo, se corrige sin empezar de nuevo.</p></div>
      <ConfigSummary config={access.config} onEdit={onEdit} />
      <WorkerPreview config={access.config} today={today} />
      <div className="flex flex-wrap gap-2" data-tour="terminar-configuracion">
        <button type="button" onClick={onBack} className={buttonClass("outline", "md")}><ArrowLeft className="size-5" aria-hidden="true" /> Anterior</button>
        <button type="button" onClick={onDone} className={buttonClass("primary", "lg", "ml-auto")}><Check className="size-5" aria-hidden="true" /> Entrar en mi panel</button>
      </div>
    </div>
  );
}

/** La aplicación de verdad con esta configuración, no una imagen. */
export function WorkerPreview({ config, today }: { config: PickupConfig; today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Panel title="Así trabajará tu equipo">
      <ul className="mb-3 grid gap-1 text-sm sm:grid-cols-2">{workerCan(config).map((l) => <li key={l} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-green-800" aria-hidden="true" /> {l}</li>)}</ul>
      <button type="button" data-tour="vista-previa" aria-expanded={open} onClick={() => setOpen(!open)} className={buttonClass("soft", "md", "max-sm:px-3 max-sm:whitespace-normal")}><Smartphone className="size-5 shrink-0" aria-hidden="true" /> {open ? "Ocultar la aplicación" : "Probar la aplicación del trabajador"}</button>
      {open && <div className="mt-4 rounded-2xl bg-mist p-2 sm:p-4"><p className="mb-2 text-sm text-ink-500">Vista previa con datos de ejemplo. Lo que hagas aquí no afecta a tu panel.</p><PickupsProvider key={JSON.stringify(config)} today={today} config={config} live><TeamApp /></PickupsProvider></div>}
    </Panel>
  );
}
