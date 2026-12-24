"use client";

/** Elegir cliente. Con muchos, se escribe parte del nombre en vez de recorrer una lista interminable. */
import { useState } from "react";
import { inputClass } from "@/components/demo/ui";

type Shop = { id: string; name: string; address: string };
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function ShopSelect({ label, shops, value, onChange, fresh }: { label: string; shops: Shop[]; value: string; onChange: (id: string) => void; /** Texto para dar de alta un cliente nuevo. */ fresh?: string }) {
  const [text, setText] = useState("");
  const many = shops.length > 40;
  const found = many && text.trim() ? shops.filter((s) => plain(`${s.name} ${s.address}`).includes(plain(text.trim()))) : shops;
  return (
    <div>
      <span className="mb-1 block text-sm font-semibold text-ink-700" aria-hidden="true">{label}</span>
      {many && <input type="search" className={`${inputClass} mb-2`} aria-label={`Buscar ${label.toLowerCase()}`} placeholder="Escribe parte del nombre" value={text}
        onChange={(e) => { const next = e.target.value; setText(next); const first = shops.find((s) => plain(`${s.name} ${s.address}`).includes(plain(next.trim()))); if (next.trim() && first) onChange(first.id); }} />}
      <select className={inputClass} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {found.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.address.split(",")[0]}</option>)}
        {fresh && <option value="">{fresh}</option>}
        {value && !found.some((s) => s.id === value) && <option value={value}>{shops.find((s) => s.id === value)?.name}</option>}
      </select>
      {many && text.trim() && !found.length && <p role="status" className="mt-1 text-sm font-semibold text-amber-900">Ningún cliente coincide.</p>}
    </div>
  );
}
