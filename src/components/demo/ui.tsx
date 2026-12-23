"use client";

/** Piezas de interfaz comunes a las demostraciones de cualquier funcionalidad. */
import { Minus, Plus, X } from "lucide-react";
import { useEffect, useId, useRef } from "react";

export const inputClass =
  "w-full min-h-11 rounded-xl border border-line bg-white px-3 py-2 text-base text-ink-900 focus:border-brand-600";

const tones = {
  neutral: "bg-mist text-ink-700",
  blue: "bg-brand-50 text-brand-700",
  green: "bg-green-100 text-green-900",
  amber: "bg-amber-100 text-amber-900",
  red: "bg-red-100 text-red-900",
} as const;
export type Tone = keyof typeof tones;

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}

export function Panel({ title, action, children, className = "" }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl bg-white p-4 shadow-card sm:p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-semibold text-ink-700">
      {label}
      <span className="mt-1 block font-normal">{children}</span>
    </label>
  );
}

export function Choice({ type = "checkbox", name, checked, onChange, label, hint, disabled }: {
  type?: "checkbox" | "radio"; name?: string; checked: boolean; onChange: (checked: boolean) => void; label: string; hint?: string; disabled?: boolean;
}) {
  return (
    <label className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${checked ? "border-brand-600 bg-brand-50" : "border-line bg-white"} ${disabled ? "cursor-not-allowed opacity-50" : ""}`}>
      <input type={type} name={name} checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-brand-600" />
      <span className="min-w-0">
        <span className="block font-semibold">{label}</span>
        {hint && <span className="block text-sm text-ink-500">{hint}</span>}
      </span>
    </label>
  );
}

export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap gap-1 rounded-xl bg-mist p-1">
      {options.map((option) => (
        <button key={option.id} type="button" data-tour={`opcion-${option.id}`} aria-pressed={value === option.id} onClick={() => onChange(option.id)}
          className={`min-h-10 rounded-lg px-3 text-sm font-semibold ${value === option.id ? "bg-white text-brand-600 shadow-card" : "text-ink-700"}`}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function NumberStepper({ label, value, max, onChange }: { label: string; value: number; max: number; onChange: (value: number) => void }) {
  const button = "grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-600 disabled:opacity-40";
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <button type="button" className={button} disabled={value <= 0} onClick={() => onChange(value - 1)} aria-label={`Restar: ${label}`}><Minus className="size-5" aria-hidden="true" /></button>
      <output className="w-12 text-center text-lg font-bold tabular-nums">{value}/{max}</output>
      <button type="button" className={button} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={`Sumar: ${label}`}><Plus className="size-5" aria-hidden="true" /></button>
    </div>
  );
}

export function ProgressBar({ label, value, max }: { label: string; value: number; max: number }) {
  const percent = max ? Math.round((value / max) * 100) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="h-2.5 overflow-hidden rounded-full bg-line">
      <div className="h-full rounded-full bg-brand-600 transition-[width] duration-500" style={{ width: `${percent}%` }} />
    </div>
  );
}

/** Ventana modal: ocupa el ancho en móvil y se centra en pantallas grandes. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto max-h-[92dvh] w-[min(46rem,calc(100vw-1rem))] max-w-none overflow-y-auto rounded-3xl bg-snow p-0 text-ink-900 shadow-float">
      {open && (
        <div className="p-4 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2 id={id} className="text-xl font-extrabold tracking-tight">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Cerrar" className="grid size-11 shrink-0 place-items-center rounded-full bg-mist"><X className="size-5" aria-hidden="true" /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
