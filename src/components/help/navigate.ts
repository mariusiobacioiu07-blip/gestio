/** Encontrar elementos en pantalla y llegar hasta ellos. Ningún paso espera para siempre. */
import type { HelpScreen } from "./HelpProvider";
import type { Place } from "@/features/help/types";

const visible = (el: Element) => {
  const box = el.getBoundingClientRect();
  return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== "hidden";
};
export function findAnchor(anchor: string): HTMLElement | undefined {
  const el = [...document.querySelectorAll<HTMLElement>(`[data-tour="${CSS.escape(anchor)}"]`)].find(visible);
  // El icono de ayuda identifica su panel: se resalta entero.
  return anchor.startsWith("ayuda-") ? (el?.closest("section") ?? el) : el;
}
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export type Moves = { screen: () => HelpScreen | undefined; goToStep: () => ((step: number) => void) | undefined; push: (href: string) => void; cancelled: () => boolean };

/** Lleva a la pantalla y devuelve el elemento, o nada si no está disponible con la configuración actual. */
export async function reach(place: Omit<Place, "label" | "href"> & { href?: string }, moves: Moves): Promise<HTMLElement | undefined> {
  document.querySelectorAll<HTMLDialogElement>("dialog[open]:not([data-help])").forEach((d) => d.close());
  const inside = moves.screen()?.visit?.(place);
  // Al entrar en el panel cambia la pantalla que atiende: la segunda llamada llega a la nueva y, si es la misma, no hace nada.
  if (inside) { await wait(80); if (moves.cancelled()) return; moves.screen()?.visit?.(place); }
  const path = inside ? undefined : place.href?.split("#")[0];
  if (path && place.href && (place.href.includes("#") || location.pathname !== path)) moves.push(place.href);
  for (let i = 0; i < 100 && ((path && location.pathname !== path) || (place.tab && place.tab !== "visitante" && !moves.screen())); i++) {
    await wait(100);
    if (moves.cancelled()) return;
  }
  if (!inside && path && moves.screen()?.visit?.(place)) { await wait(80); moves.screen()?.visit?.(place); }
  if (!inside && place.tab && place.tab !== "visitante" && moves.screen()?.tab !== place.tab) moves.screen()?.goTo(place.tab);
  await wait(60);
  if (!inside && place.step !== undefined) { moves.goToStep()?.(place.step); await wait(60); }
  if (!place.anchor) return;
  const presses = new Map<string, number>();
  for (let i = 0; i < 24; i++) {
    if (moves.cancelled()) return;
    const found = findAnchor(place.anchor);
    if (found) return found;
    // Abre lo necesario empezando por lo más cercano al destino.
    const next = [...(place.open ?? [])].reverse().find((a) => findAnchor(a) && (presses.get(a) ?? 0) < 3);
    if (next) {
      presses.set(next, (presses.get(next) ?? 0) + 1);
      findAnchor(next)!.click();
    }
    await wait(120);
  }
}

export function bringIntoView(el: HTMLElement) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const margin = el.style.scrollMarginTop;
  el.style.scrollMarginTop = "88px";
  el.scrollIntoView({ block: "start", behavior: calm ? "instant" : "smooth" });
  el.style.scrollMarginTop = margin;
}
