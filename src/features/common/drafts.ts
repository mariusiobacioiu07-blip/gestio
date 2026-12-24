"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";

const plain = (x: unknown): x is Record<string, unknown> => Boolean(x) && typeof x === "object" && !Array.isArray(x);
/** Lo guardado sobre un formulario recién abierto: si entretanto apareció un campo nuevo, toma su valor inicial. */
export function revive<T>(fresh: T, stored: unknown, depth = 2): T {
  if (!plain(fresh)) return (stored === undefined ? fresh : stored) as T;
  if (!plain(stored)) return fresh;
  const next: Record<string, unknown> = { ...stored };
  for (const [key, value] of Object.entries(fresh)) next[key] = depth && plain(value) ? revive(value, stored[key], depth - 1) : (stored[key] ?? value);
  return next as T;
}

/**
 * Lo escrito a medias. Se guarda solo a cada cambio: salir, cambiar de pantalla o recargar no lo borra; confirmar, sí.
 * Nunca cuenta como hecho: solo se registra algo cuando la persona lo confirma.
 */
export class Drafts {
  private items = new Map<string, unknown>();
  /** Lo que solo sirve mientras la página está abierta. */
  private readonly passing = new Map<string, string>();
  private readonly listeners = new Set<() => void>();
  private loaded = false;
  version = 0;
  constructor(private readonly place: string) {}

  /** La pestaña del navegador lo conserva al recargar y lo borra al cerrarse. */
  private load() {
    if (this.loaded || typeof window === "undefined") return;
    this.loaded = true;
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(this.place) ?? "null");
      if (plain(saved) && saved.version === 1 && plain(saved.items)) this.items = new Map(Object.entries(saved.items));
    } catch { /* sin almacenamiento o estropeado: se empieza de cero */ }
  }
  private store() {
    this.version += 1;
    try {
      if (this.items.size) sessionStorage.setItem(this.place, JSON.stringify({ version: 1, items: Object.fromEntries(this.items) }));
      else sessionStorage.removeItem(this.place);
    } catch { /* sin sitio: sigue en memoria */ }
    this.listeners.forEach((l) => l());
  }
  read<T>(key: string) { this.load(); return this.items.get(key) as T | undefined; }
  keep(key: string, value: unknown) { this.load(); this.items.set(key, value); this.store(); }
  drop(key: string) { this.load(); if (this.items.delete(key)) this.store(); }
  /** ¿Hay algo empezado que comience así? */
  started(prefix: string) { this.load(); return [...this.items.keys()].some((key) => key.startsWith(prefix)); }
  clear() { this.items.clear(); this.passing.clear(); this.loaded = true; this.store(); }
  recall(key: string) { return this.passing.get(key); }
  remember(key: string, value: string) { this.passing.set(key, value); }
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
}
export const DraftsContext = createContext<Drafts | null>(null);

/** Lo que se eligió la última vez en esta sesión: quién decide, quién recibe… No hay que volver a decirlo en cada ficha. */
export function useRemembered(key: string, initial: string) {
  const drafts = useContext(DraftsContext);
  const [value, setValue] = useState(() => drafts?.recall(key) ?? initial);
  return [value, (next: string) => { drafts?.remember(key, next); setValue(next); }] as const;
}

/** Sirve para marcar lo que está a medias. En el servidor no hay nada empezado. */
export function useStarted(): (prefix: string) => boolean {
  const drafts = useContext(DraftsContext);
  const ready = useSyncExternalStore(drafts?.subscribe ?? (() => () => {}), () => drafts?.version ?? 0, () => -1);
  return (prefix) => ready >= 0 && Boolean(drafts?.started(prefix));
}

export type DraftState<T> = { value: T; recovered: boolean; /** Hay cambios guardados que todavía no se han confirmado. */ kept: boolean; set: (change: (current: T) => T) => void; restart: () => void; clear: () => void };
/** Como `useState`, pero se guarda solo y recuerda lo que había al volver a abrir el mismo formulario. */
export function useDraft<T>(key: string, initial: () => T): DraftState<T> {
  const drafts = useContext(DraftsContext);
  // La clave es la del momento de abrirlo: que un compañero registre algo entretanto no pierde lo escrito.
  const [own] = useState(key);
  const [recovered, setRecovered] = useState(() => drafts?.read<T>(own) !== undefined);
  const [value, setValue] = useState<T>(() => revive(initial(), drafts?.read<T>(own)));
  const [touched, setTouched] = useState(recovered);
  useEffect(() => { if (touched) drafts?.keep(own, value); }, [drafts, own, value, touched]);
  return {
    value,
    recovered,
    kept: touched,
    set: (change) => { setTouched(true); setValue(change); },
    restart: () => { drafts?.drop(own); setTouched(false); setRecovered(false); setValue(initial()); },
    /** Al guardar: el efecto ya no vuelve a escribirlo porque la pantalla se cierra. */
    clear: () => { setTouched(false); drafts?.drop(own); },
  };
}
