/** Lo que una empresa ha dicho que necesita y Gestio todavía no hace. Se enseña junto a la propuesta. */
import { gaps, type Gap, type GapId } from "../../content/catalog/es/cobertura";
import { has, type Answers } from "../help/recommend";
import { relevant } from "./recommend";

export function coverage(raw: Answers): (Gap & { id: GapId })[] {
  const a = relevant(raw);
  const is = (q: string, ...ids: string[]) => ids.some((id) => has(a, q, id));
  const pickups = is("gestionar", "recogidas");
  const found: [GapId, boolean][] = [
    ["ninguna", is("gestionar", "ninguna")],
    ["recogidas", is("actividad", "inversa") && is("gestionar", "entregas") && !pickups],
    ["control", is("actividad", "terceros", "operador", "especializado")],
    ["temperatura", is("mercancias", "frio")],
    ["peligrosa", is("requisitos", "peligrosa")],
    ["retornos", is("retornos", "envases", "pales")],
    ["existencias", is("actividad", "operador")],
    ["mudanza", is("actividad", "mudanzas")],
    ["subcontratas", is("flota", "subcontratados")],
    ["horario", is("requisitos", "cita")],
    ["especial", is("actividad", "especializado")],
    ["vehiculos", is("mercancias", "vehiculos")],
  ];
  return found.flatMap(([id, on]) => (on ? [{ id, ...gaps[id] }] : []));
}
