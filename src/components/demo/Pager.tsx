"use client";

import { useState } from "react";
import { buttonClass } from "@/components/ui/Button";

/** Enseña las primeras y deja pedir más: una empresa grande no puede pintar mil fichas de golpe. */
export function usePager<T>(list: T[], size = 20) {
  const [limit, setLimit] = useState(size);
  const left = list.length - limit;
  return {
    shown: left > 0 ? list.slice(0, limit) : list,
    pager: left > 0 && (
      <div className="mt-3 text-center">
        <p className="mb-2 text-sm text-ink-500">Viendo {limit} de {list.length}. Usa el buscador o los filtros para ir directo.</p>
        <button type="button" className={buttonClass("soft", "md", "w-full")} onClick={() => setLimit(limit + size)}>Ver {Math.min(size, left)} más</button>
      </div>
    ),
  };
}
