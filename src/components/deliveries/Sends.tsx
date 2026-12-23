"use client";

import { RefreshCw, Send as SendIcon } from "lucide-react";
import { Badge, type Tone } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { destinationName, nowIso, time } from "@/features/deliveries/logic";
import { approveSends, retrySend } from "@/features/deliveries/service";
import { useDeliveries } from "@/features/deliveries/store";
import type { Send, SendStatus } from "@/features/deliveries/types";

const states: Record<SendStatus, [string, Tone]> = {
  revision: ["Pendiente de revisión", "amber"],
  en_cola: ["Enviando…", "blue"],
  enviado: ["Enviado", "green"],
  error: ["Error", "red"],
  sin_destinatario: ["Sin destinatario", "red"],
  bloqueado: ["Bloqueado por discrepancia", "red"],
  anulado: ["Anulado", "neutral"],
};

/** Envíos simulados agrupados por registro: qué archivos, a quién, en qué estado y su historial. */
export function SendGroups({ sends, showTitle = true }: { sends: Send[]; showTitle?: boolean }) {
  const { office } = useDeliveries();
  const groups = new Map<string, Send[]>();
  for (const send of sends) groups.set(`${send.stopId}-${send.batch}`, [...(groups.get(`${send.stopId}-${send.batch}`) ?? []), send]);

  return (
    <ul className="space-y-3">
      {[...groups].map(([key, list]) => {
        const files = [...new Set(list.flatMap((s) => s.files))];
        const held = list.filter((s) => s.status === "revision");
        const subject = list.find((s) => s.destination !== "correo" || !s.recipient.startsWith("Cliente"))?.subject ?? list[0].subject;
        return (
          <li key={key} className="rounded-2xl border border-line bg-white p-3 text-sm">
            {showTitle && <p className="font-bold">{subject}</p>}
            <details className="mb-2">
              <summary className="min-h-10 cursor-pointer py-2 font-semibold text-brand-600">{files.length} archivo(s)</summary>
              <ul className="space-y-1 rounded-xl bg-mist p-2 text-xs break-all">{files.map((f) => <li key={f}>{f}</li>)}</ul>
            </details>
            <ul className="divide-y divide-line">
              {list.map((send) => (
                <li key={send.id} className="py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 break-words"><b>{destinationName(send.destination)}</b> · {send.recipient}</span>
                    <span className="flex items-center gap-2">
                      <span className="text-ink-500 tabular-nums">{time(send.at)}</span>
                      <Badge tone={states[send.status][1]}>{states[send.status][0]}</Badge>
                      {send.status === "error" && (
                        <button type="button" className={buttonClass("soft", "sm")} onClick={() => office((d) => retrySend(d, send.id, nowIso(d.today)))}>
                          <RefreshCw className="size-4" aria-hidden="true" /> Reintentar
                        </button>
                      )}
                    </span>
                  </div>
                  <details>
                    <summary className="cursor-pointer text-xs font-semibold text-ink-500">Historial</summary>
                    <ol className="mt-1 text-xs text-ink-700">{send.history.map((h, i) => <li key={i}>{time(h.at)} · {h.text}</li>)}</ol>
                  </details>
                </li>
              ))}
            </ul>
            {held.length > 0 && (
              <button type="button" className={buttonClass("primary", "md", "mt-1 w-full")} onClick={() => office((d) => approveSends(d, list[0].stopId!, list[0].batch, nowIso(d.today)))}>
                <SendIcon className="size-5" aria-hidden="true" /> Aprobar y enviar
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
