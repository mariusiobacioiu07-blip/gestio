"use client";

import { Check, CircleAlert, Send } from "lucide-react";
import { useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { site } from "@/content/site";

const field =
  "mt-2 w-full rounded-xl border border-line bg-snow px-4 py-3 text-base text-ink-900 transition-colors " +
  "placeholder:text-ink-500/70 hover:border-ink-500/50 focus:border-brand-600 focus:bg-white";

export function ContactForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setStatus("sending");
    try {
      const response = await fetch(site.formEndpoint, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(String(response.status));
      form.reset();
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  }

  if (status === "sent") {
    return (
      <div role="status" className="py-8 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-ok text-white">
          <Check className="size-8" strokeWidth={3} aria-hidden="true" />
        </span>
        <h2 className="mt-5 text-2xl font-extrabold tracking-tight">Mensaje enviado</h2>
        <p className="mt-2 text-ink-500">Gracias por escribirnos. Te responderemos al correo que has indicado.</p>
        <button type="button" onClick={() => setStatus("idle")} className={buttonClass("soft", "md", "mt-6")}>
          Escribir otro mensaje
        </button>
      </div>
    );
  }

  return (
    // action y method permiten enviar el formulario aunque no cargue JavaScript.
    <form action={site.formEndpoint} method="POST" onSubmit={send} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="font-semibold">
          Nombre
          <input className={field} name="name" autoComplete="name" required />
        </label>
        <label className="font-semibold">
          Correo electrónico
          <input className={field} name="email" type="email" autoComplete="email" required />
        </label>
      </div>
      <label className="block font-semibold">
        Asunto <span className="font-normal text-ink-500">(opcional)</span>
        <input className={field} name="subject" />
      </label>
      <label className="block font-semibold">
        Mensaje
        <textarea className={`${field} min-h-36 resize-y`} name="message" required />
      </label>

      {/* Trampa para robots: las personas no ven este campo. */}
      <input type="text" name="_gotcha" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />

      <label className="flex items-start gap-3 text-[0.95rem] text-ink-700">
        <input type="checkbox" name="privacidad" required className="mt-1 size-5 shrink-0 accent-brand-600" />
        <span>
          He leído la{" "}
          <a href="/privacidad" className="font-semibold text-brand-600 underline underline-offset-2">
            política de privacidad
          </a>
          .
        </span>
      </label>

      {status === "error" && (
        <p role="alert" className="flex gap-3 rounded-xl bg-red-50 p-4 text-red-800">
          <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          No se ha podido enviar el mensaje. Revisa tu conexión e inténtalo de nuevo.
        </p>
      )}

      <button type="submit" disabled={status === "sending"} className={buttonClass("primary", "md", "w-full disabled:opacity-60 sm:w-auto")}>
        {status === "sending" ? "Enviando…" : "Enviar mensaje"}
        <Send className="size-5" aria-hidden="true" />
      </button>
    </form>
  );
}
