"use client";

/** Reorganizar lo ya asignado: se ve antes cómo quedaría, se elige visita a visita y se confirma. */
import { ArrowRight, Shuffle } from "lucide-react";
import { useState } from "react";
import { usePager } from "@/components/demo/Pager";
import { Badge, inputClass, Segmented, Sheet } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { count, word } from "@/features/common/text";
import { itemJornada, jornada, suggestGroup, uses, vehicleName, wouldMove, type Reassign, type ReorderBy } from "@/features/deliveries/assign";
import type { DeliveryConfig } from "@/features/deliveries/config";
import { workerName } from "@/features/deliveries/logic";
import type { Data, Dim, Group, Unit } from "@/features/deliveries/types";

export type AssignedItem = { id: string; name: string; date: string; zone: string; assigned: Partial<Record<Unit, string>>; org?: Dim[] };
type Props = { data: Data; config: DeliveryConfig; noun: "entrega" | "visita"; items: AssignedItem[]; onReorganize: (moves: Reassign[]) => void; onDone: (text: string) => void };
const dayText = (day: string) => day.split("-").reverse().join("/");
/** Personas y vehículo, para comparar de un vistazo. */
const crewText = (data: Data, g?: Group) => (g ? [g.members.map((m) => workerName(data, m)).join(" y ") || "Sin personas", vehicleName(data, g.vehicleId)].filter(Boolean).join(" · ") : "Sin asignar");

export function Reorganize({ data, config, noun, items, onReorganize, onDone }: Props) {
  const [open, setOpen] = useState(false);
  const held = items.filter((i) => i.org);
  const zoned = uses(config, "zona");
  if (!held.length && !(zoned && items.length)) return null;
  const groups = [...new Map(held.map((i) => { const g = itemJornada(data, config, i); return [`${g?.name}|${crewText(data, g)}`, g] as const; })).values()];
  return (
    <div className="mt-3 rounded-2xl bg-brand-50 p-3" data-tour="reorganizar">
      {held.length > 0 ? (
        <>
          <h3 className="font-extrabold">{count(held.length, noun)} con la organización anterior</h3>
          <p className="text-sm text-ink-700">{word(held.length, "Sigue", "Siguen")} con {word(held.length, "su persona, su vehículo y su ruta", "las mismas personas, vehículos y rutas")}. La configuración nueva vale para lo que se cree a partir de ahora.</p>
          <ul className="my-2 space-y-1 text-sm">{groups.slice(0, 8).map((g) => <li key={`${g?.id}-${crewText(data, g)}`}><b>{g?.name}</b>: {crewText(data, g)}</li>)}{groups.length > 8 && <li>y {groups.length - 8} más.</li>}</ul>
        </>
      ) : <p className="mb-2 text-sm text-ink-700">Tener zonas no cambia de manos lo que ya está asignado. Si quieres repartirlo por zonas, puedes verlo antes de decidir.</p>}
      <button type="button" className={buttonClass("soft", "sm", "max-sm:whitespace-normal")} onClick={() => setOpen(true)}><Shuffle className="size-4 shrink-0" aria-hidden="true" /> Reorganizar lo ya asignado</button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Reorganizar lo ya asignado">
        {open && <Preview data={data} config={config} noun={noun} items={items} zoned={zoned} heldAny={held.length > 0} onCancel={() => setOpen(false)}
          onConfirm={(moves) => { onReorganize(moves); setOpen(false); onDone(`${count(moves.length, noun)} ${word(moves.length, "reorganizada", "reorganizadas")}. Sus documentos y su historial siguen igual.`); }} />}
      </Sheet>
    </div>
  );
}

function Preview({ data, config, noun, items, zoned, heldAny, onCancel, onConfirm }: { data: Data; config: DeliveryConfig; noun: string; items: AssignedItem[]; zoned: boolean; heldAny: boolean; onCancel: () => void; onConfirm: (moves: Reassign[]) => void }) {
  const [by, setBy] = useState<ReorderBy>(heldAny ? "personas" : "zona");
  /** Decisiones a mano: otra jornada, o vacío para dejarla como está. */
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const groups = data.groups[config.assignBy];
  const rows = items.map((item) => {
    const suggested = suggestGroup(data, config, item, item.zone, by);
    const groupId = chosen[item.id] ?? (wouldMove(config, item, suggested) ? suggested! : "");
    return { item, suggested, groupId, now: itemJornada(data, config, item), next: jornada(data, config, groupId, item.date) };
  }).filter((r) => r.item.org || r.item.id in chosen || wouldMove(config, r.item, r.suggested));
  const moves = rows.filter((r) => wouldMove(config, r.item, r.groupId)).map((r) => ({ id: r.item.id, groupId: r.groupId }));
  const { shown, pager } = usePager(rows, 20);
  return (
    <div className="space-y-3">
      <p className="text-ink-700">Todavía no ha cambiado nada. Revisa cómo quedaría y deja como está lo que prefieras.</p>
      {zoned && <Segmented label="Cómo reorganizar" value={by as string} onChange={(v) => { setBy(v as ReorderBy); setChosen({}); }} options={[...(heldAny ? [{ id: "personas", label: "Con las mismas personas si se puede" }] : []), { id: "zona", label: "Según la zona del cliente" }]} />}
      {rows.length === 0 && <p className="rounded-xl bg-white p-3 text-sm">Todo está ya con la jornada que le corresponde. No hay nada que reorganizar.</p>}
      <ul className="space-y-2" aria-label="Vista previa de los cambios">
        {shown.map(({ item, now, next, groupId }) => {
          const people = next && next.members.join() !== now?.members.join();
          return (
            <li key={item.id} className="space-y-2 rounded-2xl border border-line bg-white p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-base">{item.name}</b><span className="text-ink-500">{dayText(item.date)} · {item.zone}</span></div>
              <div className="grid gap-1 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                <p><span className="text-ink-500">Ahora:</span> <b>{now?.name}</b><span className="block">{crewText(data, now)}</span></p>
                <ArrowRight className="size-4 text-ink-500 max-sm:rotate-90" aria-hidden="true" />
                <p><span className="text-ink-500">Después:</span> {next ? <><b>{next.name}</b><span className="block">{crewText(data, next)}</span></> : <b>Se queda como está</b>}</p>
              </div>
              {people && <Badge tone="amber">Cambia de personas</Badge>}
              <select className={inputClass} aria-label={`Destino de ${item.name}, ${dayText(item.date)}`} value={groupId} onChange={(e) => setChosen({ ...chosen, [item.id]: e.target.value })}>
                <option value="">Dejar como está</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </li>
          );
        })}
      </ul>
      {pager}
      <p className="rounded-xl bg-green-50 p-3 text-sm text-green-900">Lo terminado no se toca. Los documentos, las fotos y el historial siguen en cada {noun}.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!moves.length} className={buttonClass("primary", "md", "disabled:opacity-40 max-sm:px-4 max-sm:whitespace-normal")} onClick={() => onConfirm(moves)}>{moves.length ? `Confirmar: reorganizar ${count(moves.length, noun)}` : "Nada que reorganizar"}</button>
        <button type="button" className={buttonClass("outline", "md")} onClick={onCancel}>Dejarlo todo como está</button>
      </div>
    </div>
  );
}
