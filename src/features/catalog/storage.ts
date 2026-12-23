/**
 * Lo que este navegador recuerda de la configuración. Se guardan valores de opciones, no la estructura
 * interna: al leer, cada valor pasa por el catálogo y lo que no se reconoce se ignora.
 */
import * as D from "../deliveries/config";
import * as P from "../pickups/config";
import { peopleDims, setAssign } from "../deliveries/assign";
import type { Answers } from "../help/recommend";
import { options } from "./catalog";
import { knownAnswers } from "./recommend";
import type { Option, Value } from "./types";

export const configKey = "gestio-configuracion";
export type Saved = { id: string; name: string; at: string; config: P.PickupConfig };
export type Access = { answers: Answers; config: P.PickupConfig; saved: Saved[]; /** Ha terminado el primer acceso. */ done: boolean };
type Packed = { template: string; modified: boolean; values: Record<string, Value | Record<string, Value>>; fields: string[]; outcomes: string[]; recipients: unknown[]; folders: string[]; checks: Record<string, string>; exceptions: unknown[]; rules: unknown[]; ownRules: unknown[] };

export function pack(c: P.PickupConfig): Packed {
  return {
    template: c.template, modified: c.modified,
    values: Object.fromEntries(options.filter((o) => o.kind !== "lista").map((o) => [o.id, o.scopes ? Object.fromEntries(o.scopes.map((s) => [s.id, o.read(c, s.id)])) : o.read(c)])),
    fields: c.shared.customFields, outcomes: c.shared.customOutcomes, recipients: c.shared.recipients, folders: c.shared.fileBy,
    checks: Object.fromEntries(c.customChecks.map((x) => [x, c.checks[x] ?? "no"])), exceptions: c.productRules, rules: c.shared.rules, ownRules: c.rules,
  };
}

const record = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});
const array = (x: unknown): unknown[] => (Array.isArray(x) ? x.slice(0, 100) : []);
const text = (x: unknown) => (typeof x === "string" ? x.slice(0, 200) : "");
const texts = (x: unknown) => [...new Set(array(x).map(text).filter(Boolean))];
const known = <T extends string>(list: readonly { id: T }[], x: unknown): T | undefined => list.find((i) => i.id === x)?.id;
const valid = (o: Option, v: unknown): v is Value => (o.kind === "nivel" ? o.levels!.some((l) => l.id === v) : o.kind === "numero" ? typeof v === "number" && Number.isFinite(v) : typeof v === "boolean");

export function unpack(raw: unknown): P.PickupConfig {
  const p = record(raw);
  const template = known(P.templates, p.template) ?? "personalizada";
  const base = structuredClone(P.templates.find((t) => t.id === template)!.config);
  const values = record(p.values);
  let c = options.reduce((next, o) => {
    if (o.kind === "lista") return next;
    if (o.scopes) return o.scopes.reduce((n, s) => { const v = record(values[o.id])[s.id]; return valid(o, v) ? o.write(n, v, s.id) : n; }, next);
    const v = values[o.id];
    return valid(o, v) ? o.write(next, v) : next;
  }, base);
  // Una configuración guardada a medias no puede dejar a nadie sin trabajo ni funcionalidades.
  let assign = c.shared.assign;
  if (assign.includes("ayudante") && !assign.includes("conductor")) assign = [...assign, "conductor"];
  if (!assign.some((d) => peopleDims.includes(d))) assign = [...assign, "trabajador"];
  if (!c.modules.entregas && !c.modules.recogidas) c = { ...c, modules: { entregas: true, recogidas: true } };
  const checks = Object.entries(record(p.checks)).slice(0, 50).flatMap(([name, mode]) => { const m = known(P.checkModes, mode); return m && text(name) ? [[text(name), m] as const] : []; });
  const folders = array(p.folders).flatMap((k) => known(D.fileKeys, k) ?? []);
  const readRules = <R extends { trigger: string }>(list: unknown, fallback: R[], read: (r: Record<string, unknown>) => R | undefined) => (Array.isArray(list) ? array(list).flatMap((r) => read(record(r)) ?? []) : fallback);
  return {
    ...c,
    modified: p.modified === true,
    customChecks: checks.length || p.checks ? checks.map(([name]) => name) : c.customChecks,
    checks: { ...Object.fromEntries(P.baseChecks.map((b) => [b.id, c.checks[b.id] ?? "no"])), ...(p.checks ? Object.fromEntries(checks) : Object.fromEntries(c.customChecks.map((x) => [x, c.checks[x]]))) },
    productRules: array(p.exceptions).flatMap((x) => { const r = record(x); const mode = known(P.checkModes, r.mode); return text(r.product) && mode && text(r.check) ? [{ id: text(r.id) || text(r.product), product: text(r.product), check: text(r.check), mode }] : []; }),
    rules: readRules(p.ownRules, c.rules, (r) => {
      const [trigger, condition, action] = [known(P.triggers, r.trigger), known(P.conditions, r.condition), known(P.actions, r.action)];
      return trigger && condition && action && P.actionsFor(trigger).includes(action) ? { id: text(r.id), trigger, condition, action, value: text(r.value), active: r.active === true } : undefined;
    }),
    shared: {
      ...setAssign(c.shared, assign),
      modified: p.modified === true,
      template,
      customFields: texts(p.fields), customOutcomes: texts(p.outcomes),
      recipients: Array.isArray(p.recipients) ? array(p.recipients).flatMap((x) => { const r = record(x); return (r.channel === "correo" || r.channel === "whatsapp") && text(r.value) ? [{ channel: r.channel, department: text(r.department), value: text(r.value) }] : []; }) : c.shared.recipients,
      fileBy: Array.isArray(p.folders) ? [...new Set(folders)] : c.shared.fileBy,
      rules: readRules(p.rules, c.shared.rules, (r) => {
        const [trigger, condition, action] = [known(D.triggers, r.trigger), known(D.conditions, r.condition), known(D.actions, r.action)];
        return trigger && condition && action && D.actionsFor(trigger).includes(action) ? { id: text(r.id), trigger, condition, action, value: text(r.value), active: r.active === true } : undefined;
      }),
    },
  };
}

export const serialize = (a: Access) => JSON.stringify({ version: 1, done: a.done, answers: a.answers, config: pack(a.config), saved: a.saved.map((s) => ({ ...s, config: pack(s.config) })) });
export function parse(raw: string | null): Access | undefined {
  try {
    const data = record(JSON.parse(raw ?? "null"));
    if (data.version !== 1) return undefined;
    return {
      done: data.done === true, answers: knownAnswers(data.answers), config: unpack(data.config),
      saved: array(data.saved).slice(0, 20).flatMap((x) => { const s = record(x); return text(s.id) && text(s.name) ? [{ id: text(s.id), name: text(s.name), at: text(s.at), config: unpack(s.config) }] : []; }),
    };
  } catch { return undefined; }
}
