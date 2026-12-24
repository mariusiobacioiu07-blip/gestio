"use client";

/** Resumen de la jornada: lo ve quien reparte al terminar y la oficina durante todo el día. */
import { Download } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge, inputClass, Panel } from "@/components/demo/ui";
import { InfoTip } from "@/components/help/InfoTip";
import { buttonClass } from "@/components/ui/Button";
import { count } from "@/features/common/text";
import type { DeliveryConfig } from "@/features/deliveries/config";
import type { Data } from "@/features/deliveries/types";
import { pdf } from "@/features/goods/pdf";
import type { PickupConfig } from "@/features/pickups/config";
import { dayPages, daySummary, deliveriesDone, nothingYet, pickupsDone, proofLines, resultLines, type DaySummary } from "@/features/pickups/day";
import { dayText, time } from "@/features/pickups/logic";
import type { PickupData } from "@/features/pickups/types";

function List({ title, items, tone, empty, names = true }: { title: string; items: string[]; tone: "red" | "amber" | "neutral"; empty: string; /** Puede ver los productos. */ names?: boolean }) {
  return (
    <details className="rounded-xl border border-line px-3" open={items.length > 0 && items.length <= 6 && names}>
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 font-bold"><span>{title}</span><Badge tone={items.length ? tone : "green"}>{items.length ? items.length : empty}</Badge></summary>
      {items.length > 0 && (names ? <ul className="space-y-1 pb-3 text-sm">{items.slice(0, 40).map((x, i) => <li key={i}>{x}.</li>)}{items.length > 40 && <li className="font-semibold">y {items.length - 40} más. Están en el PDF.</li>}</ul> : <p className="pb-3 text-sm">El detalle lo tiene la oficina.</p>)}
    </details>
  );
}

export function DayDetail({ summary: s, both, names = true }: { summary: DaySummary; /** Qué funcionalidades se enseñan. */ both: { entregas: boolean; recogidas: boolean }; names?: boolean }) {
  const r = resultLines(s);
  const box = (title: string, n: number, lines: string[], extra: string) => (
    <div className="rounded-xl bg-mist p-3"><p className="text-sm font-semibold">{title}</p><p className="text-2xl font-extrabold tabular-nums">{n}</p><p className="text-sm">{lines.join(", ") || "Ninguna"}</p>{extra && <p className="text-sm text-ink-500">{extra}</p>}</div>
  );
  return (
    <div className="space-y-2" data-tour="resumen-jornada">
      <div className={`grid gap-2 ${both.entregas && both.recogidas ? "grid-cols-2" : ""}`}>
        {both.entregas && box("Facturas registradas", deliveriesDone(s), r.entregas, s.deliveries.units ? count(s.deliveries.units, "unidad entregada", "unidades entregadas") : "")}
        {both.recogidas && box("Recogidas registradas", pickupsDone(s), r.recogidas, s.pickups.units.join(", "))}
      </div>
      <List title="Sin registrar" items={s.pending} tone="red" empty="Nada" />
      <List title="Rechazos" items={s.rejected} tone="amber" empty="Ninguno" names={names} />
      <List title="Mercancía pendiente" items={s.goods} tone="amber" empty="Nada" names={names} />
      <List title="Incidencias" items={s.incidents} tone="amber" empty="Ninguna" />
      <div className="rounded-xl border border-line p-3 text-sm"><p className="font-bold">Justificantes</p><p>{proofLines(s).join(" · ")}</p>{s.proofs.missing.length > 0 && <ul className="mt-1 text-amber-900">{s.proofs.missing.map((x) => <li key={x}>Falta en {x}.</li>)}</ul>}</div>
    </div>
  );
}

type Props = { data: Data; config: DeliveryConfig; pickups?: { data: PickupData; config: PickupConfig }; both: { entregas: boolean; recogidas: boolean } };
export function DayReport({ data, config, pickups, both }: Props) {
  const [groupId, setGroupId] = useState("");
  const [date, setDate] = useState(data.today);
  const groups = data.groups[config.assignBy];
  const summary = useMemo(() => daySummary(data, config, { date, groupId: groupId || undefined }, pickups), [data, config, date, groupId, pickups]);
  const name = groups.find((g) => g.id === groupId)?.name ?? "Toda la empresa";
  const download = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([pdf(dayPages(summary, name), `Resumen de jornada ${dayText(date)}`)], { type: "application/pdf" }));
    link.download = `resumen_${date}.pdf`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  return (
    <div data-tour="resumen-dia"><Panel title="Resumen de la jornada" action={<InfoTip id="comun.resumen" />}>
      <p className="mb-3 text-sm text-ink-500">Se hace solo con lo que se va registrando. Nadie tiene que rellenarlo.</p>
      <div className="mb-3 grid gap-2 sm:grid-cols-2">
        {!config.solo && <select className={inputClass} aria-label="Jornada del resumen" value={groupId} onChange={(e) => setGroupId(e.target.value)}><option value="">Toda la empresa</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>}
        <input type="date" max={data.today} className={inputClass} aria-label="Día del resumen" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </div>
      {nothingYet(summary) ? (
        <p className="rounded-xl bg-mist p-3 text-sm">Todavía no se ha registrado nada{summary.pending.length ? `. ${count(summary.pending.length, "operación por hacer", "operaciones por hacer")}` : " ese día"}.</p>
      ) : (
        <>
          <DayDetail summary={summary} both={both} />
          {summary.closings.length > 0 && <p className="mt-2 text-sm text-ink-500">Terminadas: {summary.closings.map((c) => `${c.name} a las ${time(c.at)} (${c.by})`).join(" · ")}.</p>}
          <button type="button" className={buttonClass("soft", "md", "mt-3")} onClick={download}><Download className="size-4" aria-hidden="true" /> Descargar PDF</button>
        </>
      )}
    </Panel></div>
  );
}
