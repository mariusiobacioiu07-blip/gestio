"use client";

import { createContext, useContext, useEffect, useState } from "react";

/** Lo escrito a medias en un móvil. Volver atrás o cambiar de pantalla no lo borra; guardar, sí. */
export class Drafts {
  private readonly items = new Map<string, unknown>();
  read<T>(key: string) { return this.items.get(key) as T | undefined; }
  keep(key: string, value: unknown) { this.items.set(key, value); }
  drop(key: string) { this.items.delete(key); }
  clear() { this.items.clear(); }
}
export const DraftsContext = createContext<Drafts | null>(null);

/** Lo que se eligió la última vez en esta sesión: quién decide, quién recibe… No hay que volver a decirlo en cada ficha. */
export function useRemembered(key: string, initial: string) {
  const drafts = useContext(DraftsContext);
  const [value, setValue] = useState(() => drafts?.read<string>(key) ?? initial);
  return [value, (next: string) => { drafts?.keep(key, next); setValue(next); }] as const;
}

/** Como `useState`, pero recuerda lo que había al volver a abrir el mismo formulario. */
export function useDraft<T>(key: string, initial: () => T) {
  const drafts = useContext(DraftsContext);
  // La clave es la del momento de abrirlo: que un compañero registre algo entretanto no pierde lo escrito.
  const [own] = useState(key);
  const [recovered, setRecovered] = useState(() => drafts?.read<T>(own) !== undefined);
  const [value, setValue] = useState<T>(() => drafts?.read<T>(own) ?? initial());
  const [touched, setTouched] = useState(recovered);
  useEffect(() => { if (touched) drafts?.keep(own, value); }, [drafts, own, value, touched]);
  return {
    value,
    recovered,
    set: (change: (current: T) => T) => { setTouched(true); setValue(change); },
    restart: () => { drafts?.drop(own); setTouched(false); setRecovered(false); setValue(initial()); },
    /** Al guardar: el efecto ya no vuelve a escribirlo porque la pantalla se cierra. */
    clear: () => { setTouched(false); drafts?.drop(own); },
  };
}
