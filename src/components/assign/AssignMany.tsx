"use client";

/** Asignar o repartir muchas operaciones a la vez. Enseña cómo quedaría antes de aplicarlo y deja cambiar cualquiera. */
import { useState } from "react";
import { usePager } from "@/components/demo/Pager";
import { Field, inputClass } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { count, word } from "@/features/common/text";
import { jornada, type Reassign } from "@/features/deliveries/assign";
import { unitName, type DeliveryConfig } from "@/features/deliveries/config";
import { spread, usualGroups } from "@/features/deliveries/suggest";
import type { Data } from "@/features/deliveries/types";

export type Assignable = { id: string; name: string; date: string; shopId: string };
type Props = {
  data: Data;
  config: DeliveryConfig;
  items: Assignable[];
  noun: string;
  /** Trabajo que ya tiene cada jornada. */
  load: (groupId: string) => number;
  /** Visitas anteriores, para saber quién suele ir. Sin ellas se miran las entregas. */
  past?: Parameters<typeof usualGroups>[2];
  /** Jornada de la que sale el trabajo: no puede recibirlo. */
  from?: string;
  onConfirm: (moves: Reassign[], text: string) => void;
};
const usual = "habitual", share = "repartir";

export function AssignMany({ data, config, items, noun, load, past, from, onConfirm }: Props) {
  const unit = config.assignBy;
  const groups = data.groups[unit].filter((g) => g.id !== from);
  const suggest = usualGroups(data, config, past);
  const known = items.filter((i) => { const s = suggest(i.shopId); return s && s.groupId !== from; }).length;
  const [mode, setMode] = useState(known ? usual : items.length > 1 ? share : "");
  /** Cambios a mano sobre la propuesta. Vacío: se queda sin tocar. */
  const [own, setOwn] = useState<Record<string, string>>({});
  const zones = new Map(data.establishments.map((e) => [e.id, e.zone]));
  const spreadOut = mode === share
    ? new Map(spread(items.map((i) => ({ id: i.id, zone: zones.get(i.shopId) ?? "" })), groups.filter((g) => jornada(data, config, g.id, items[0]?.date)?.members.length).map((g) => ({ id: g.id, load: load(g.id), zones: jornada(data, config, g.id, items[0]?.date)?.zones }))).map((m) => [m.id, m.groupId]))
    : undefined;
  const target = (i: Assignable) => {
    if (own[i.id] !== undefined) return own[i.id];
    if (mode === usual) { const id = suggest(i.shopId)?.groupId; return id && id !== from ? id : ""; }
    return spreadOut ? (spreadOut.get(i.id) ?? "") : mode;
  };
  const moves = items.map((i) => ({ id: i.id, groupId: target(i) })).filter((m) => m.groupId);
  const totals = new Map<string, number>();
  for (const m of moves) totals.set(m.groupId, (totals.get(m.groupId) ?? 0) + 1);
  const left = items.length - moves.length;
  const { shown, pager } = usePager(items, 10);
  const name = (id: string) => groups.find((g) => g.id === id)?.name ?? "";
  const rows = [...totals].sort((a, b) => b[1] - a[1]);
  return (
    <div className="space-y-2 text-ink-900" data-tour="asignar-varias">
      <Field label={items.length > 1 ? `Quién se encarga de las ${items.length}` : unitName[unit]}>
        <select className={inputClass} value={mode} onChange={(e) => { setMode(e.target.value); setOwn({}); }}>
          <option value="">Elige…</option>
          {known > 0 && <option value={usual}>{items.length > 1 ? "Quien suele ir a cada cliente" : `Quien suele ir: ${name(suggest(items[0].shopId)!.groupId)}`}</option>}
          {items.length > 1 && <option value={share}>Repartir entre quienes menos llevan</option>}
          {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </Field>
      {moves.length > 0 && (
        <div className="rounded-xl bg-mist p-3 text-sm">
          <p className="font-bold">Quedaría así</p>
          <ul className="grid gap-x-4 sm:grid-cols-2">{rows.slice(0, 8).map(([id, n]) => <li key={id}>{name(id)}: <b>+{n}</b> <span className="text-ink-500">(tendría {load(id) + n})</span></li>)}</ul>
          {rows.length > 8 && <p>y {rows.length - 8} más.</p>}
        </div>
      )}
      {left > 0 && moves.length > 0 && <p className="text-sm font-semibold text-amber-900">{count(left, noun)} {from ? word(left, "se queda", "se quedan") + " donde " + word(left, "está", "están") : word(left, "sigue", "siguen") + " sin asignar"}{mode === usual ? ": nadie ha ido antes o es la misma jornada" : ""}.</p>}
      {items.length > 1 && (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-brand-600">Verlas una a una</summary>
          <ul className="space-y-2">{shown.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="min-w-0 font-semibold">{i.name}</span>
              <select className={`${inputClass} sm:max-w-56`} aria-label={`Quién se encarga de ${i.name}`} value={target(i)} onChange={(e) => setOwn({ ...own, [i.id]: e.target.value })}><option value="">Dejar como está</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></li>
          ))}</ul>
          {pager}
        </details>
      )}
      <button type="button" disabled={!moves.length} className={buttonClass("primary", "md", "w-full disabled:opacity-50 max-sm:whitespace-normal")}
        onClick={() => onConfirm(moves, `${count(moves.length, noun)} ${word(moves.length, "asignada", "asignadas")}${rows.length === 1 ? ` a ${name(rows[0][0])}` : ` a ${rows.length} jornadas`}.`)}>
        {moves.length ? `Confirmar: ${from ? "pasar" : "asignar"} ${count(moves.length, noun)}` : from ? "Pasar" : "Asignar"}
      </button>
    </div>
  );
}
