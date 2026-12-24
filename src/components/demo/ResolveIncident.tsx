"use client";

import { useId, useState } from "react";
import { Field, inputClass } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";

const usual = ["Aclarado con el cliente", "Se repone la mercancía", "Se abona al cliente", "Se vuelve a entregar"];

/** Cerrar una incidencia exige decir cómo se resolvió. Vale para una o para varias iguales. */
export function ResolveIncident({ title, start = false, onClose }: { title: string; /** Ya se ha pulsado «Resolver» en otro sitio. */ start?: boolean; onClose: (solution: string) => void }) {
  const [open, setOpen] = useState(start);
  const [text, setText] = useState("");
  const list = useId();
  if (!open) return <button type="button" className={buttonClass("soft", "sm")} onClick={() => setOpen(true)}>Resolver<span className="sr-only"> {title}</span></button>;
  return (
    <form className="w-full space-y-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) onClose(text.trim()); }}>
      <Field label="Cómo se ha resuelto"><input className={inputClass} list={list} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      <datalist id={list}>{usual.map((x) => <option key={x} value={x} />)}</datalist>
      <button type="submit" disabled={!text.trim()} className={buttonClass("primary", "sm", "disabled:opacity-50")}>Cerrar incidencia</button>
    </form>
  );
}
