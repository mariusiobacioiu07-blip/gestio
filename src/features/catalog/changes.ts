/** Diferencias entre dos configuraciones, en palabras, y a quién afectan. */
import { actions as deliveryActions, triggers as deliveryTriggers } from "../deliveries/config";
import { actions, checkLabel, checkModes, triggers, type PickupConfig } from "../pickups/config";
import { groupOf, isOn, options, valueText } from "./catalog";
import type { Group, GroupId, Option } from "./types";

export type Change = { id: string; group: GroupId; name: string; scope?: string; before: string; after: string };
const name = (list: readonly { id: string; label: string }[], id: string) => list.find((x) => x.id === id)?.label ?? id;
type AnyRule = { id: string; trigger: string; action: string; active: boolean; condition: string; value: string };
export const ruleText = (kind: "reglas" | "reglas_recogidas", r: AnyRule) => {
  const [t, a] = kind === "reglas" ? [deliveryTriggers, deliveryActions] : [triggers, actions];
  return `${name(t, r.trigger)} → ${name(a, r.action)}`;
};
const ruleState = (r?: AnyRule) => (!r ? "No existe" : r.active ? "Activa" : "Desactivada");

export function changes(from: PickupConfig, to: PickupConfig): Change[] {
  const list: Change[] = [];
  for (const o of options) {
    // Las condiciones propias se comparan una a una más abajo.
    if (o.id === "condicion.propias") continue;
    for (const scope of o.scopes ?? [undefined]) {
      const [a, b] = [o.read(from, scope?.id), o.read(to, scope?.id)];
      // En una elección única basta con nombrar la que queda.
      if (a === b || (o.kind === "una" && !b)) continue;
      const before = o.kind === "una" ? (options.find((x) => x.group === o.group && x.question === o.question && x.kind === "una" && x.read(from))?.name ?? "—") : valueText(o, a);
      list.push({ id: o.id, group: o.group, name: o.kind === "una" ? o.question : o.name, scope: scope?.label, before, after: o.kind === "una" ? o.name : valueText(o, b) });
    }
  }
  const extra = (id: string, group: GroupId, title: string, a: string, b: string) => { if (a !== b) list.push({ id, group, name: title, before: a || "Ninguno", after: b || "Ninguno" }); };
  for (const check of new Set([...from.customChecks, ...to.customChecks])) {
    const mode = (c: PickupConfig) => (c.customChecks.includes(check) ? name(checkModes, c.checks[check] ?? "no") : "No existe");
    extra(`propia.${check}`, "condiciones", check, mode(from), mode(to));
  }
  const exceptions = (c: PickupConfig) => c.productRules.map((r) => `${r.product}: ${checkLabel(r.check)} (${name(checkModes, r.mode)})`).join("; ");
  if (from.productRules.map((r) => r.product).join() === to.productRules.map((r) => r.product).join()) extra("condicion.productos", "condiciones", "Excepciones por producto", exceptions(from), exceptions(to));
  const people = (c: PickupConfig) => c.shared.recipients.map((r) => `${r.department}: ${r.value}`).join("; ");
  if (from.shared.recipients.map((r) => r.department).join() === to.shared.recipients.map((r) => r.department).join()) extra("destino.destinatarios", "destino", "Destinatarios y departamentos", people(from), people(to));
  // Las mismas carpetas en otro orden también cambian dónde queda cada archivo.
  if ([...from.shared.fileBy].sort().join() === [...to.shared.fileBy].sort().join()) extra("carpetas.orden", "destino", "Orden de las carpetas", from.shared.fileBy.join(" / "), to.shared.fileBy.join(" / "));
  const rules = (kind: "reglas" | "reglas_recogidas", a: AnyRule[], b: AnyRule[]) => {
    for (const id of new Set([...a, ...b].map((r) => r.id))) {
      const [x, y] = [a.find((r) => r.id === id), b.find((r) => r.id === id)];
      if (JSON.stringify(x) === JSON.stringify(y)) continue;
      const [old, next] = [x && ruleText(kind, x), y && ruleText(kind, y)];
      const edited = ruleState(x) === ruleState(y);
      list.push({ id: `${kind}.${id}`, group: kind, name: (next ?? old)!, before: edited ? old! : ruleState(x), after: edited ? (old === next ? "Condición modificada" : next!) : ruleState(y) });
    }
  };
  rules("reglas", from.shared.rules, to.shared.rules);
  rules("reglas_recogidas", from.rules, to.rules);
  return list;
}

/** Apartados tocados por unos cambios, con su efecto en el equipo, lo pendiente y lo futuro. */
export const impact = (list: Change[]): Group[] => [...new Set(list.map((c) => c.group))].map(groupOf);

/** Otras preguntas que han cambiado además de la que se ha tocado: hay que contarlo, nunca callarlo. */
export function sideEffects(touched: Option, from: PickupConfig, to: PickupConfig): Change[] {
  return changes(from, to).filter((c) => { const o = options.find((x) => x.id === c.id); return !(o && o.group === touched.group && o.question === touched.question && (o.id === touched.id || o.kind === "una")); });
}
export const activeOptions = (config: PickupConfig, list: Option[] = options) => list.filter((o) => isOn(o, config));
