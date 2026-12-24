import { outcomes } from "@/features/deliveries/config";
import { time, workerName } from "@/features/deliveries/logic";
import type { Data, Stop } from "@/features/deliveries/types";

/** Intentos anteriores de la misma factura. Se consultan; no cuentan como entregas. */
export function PastAttempts({ data, stop }: { data: Data; stop: Stop }) {
  if (!stop.attempts?.length) return null;
  return (
    <details className="rounded-2xl bg-white px-4 py-1 text-sm shadow-card" data-tour="intentos-anteriores">
      <summary className="flex min-h-11 cursor-pointer items-center font-bold">Intentos anteriores ({stop.attempts.length})</summary>
      <ul className="space-y-1 pb-3">
        {stop.attempts.map((r, i) => (
          <li key={i}><b>{stop.docs.find((d) => d.id === r.docId)?.invoiceRef}</b> · {outcomes[r.outcome]}{r.reason ? `: ${r.reason}` : ""} · {workerName(data, r.by)}, {r.at.slice(8, 10)}/{r.at.slice(5, 7)} {time(r.at)}{r.evidence.notes ? ` · ${r.evidence.notes}` : ""}</li>
        ))}
      </ul>
    </details>
  );
}
