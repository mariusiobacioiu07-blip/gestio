"use client";

/** Norma de firmas en pantalla: qué se firma, aviso antes de anularla y firma otra vez. La usa todo formulario que se firme. */
import { useEffect, useRef, useState } from "react";
import { InfoTip } from "@/components/help/InfoTip";
import { buttonClass } from "@/components/ui/Button";
import { listed } from "@/features/common/text";
import { brokenBy, seal, validSeal, without, type Contents, type Seals } from "@/features/common/signing";
import { SignaturePad } from "./Evidence";
import { Sheet } from "./ui";

/** El cuadro en el que se estaba escribiendo y por dónde iba. */
const writing = () => {
  const field = document.activeElement;
  return (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && field.selectionStart !== null ? { field, at: field.selectionStart } : undefined;
};

type Holder = { seals: Seals };
type Input<D> = { value: D; set: (change: (current: D) => D) => void; /** Qué lee quien firma en cada hueco, calculado con cualquier versión de los datos. */ contents: (value: D) => Contents; /** «la firma del comercio». */ name: (id: string) => string };

export function useSigning<D extends Holder>({ value, set, contents, name }: Input<D>) {
  const [asking, setAsking] = useState<{ apply: (current: D) => D; lost: string[] }>();
  const [redo, setRedo] = useState<string[]>([]);
  // El aviso interrumpe a mitad de palabra: al cerrarlo se sigue escribiendo por donde se iba.
  const caret = useRef<ReturnType<typeof writing>>(undefined);
  useEffect(() => {
    if (asking || !caret.current) return;
    const { field, at } = caret.current;
    caret.current = undefined;
    field.focus();
    field.setSelectionRange(at, at);
  }, [asking]);
  const now = contents(value);
  // Lo que firmaron puede cambiar sin tocar esta pantalla, por ejemplo si un compañero registra una de las órdenes.
  const stale = brokenBy(value.seals, now);
  /** Aplica un cambio. Lo que deja de valer se retira en el mismo paso: nunca reaparece al deshacerlo. */
  const commit = (apply: (current: D) => D) => set((d) => { const next = apply(d); return { ...next, seals: without(next.seals, brokenBy(next.seals, contents(next))) }; });
  const change = (apply: (current: D) => D) => {
    const lost = brokenBy(value.seals, contents(apply(value))).filter((id) => !stale.includes(id));
    if (!lost.length) return commit(apply);
    caret.current = writing();
    setAsking({ apply, lost });
  };
  const names = asking ? listed(asking.lost.map(name)) : "";
  return {
    change,
    contents: now,
    /** La firma válida de ese hueco. Si ya no acredita lo que hay, no existe. */
    valid: (id: string) => validSeal(value.seals, now, id),
    pending: (id: string) => stale.includes(id) || redo.includes(id),
    sign: (id: string, image?: string, again?: boolean) => {
      setRedo((list) => list.filter((x) => x !== id));
      set((d) => ({ ...d, seals: { ...d.seals, [id]: image ? seal(image, contents(d)[id], again) : undefined } }));
    },
    dialog: (
      <Sheet open={Boolean(asking)} onClose={() => setAsking(undefined)} title="Este cambio anula la firma">
        {asking && (
          <div className="space-y-3">
            <p>Vas a cambiar algo que ya está firmado. Se quitará {names} y habrá que enseñar lo nuevo y firmar otra vez.</p>
            <p className="text-sm text-ink-500">Todavía no ha cambiado nada.</p>
            <div className="flex flex-col gap-2">
              <button type="button" className={buttonClass("primary", "lg", "w-full max-sm:whitespace-normal")} onClick={() => setAsking(undefined)}>Dejarlo como está</button>
              <button type="button" className={buttonClass("outline", "lg", "w-full max-sm:whitespace-normal")} onClick={() => { setRedo((list) => [...new Set([...list, ...asking.lost])]); commit(asking.apply); setAsking(undefined); }}>Cambiar y firmar otra vez</button>
            </div>
          </div>
        )}
      </Sheet>
    ),
  };
}
export type Signing = Pick<ReturnType<typeof useSigning>, "contents" | "valid" | "pending" | "sign">;

/** Lo que cubre la firma, entero y a la vista: quien firma no tiene que abrir nada para saberlo. */
export function SignedContent({ text }: { text: string[] }) {
  return (
    <div role="group" aria-label="Qué se firma" data-tour="que-se-firma" tabIndex={text.length > 5 ? 0 : undefined} className="mb-2 max-h-72 overflow-y-auto rounded-lg bg-mist p-3 text-sm">
      <div className="flex items-center justify-between gap-2"><p className="font-semibold">Qué se firma</p><InfoTip id="comun.firmas" /></div>
      <ul className="space-y-1">{text.map((line, i) => <li key={i}>{line}</li>)}</ul>
    </div>
  );
}
/** En la oficina: la copia que se guardó con la firma. */
export function SignedCopy({ text }: { text: string[] }) {
  return (
    <details className="mt-2 text-sm">
      <summary className="min-h-10 cursor-pointer py-2 font-semibold text-brand-600">Lo que leyó quien firmó</summary>
      <ul className="space-y-1 rounded-lg bg-mist p-3">{text.map((line, i) => <li key={i}>{line}</li>)}</ul>
    </details>
  );
}

/** Un hueco de firma. */
export function SignSlot({ signing, id }: { signing: Signing; id: string }) {
  const current = signing.valid(id);
  return (
    <>
      {!current && signing.pending(id) && <p role="status" className="mb-2 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">Ha cambiado lo que cubre la firma. Hay que firmar otra vez.</p>}
      <SignaturePad key={current ? "firmado" : "vacio"} value={current?.image} onChange={(image) => signing.sign(id, image)} />
    </>
  );
}
