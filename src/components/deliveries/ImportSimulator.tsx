"use client";

import { CircleAlert, FileUp, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge, Field, inputClass, Segmented } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { introMethods, type IntroMethod } from "@/features/deliveries/config";
import { invoiceExists, sampleImport, type Draft } from "@/features/deliveries/service";
import { useDeliveries } from "@/features/deliveries/store";

const fileMethods: IntroMethod[] = ["pdf", "excel", "csv", "masiva", "foto", "correo", "erp", "api", "qr", "barras"];

/** Reconocimiento simulado: ningún archivo se abre ni se sube. Sin `onImport` es solo una vista previa. */
export function ImportSimulator({ methods, onImport }: { methods: IntroMethod[]; onImport?: (drafts: Draft[]) => void }) {
  const { server } = useDeliveries();
  const available = fileMethods.filter((m) => methods.includes(m));
  const [method, setMethod] = useState<IntroMethod | undefined>(available[0]);
  const [state, setState] = useState<"idle" | "reading" | "review">("idle");
  const [address, setAddress] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const chosen = method && available.includes(method) ? method : available[0];

  useEffect(() => {
    if (state !== "reading") return;
    const timer = setTimeout(() => setState("review"), 900);
    return () => clearTimeout(timer);
  }, [state]);

  if (!chosen) return <p className="rounded-xl bg-mist p-3 text-sm">Selecciona algún método de importación (PDF, Excel, correo, ERP…) para ver su simulación.</p>;

  const rows = sampleImport(server).map((row) => ({ ...row, duplicate: invoiceExists(server, row.invoiceRef) }));
  const ready = rows.filter((r) => !r.duplicate && (!("doubt" in r) || confirmed));

  return (
    <div className="space-y-3">
      <Segmented label="Método de importación" value={chosen} onChange={(m) => { setMethod(m); setState("idle"); setConfirmed(false); }}
        options={available.map((id) => ({ id, label: introMethods.find((m) => m.id === id)!.label.replace(/^(Importación|Escaneo de|Integración con|Creación mediante|Recepción automática desde) /, "") }))} />
      {state === "idle" && (
        <button type="button" className={buttonClass("soft", "md", "w-full")} onClick={() => { setState("reading"); setAddress(""); setConfirmed(false); }}>
          <FileUp className="size-5" aria-hidden="true" /> Importar ejemplo
        </button>
      )}
      {state === "reading" && (
        <p role="status" className="flex items-center justify-center gap-2 rounded-xl bg-mist p-4 font-semibold">
          <Loader2 className="size-5 animate-spin" aria-hidden="true" /> Reconociendo información…
        </p>
      )}
      {state === "review" && (
        <>
          <p role="status" className="font-semibold">
            {rows.length} registros leídos: {ready.length} listos, {rows.filter((r) => r.duplicate).length} duplicado(s).
          </p>
          <ul className="space-y-2">
            {rows.map((row) => (
              <li key={row.invoiceRef} className="rounded-xl border border-line bg-white p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold">{row.invoiceRef} · {row.client}</span>
                  {row.duplicate ? <Badge tone="red">Duplicada: no se importa</Badge> : "doubt" in row && !confirmed ? <Badge tone="amber">Dato dudoso</Badge> : <Badge tone="green">Correcta</Badge>}
                </div>
                <p className="text-ink-500">{row.lines.map((l) => `${l.qty} × ${l.name}`).join(", ")}</p>
                {"doubt" in row && !row.duplicate && !confirmed && (
                  <div className="mt-2 rounded-lg bg-amber-50 p-2">
                    <p className="flex items-center gap-2 font-semibold text-amber-900"><CircleAlert className="size-4" aria-hidden="true" />{row.doubt}</p>
                    <Field label="Confirma la dirección">
                      <input className={inputClass} value={address || row.address} onChange={(e) => setAddress(e.target.value)} />
                    </Field>
                    <button type="button" className={buttonClass("primary", "sm", "mt-2")} onClick={() => { setAddress((address || row.address).replace("?", "4")); setConfirmed(true); }}>Confirmar dato</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {onImport ? (
            <button type="button" disabled={!ready.length} className={buttonClass("primary", "md", "w-full disabled:opacity-50")}
              onClick={() => {
                onImport(ready.map((r) => ({ client: r.client, address: "doubt" in r ? address : r.address, invoiceRef: r.invoiceRef, lines: r.lines, date: server.today })));
                setState("idle");
              }}>
              Importar {ready.length} factura(s)
            </button>
          ) : (
            <p className="text-sm text-ink-500">Vista previa: en el panel de empresa podrás crear las entregas.</p>
          )}
        </>
      )}
    </div>
  );
}
