"use client";

import { ClipboardPaste, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { InfoTip } from "@/components/help/InfoTip";
import { buttonClass } from "@/components/ui/Button";
import { count } from "@/features/common/text";
import { parseProducts, pasteLimit, type PastedLine } from "@/features/deliveries/paste";
import { Choice, inputClass } from "./ui";

/** Pegar una lista en lugar de escribir producto a producto. Enseña lo que ha entendido antes de añadirlo. */
export function PasteLines({ known, onAdd }: { known: string[]; onAdd: (lines: PastedLine[]) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(false);
  /** Lo que la persona ha aclarado, por línea: el número es la cantidad o es parte del nombre. */
  const [answers, setAnswers] = useState<Record<number, "cantidad" | "nombre">>({});
  const read = useMemo(() => parseProducts(text, known), [text, known]);
  const { extra } = read;
  const lines = read.lines.map((l, i): PastedLine => (!answers[i] ? l : { ...l, ...(answers[i] === "nombre" && { name: l.whole!, qty: 1 }), doubt: undefined }));
  const doubts = lines.filter((l) => l.doubt).length;
  const ready = lines.length > 0 && lines.every((l) => l.name) && (!doubts || checked);
  if (!open) return <button type="button" data-tour="pegar-lista" className={buttonClass("soft", "sm")} onClick={() => setOpen(true)}><ClipboardPaste className="size-4" aria-hidden="true" /> Pegar una lista</button>;
  return (
    <div className="w-full space-y-2 rounded-xl bg-mist p-3" data-tour="pegar-lista">
      <div className="flex items-center justify-between gap-2"><p className="font-bold">Pegar una lista</p><InfoTip id="comun.pegar" /></div>
      <textarea className={`${inputClass} min-h-28`} aria-label="Lista de productos" placeholder={"3 x Silla tapizada\nMesa de centro, 1\n2 cajas de lámparas"} value={text} onChange={(e) => { setText(e.target.value); setChecked(false); setAnswers({}); }} />
      <p className="text-sm text-ink-500">Un producto por línea. Vale lo copiado de un correo, un mensaje o una hoja de cálculo.</p>
      {lines.length > 0 && (
        <>
          <ul className="max-h-72 space-y-1 overflow-y-auto text-sm" aria-label="Lo que se ha entendido">
            {lines.map((l, i) => ({ l, i })).sort((a, b) => Number(Boolean(read.lines[b.i].doubt)) - Number(Boolean(read.lines[a.i].doubt))).map(({ l, i }) => (
              <li key={i} className={`rounded-lg p-2 ${l.doubt ? "bg-amber-50 text-amber-900" : "bg-white"}`}><b>{l.qty} ×</b> {l.name || "—"}{l.ref && ` · ${l.ref}`}{l.doubt && <span className="flex items-center gap-1 font-semibold"><TriangleAlert className="size-4 shrink-0" aria-hidden="true" /> {l.doubt}</span>}{l.whole && (l.doubt || answers[i]) && <span className="mt-1 flex flex-wrap gap-2">{(["cantidad", "nombre"] as const).map((a) => <button key={a} type="button" aria-pressed={answers[i] === a} className={buttonClass(answers[i] === a ? "primary" : "soft", "sm")} onClick={() => setAnswers({ ...answers, [i]: a })}>{a === "cantidad" ? "Es la cantidad" : "Es parte del nombre"}</button>)}</span>}</li>
            ))}
          </ul>
          {extra > 0 && <p className="text-sm font-semibold text-amber-900">Solo se añaden las primeras {pasteLimit}. Quedan {extra} fuera.</p>}
          {doubts > 0 && <Choice label={`He mirado ${doubts === 1 ? "la línea dudosa" : `las ${doubts} líneas dudosas`}`} hint="Después de añadirlas puedes corregirlas una a una." checked={checked} onChange={setChecked} />}
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!ready} className={buttonClass("primary", "sm", "disabled:opacity-50")} onClick={() => { onAdd(lines); setText(""); setChecked(false); setAnswers({}); setOpen(false); }}>{lines.length ? `Añadir ${count(lines.length, "producto")}` : "Añadir"}</button>
        <button type="button" className={buttonClass("outline", "sm")} onClick={() => setOpen(false)}>Cerrar</button>
      </div>
    </div>
  );
}
