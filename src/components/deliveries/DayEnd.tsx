"use client";

import { useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { count, word } from "@/features/common/text";

/** Termina algo que puede tener trabajo sin registrar: lo enseña y pide confirmarlo. Sin nada pendiente, basta una pulsación. */
export function FinishButton({ label, pending, text, onFinish }: { label: string; pending: string[]; /** Qué pasa con lo pendiente. */ text: string; onFinish: () => void }) {
  const [asking, setAsking] = useState(false);
  if (asking && pending.length)
    return (
      <div role="alert" className="w-full space-y-2 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
        <p className="font-bold">{word(pending.length, "Queda", "Quedan")} {count(pending.length, "cosa sin registrar", "cosas sin registrar")}:</p>
        <ul className="list-disc pl-5">{pending.slice(0, 8).map((p, i) => <li key={i}>{p}</li>)}{pending.length > 8 && <li>y {pending.length - 8} más</li>}</ul>
        <p>{text}</p>
        <div className="grid gap-2">
          <button type="button" className={buttonClass("primary", "md", "w-full")} onClick={() => setAsking(false)}>Seguir trabajando</button>
          <button type="button" className={buttonClass("outline", "md", "w-full")} onClick={() => { setAsking(false); onFinish(); }}>{label} de todas formas</button>
        </div>
      </div>
    );
  return <button type="button" className={buttonClass("soft", "md", "w-full")} onClick={() => (pending.length ? setAsking(true) : onFinish())}>{label}</button>;
}
