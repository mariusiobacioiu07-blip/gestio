"use client";

/**
 * Asignaciones habituales. Viven aparte de los datos de ejemplo, en este navegador: siguen ahí al recargar,
 * al reiniciar la demostración o al cambiar la configuración, hasta que la persona las borra.
 */
import { useSyncExternalStore } from "react";
import { shifts } from "./assign";
import type { Crew, Preset, Unit } from "./types";

export const presetsKey = "gestio-asignaciones";
const units: Unit[] = ["trabajador", "pareja", "equipo", "vehiculo", "ruta", "zona"];
const limit = 30;

const record = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const text = (x: unknown) => (typeof x === "string" ? x.slice(0, 80) : "");
const texts = (x: unknown) => (Array.isArray(x) ? x.slice(0, 200).map(text) : []);
const readCrew = (raw: unknown): Crew => {
  const c = record(raw);
  const crew: Crew = { members: texts(c.members) };
  for (const key of ["vehicleId", "teamId", "warehouseId", "branchId", "carrierId"] as const) if (text(c[key])) crew[key] = text(c[key]);
  const shift = shifts.find((s) => s.id === c.shift)?.id;
  if (shift) crew.shift = shift;
  if (Array.isArray(c.zones)) crew.zones = texts(c.zones).filter(Boolean);
  return crew;
};

export const serializePresets = (list: Preset[]) => JSON.stringify({ version: 1, list });
/** Lo que no se reconoce se ignora: un dato estropeado no puede romper la pantalla. */
export function parsePresets(raw: string | null): Preset[] {
  try {
    const data = record(JSON.parse(raw ?? "null"));
    if (data.version !== 1 || !Array.isArray(data.list)) return [];
    return data.list.slice(0, limit).flatMap((x) => {
      const p = record(x);
      const unit = units.find((u) => u === p.unit);
      if (!text(p.id) || !text(p.name) || !unit) return [];
      const crews = Object.entries(record(p.groups)).slice(0, 500).map(([id, c]) => [id, readCrew(c)] as const);
      return [{ id: text(p.id), name: text(p.name), unit, groups: Object.fromEntries(crews), names: Object.fromEntries(Object.entries(record(p.names)).slice(0, 500).map(([id, n]) => [id, text(n)])) }];
    });
  } catch { return []; }
}

const none: Preset[] = [];
let current: Preset[] | undefined;
const listeners = new Set<() => void>();
const read = () => (current ??= (() => { try { return parsePresets(localStorage.getItem(presetsKey)); } catch { return none; } })());

/** Si el navegador no deja guardar, siguen disponibles hasta recargar. */
export function savePresets(list: Preset[]) {
  current = list.slice(-limit);
  try { if (current.length) localStorage.setItem(presetsKey, serializePresets(current)); else localStorage.removeItem(presetsKey); } catch { /* sin almacenamiento */ }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const usePresets = () => useSyncExternalStore(subscribe, read, () => none);
