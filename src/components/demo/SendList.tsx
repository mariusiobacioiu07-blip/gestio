"use client";

import { count } from "@/features/common/text";
import { RefreshCw, Send as SendIcon } from "lucide-react";
import { Badge, type Tone } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { destinationName, time } from "@/features/deliveries/logic";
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
export function SendList({ sends, showTitle = true, onRetry, onApprove, nameOf = destinationName }: {
  sends: Send[]; showTitle?: boolean; onRetry: (id: string) => void; onApprove: (first: Send) => void; nameOf?: (destination: string) => string;
}) {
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
              <summary className="min-h-10 cursor-pointer py-2 font-semibold text-brand-600">{count(files.length, "archivo")}</summary>
              <ul className="space-y-1 rounded-xl bg-mist p-2 text-xs break-all">{files.map((f) => <li key={f}>{f}</li>)}</ul>
            </details>
            <ul className="divide-y divide-line">
              {list.map((send) => (
                <li key={send.id} className="py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 break-words"><b>{nameOf(send.destination)}</b> · {send.recipient}</span>
                    <span className="flex items-center gap-2">
                      <span className="text-ink-500 tabular-nums">{time(send.at)}</span>
                      <Badge tone={states[send.status][1]}>{states[send.status][0]}</Badge>
                      {send.status === "error" && (
                        <button type="button" className={buttonClass("soft", "sm")} onClick={() => onRetry(send.id)}>
                          <RefreshCw className="size-4" aria-hidden="true" /> Reintentar
                        </button>
                      )}
                    </span>
                  </div>
                  <details>
                    <summary className="min-h-10 cursor-pointer py-3 text-xs font-semibold text-ink-500">Historial</summary>
                    <ol className="mt-1 text-xs text-ink-700">{send.history.map((h, i) => <li key={i}>{time(h.at)} · {h.text}</li>)}</ol>
                  </details>
                </li>
              ))}
            </ul>
            {held.length > 0 && (
              <button type="button" className={buttonClass("primary", "md", "mt-1 w-full")} onClick={() => onApprove(list[0])}>
                <SendIcon className="size-5" aria-hidden="true" /> Aprobar y enviar
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
