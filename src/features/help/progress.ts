/**
 * Progreso de los recorridos, guardado solo en este navegador y solo cuando la persona empieza,
 * pausa, salta o termina uno. No contiene datos de la empresa ni de la demostración.
 */
export type TourProgress = { step: number; state: "pausado" | "hecho" | "saltado" };
export type Progress = { tours: Record<string, TourProgress>; welcomed: string[] };
export const progressKey = "gestio-ayuda";
export const emptyProgress = (): Progress => ({ tours: {}, welcomed: [] });

const states = ["pausado", "hecho", "saltado"];
/** Lee lo guardado. Cualquier contenido inesperado se descarta. */
export function parseProgress(raw: string | null): Progress {
  const clean = emptyProgress();
  try {
    const data = JSON.parse(raw ?? "null");
    for (const [id, value] of Object.entries((data?.tours ?? {}) as Record<string, TourProgress>))
      if (Number.isInteger(value?.step) && value.step >= 0 && states.includes(value.state)) clean.tours[id] = { step: value.step, state: value.state };
    if (Array.isArray(data?.welcomed)) clean.welcomed = data.welcomed.filter((x: unknown) => typeof x === "string");
  } catch {
    return emptyProgress();
  }
  return clean;
}
export const withTour = (progress: Progress, id: string, value: TourProgress): Progress => ({ ...progress, tours: { ...progress.tours, [id]: value } });
export const withWelcome = (progress: Progress, id: string): Progress => (progress.welcomed.includes(id) ? progress : { ...progress, welcomed: [...progress.welcomed, id] });
