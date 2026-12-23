"use client";

import { ScanLine } from "lucide-react";
import { useEffect, useState } from "react";
import { PhotoThumb } from "@/components/demo/Evidence";
import { Badge } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import type { DeliveryConfig } from "@/features/deliveries/config";

export const scans = [
  { id: "producto", label: "Código de barras de producto", result: "Producto reconocido: 843000010001", doubt: "" },
  { id: "factura_cb", label: "Código de barras de factura", result: "Factura localizada", doubt: "" },
  { id: "qr", label: "Código QR", result: "Entrega localizada por QR", doubt: "" },
  { id: "factura", label: "Foto de factura completa", result: "Factura leída y asociada a su entrega", doubt: "" },
  { id: "varias", label: "Documento de varias páginas", result: "3 páginas unidas en un solo documento", doubt: "La página 2 podría estar cortada" },
  { id: "albaran", label: "Albarán firmado", result: "Albarán asociado; firma detectada", doubt: "" },
  { id: "manuscrito", label: "Anotaciones manuscritas", result: "Nota leída: «falta 1 bulto»", doubt: "No está claro si pone 1 o 7" },
];

/** Qué se puede escanear según los métodos y controles activados. */
export function scanTypes(config: DeliveryConfig) {
  const barcodes = config.intro.includes("barras");
  return [
    ...(barcodes || config.control.includes("barras") || config.requirements.completa.escaneo_productos !== "no" ? ["producto"] : []),
    ...(barcodes ? ["factura_cb"] : []),
    ...(config.intro.includes("qr") ? ["qr"] : []),
    ...(config.intro.includes("foto") || config.requirements.completa.escaneo_documentos !== "no" ? ["factura", "varias", "albaran", "manuscrito"] : []),
  ];
}

/** Interfaz de escaneo sin cámara ni reconocimiento real. */
export function ScanSimulator({ types }: { types: string[] }) {
  const [selected, setSelected] = useState<string>();
  const [state, setState] = useState<"reading" | "doubt" | "done">("reading");
  const scan = scans.find((s) => s.id === selected);

  useEffect(() => {
    if (!scan || state !== "reading") return;
    const timer = setTimeout(() => setState(scan.doubt ? "doubt" : "done"), 900);
    return () => clearTimeout(timer);
  }, [scan, state]);

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        {scans.filter((s) => types.includes(s.id)).map((s) => (
          <button key={s.id} type="button" aria-pressed={selected === s.id} onClick={() => { setSelected(s.id); setState("reading"); }}
            className="flex min-h-12 items-center gap-2 rounded-xl border border-line bg-white px-3 text-left text-sm font-semibold aria-pressed:border-brand-600 aria-pressed:bg-brand-50">
            <ScanLine className="size-5 shrink-0 text-brand-600" aria-hidden="true" /> {s.label}
          </button>
        ))}
      </div>
      {scan && (
        <div role="status" className="rounded-2xl bg-ink-900 p-4 text-center text-white">
          <div className="mx-auto grid h-28 max-w-60 place-items-center rounded-xl border-2 border-dashed border-white/50">
            {state === "reading" ? <span className="animate-pulse">Leyendo (simulado)…</span> : <PhotoThumbOnDark id={scan.id} />}
          </div>
          {state === "doubt" && (
            <div className="mt-3 space-y-2">
              <Badge tone="amber">Dato dudoso</Badge>
              <p>{scan.doubt}</p>
              <button type="button" className={buttonClass("primary", "sm")} onClick={() => setState("done")}>Confirmar lectura</button>
            </div>
          )}
          {state === "done" && (
            <p className="mt-3 font-semibold">{scan.result}</p>
          )}
        </div>
      )}
    </div>
  );
}

function PhotoThumbOnDark({ id }: { id: string }) {
  return <div className="[&_figcaption]:hidden"><PhotoThumb kind={id === "factura" || id === "factura_cb" ? "factura" : id === "producto" || id === "qr" ? "mercancia" : "albaran"} /></div>;
}
