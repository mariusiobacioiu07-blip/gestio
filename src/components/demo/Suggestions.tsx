"use client";

/** Lo que el sistema ya sabe, a una pulsación. Nunca se rellena solo: lo confirma quien trabaja. */
export function Suggestions({ label, items, value, onPick }: { label: string; items: string[]; value?: string; onPick: (item: string) => void }) {
  const list = items.filter((x) => x !== value?.trim());
  if (!list.length || value?.trim()) return null;
  return (
    <div role="group" aria-label={label} className="mt-2 flex flex-wrap gap-2">
      {list.map((x) => <button key={x} type="button" onClick={() => onPick(x)} className="min-h-11 max-w-full rounded-full border border-line bg-white px-4 text-left text-sm font-semibold text-brand-600">{x}</button>)}
    </div>
  );
}
