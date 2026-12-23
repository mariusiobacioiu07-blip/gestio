"use client";

import { Info, Send } from "lucide-react";
import { useState } from "react";
import { buttonClass } from "@/components/ui/Button";

const field =
  "mt-2 w-full rounded-xl border border-line bg-snow px-4 py-3 text-base text-ink-900 transition-colors " +
  "placeholder:text-ink-500/70 hover:border-ink-500/50 focus:border-brand-600 focus:bg-white";

/**
 * Demostración visual: no envía ni guarda nada. Los campos no tienen "name" y no hay botón
 * de envío, así que el navegador tampoco puede enviarlos sin JavaScript.
 */
export function ContactForm() {
  const [tried, setTried] = useState(false);

  return (
    <form onSubmit={(event) => event.preventDefault()} className="space-y-5">
      <p className="flex gap-3 rounded-xl bg-mist p-4 text-[0.95rem] text-ink-700">
        <Info className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
        El formulario todavía no está operativo: no envía ni guarda lo que escribas.
      </p>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="font-semibold">
          Nombre
          <input className={field} autoComplete="off" />
        </label>
        <label className="font-semibold">
          Correo electrónico
          <input className={field} type="email" autoComplete="off" />
        </label>
      </div>
      <label className="block font-semibold">
        Asunto <span className="font-normal text-ink-500">(opcional)</span>
        <input className={field} autoComplete="off" />
      </label>
      <label className="block font-semibold">
        Mensaje
        <textarea className={`${field} min-h-36 resize-y`} />
      </label>

      <label className="flex items-start gap-3 text-[0.95rem] text-ink-700">
        <input type="checkbox" className="mt-1 size-5 shrink-0 accent-brand-600" />
        <span>
          He leído la{" "}
          <a href="/privacidad" className="font-semibold text-brand-600 underline underline-offset-2">
            política de privacidad
          </a>
          .
        </span>
      </label>

      <button type="button" onClick={() => setTried(true)} className={buttonClass("primary", "md", "w-full sm:w-auto")}>
        Enviar mensaje
        <Send className="size-5" aria-hidden="true" />
      </button>

      <p role="status" className="font-semibold text-brand-700 empty:hidden">
        {tried ? "No se ha enviado nada: el formulario todavía no está operativo." : ""}
      </p>
    </form>
  );
}
