"use client";

import { X } from "lucide-react";
import { useLayoutEffect, useRef } from "react";

/** Ventana de la ayuda: hoja inferior en móvil y panel lateral en pantallas grandes. */
export function HelpDialog({ title, note, wide = false, onClose, children }: { title: string; note?: string; wide?: boolean; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  // Antes de quitarla de la página: así el navegador devuelve el foco a donde estaba.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} data-help="panel" aria-labelledby="ayuda-titulo" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === e.currentTarget && onClose()}
      className={`mx-auto mt-auto mb-0 max-h-none max-w-none overflow-hidden bg-snow p-0 text-ink-900 shadow-float max-sm:w-full max-sm:rounded-t-3xl sm:rounded-3xl ${wide ? "sm:m-auto sm:w-[min(42rem,calc(100vw-2rem))]" : "sm:mr-6 sm:mb-6 sm:w-[26rem]"}`}>
      <div className="flex max-h-[88dvh] flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-line bg-white p-4">
          <div><h2 id="ayuda-titulo" className="text-xl font-extrabold tracking-tight">{title}</h2>{note && <p className="text-sm text-ink-500">{note}</p>}</div>
          <button type="button" onClick={onClose} aria-label="Cerrar ayuda" className="grid size-11 shrink-0 place-items-center rounded-full bg-mist"><X className="size-5" aria-hidden="true" /></button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
