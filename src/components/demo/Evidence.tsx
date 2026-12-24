"use client";

/** Fotografías y firmas simuladas: sin cámara y sin salir del navegador. */
import { Eraser } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const photoNames: Record<string, string> = { albaran: "Albarán firmado", factura: "Factura", mercancia: "Mercancía", sello: "Papel sellado", extra: "Foto adicional", documento: "Documento" };

export function PhotoThumb({ kind }: { kind: string }) {
  const paper = kind === "albaran" || kind === "factura" || kind === "documento" || kind === "sello";
  return (
    <figure className="w-24">
      <svg viewBox="0 0 96 72" role="img" aria-label={`Foto de ejemplo: ${photoNames[kind]}`} className="w-full rounded-lg bg-brand-100">
        {paper ? (
          <g>
            <rect x="24" y="8" width="48" height="58" rx="3" fill="#fff" />
            {[18, 26, 34, 42].map((y) => <rect key={y} x="31" y={y} width={y === 42 ? 20 : 34} height="3" rx="1.5" fill="#555d7e" opacity=".5" />)}
            {kind === "sello" && <circle cx="58" cy="52" r="9" fill="none" stroke="#002afb" strokeWidth="2" strokeDasharray="4 2" />}
            {kind === "albaran" && <path d="M33 56c5-8 7 6 12-1s6 2 16-4" fill="none" stroke="#002afb" strokeWidth="2" />}
          </g>
        ) : (
          <g fill="#c9a36b" stroke="#8a6a3c">
            <rect x="18" y="30" width="34" height="30" />
            <rect x="52" y="40" width="26" height="20" />
            <rect x="28" y="14" width="22" height="16" />
          </g>
        )}
      </svg>
      <figcaption className="mt-1 text-xs text-ink-500">{photoNames[kind]}</figcaption>
    </figure>
  );
}

export function Signature({ value }: { value: string }) {
  return value === "demo" ? (
    <svg viewBox="0 0 200 70" role="img" aria-label="Firma de ejemplo" className="h-16 w-44 rounded-lg border border-line bg-white">
      <path d="M14 48c18-40 26 14 38-8s10 30 28 2 16 18 34-4 20 20 40-6 18 6 30 2" fill="none" stroke="#050b2e" strokeWidth="2.5" />
    </svg>
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- imagen en memoria dibujada por el usuario
    <img src={value} alt="Firma recogida en pantalla" className="h-16 w-44 rounded-lg border border-line bg-white object-contain" />
  );
}

export function SignaturePad({ value, onChange }: { value?: string; onChange: (value?: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [dirty, setDirty] = useState(false);

  const point = (event: React.PointerEvent) => {
    const box = canvas.current!.getBoundingClientRect();
    return [((event.clientX - box.left) * 600) / box.width, ((event.clientY - box.top) * 220) / box.height] as const;
  };
  // Una firma que ya estaba (al volver atrás o al usar la de esta visita) se vuelve a ver.
  useEffect(() => {
    if (!value || value === "demo" || dirty) return;
    const image = new Image();
    image.onload = () => canvas.current?.getContext("2d")?.drawImage(image, 0, 0);
    image.src = value;
  }, [value, dirty]);
  // Al anularse la firma desde fuera, el recuadro queda en blanco.
  useEffect(() => {
    if (value) return;
    canvas.current?.getContext("2d")?.clearRect(0, 0, 600, 220);
    setDirty(false);
  }, [value]);
  const finish = () => {
    if (!drawing.current) return;
    drawing.current = false;
    if (dirty) onChange(canvas.current!.toDataURL());
  };
  const clear = () => {
    canvas.current!.getContext("2d")!.clearRect(0, 0, 600, 220);
    setDirty(false);
    onChange(undefined);
  };

  return (
    <div>
      {value === "demo" ? (
        <Signature value="demo" />
      ) : (
        <canvas ref={canvas} width={600} height={220} aria-label="Zona para firmar con el dedo o el ratón"
          className="h-28 w-full touch-none rounded-xl border-2 border-dashed border-line bg-white"
          onPointerDown={(e) => {
            drawing.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            const pen = e.currentTarget.getContext("2d")!;
            pen.lineWidth = 4;
            pen.lineCap = "round";
            pen.strokeStyle = "#050b2e";
            pen.beginPath();
            pen.moveTo(...point(e));
          }}
          onPointerMove={(e) => {
            if (!drawing.current) return;
            const pen = e.currentTarget.getContext("2d")!;
            pen.lineTo(...point(e));
            pen.stroke();
            setDirty(true);
          }}
          onPointerUp={finish}
          onPointerCancel={finish}
        />
      )}
      <div className="mt-2 flex flex-wrap gap-4 text-sm font-semibold text-brand-600">
        {value !== "demo" && <button type="button" onClick={() => onChange("demo")} className="min-h-10">Usar firma de ejemplo</button>}
        <button type="button" onClick={value === "demo" ? () => onChange(undefined) : clear} className="inline-flex min-h-10 items-center gap-1">
          <Eraser className="size-4" aria-hidden="true" /> Borrar firma
        </button>
      </div>
    </div>
  );
}
