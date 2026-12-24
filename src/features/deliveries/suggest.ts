/** Lo que ya se sabe de trabajos anteriores, para no volver a escribirlo. */
import { uses, type Reassign } from "./assign";
import type { DeliveryConfig } from "./config";
import type { Data, Stop } from "./types";

/** Quién ha recibido antes en un establecimiento, lo más reciente primero. */
export function knownReceivers(data: Pick<Data, "stops">, shopId: string, extra: { name?: string; at: string }[] = [], limit = 3): string[] {
  const seen = data.stops.filter((s) => s.establishmentId === shopId)
    .flatMap((s) => [...Object.values(s.resolutions), ...(s.attempts ?? [])])
    .flatMap((r) => [r, ...(r.extras ?? [])])
    .map((r) => ({ name: r.evidence.receiver, at: r.at }));
  const names = [...extra, ...seen].filter((x) => x.name?.trim()).sort((a, b) => b.at.localeCompare(a.at)).map((x) => x.name!.trim());
  return names.filter((n, i) => names.findIndex((m) => m.toLowerCase() === n.toLowerCase()) === i).slice(0, limit);
}

type Past = { status?: string; establishmentId?: string; shopId?: string; date: string; assigned: Stop["assigned"]; org?: Stop["org"] };
export type Usual = { groupId: string; why: "habitual" | "zona" };
/**
 * Jornada que suele llevar cada cliente: la que más veces ha ido y, a igualdad, la última. Sin historial, la que cubre su zona si solo hay una.
 * Es una propuesta: nadie recibe nada hasta que la oficina la confirma.
 */
export function usualGroups(data: Data, config: DeliveryConfig, past: Past[] = data.stops): (shopId: string) => Usual | undefined {
  const unit = config.assignBy;
  const groups = new Set(data.groups[unit].map((g) => g.id));
  const times = new Map<string, Map<string, { n: number; date: string }>>();
  for (const item of past) {
    const shop = item.establishmentId ?? item.shopId!;
    const groupId = item.assigned[unit];
    if (item.org || item.status === "cancelada" || !groupId || !groups.has(groupId)) continue;
    const own = times.get(shop) ?? new Map<string, { n: number; date: string }>();
    const known = own.get(groupId);
    own.set(groupId, { n: (known?.n ?? 0) + 1, date: known && known.date > item.date ? known.date : item.date });
    times.set(shop, own);
  }
  const zones = new Map(data.establishments.map((e) => [e.id, e.zone]));
  const byZone = new Map<string, string[]>();
  if (uses(config, "zona") || unit === "zona") for (const g of data.groups[unit]) for (const z of g.zones ?? []) byZone.set(z, [...(byZone.get(z) ?? []), g.id]);
  return (shopId) => {
    const [own] = [...(times.get(shopId) ?? [])].sort(([, a], [, b]) => b.n - a.n || b.date.localeCompare(a.date));
    if (own) return { groupId: own[0], why: "habitual" };
    const cover = byZone.get(zones.get(shopId) ?? "");
    return cover?.length === 1 ? { groupId: cover[0], why: "zona" } : undefined;
  };
}

/** Reparte trabajo entre varias jornadas: cada operación va a la que menos lleva, primero entre las de su zona. */
export function spread(items: { id: string; zone: string }[], groups: { id: string; load: number; zones?: string[] }[]): Reassign[] {
  const load = new Map(groups.map((g) => [g.id, g.load]));
  return items.flatMap(({ id, zone }) => {
    const near = groups.filter((g) => g.zones?.includes(zone));
    const best = (near.length ? near : groups).reduce<string | undefined>((a, g) => (a === undefined || load.get(g.id)! < load.get(a)! ? g.id : a), undefined);
    if (!best) return [];
    load.set(best, load.get(best)! + 1);
    return [{ id, groupId: best }];
  });
}
