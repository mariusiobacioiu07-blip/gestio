"use client";

import { useMemo } from "react";
import { createDeviceStore, type NewOp } from "@/features/common/devices";
import { DeliveriesContext } from "@/features/deliveries/store";
import type { NewOperation } from "@/features/deliveries/store";
import { uid as deliveryUid } from "@/features/deliveries/logic";
import type { Operation as DeliveryOperation } from "@/features/deliveries/types";
import { defaultConfig, type PickupConfig } from "./config";
import { nowIso, uid } from "./logic";
import { reconfigure, withDeliveries } from "./planning";
import { createPickupSeed } from "./seed";
import { applyPickup, deliverSends, hasQueuedSends, pickupNotice } from "./service";
import type { PickupData, PickupOperation } from "./types";

/** Recogidas sobre el mismo sistema de dos móviles y cola que Entregas. */
const store = createDeviceStore<PickupData, PickupConfig, PickupOperation>({
  name: "Recogidas",
  defaultConfig,
  load: createPickupSeed,
  today: (data) => data.today,
  now: nowIso,
  uid,
  apply: applyPickup,
  notice: pickupNotice,
  reconfigure,
  hasQueuedSends,
  deliverSends,
});

export type NewPickupOperation = NewOp<PickupOperation>;
export const PickupsProvider = store.Provider;
export const PickupDevice = store.DeviceProvider;
export const usePickups = store.useStore;
export const usePickupDevice = store.useDevice;

type DeliveriesValue = NonNullable<React.ContextType<typeof DeliveriesContext>>;
/**
 * Permite usar las pantallas de Entregas dentro de una visita de Recogidas: ven los datos de esta
 * demostración y sus operaciones entran en la misma cola del móvil.
 */
export function DeliveriesBridge({ children }: { children: React.ReactNode }) {
  const pickups = usePickups();
  const value = useMemo(() => {
    const { server, views, devices, config, dispatch } = pickups;
    const device = (id: "a" | "b") => ({ ...devices[id], snapshot: null, outbox: devices[id].outbox.flatMap((o) => (o.type === "entrega" ? [{ ...o.op, status: o.status } as DeliveryOperation] : [])) });
    return {
      server: server.deliveries,
      views: { a: views.a.deliveries, b: views.b.deliveries },
      devices: { a: device("a"), b: device("b") },
      config: config.shared,
      failSend: pickups.failSend,
      touched: pickups.touched,
      pending: pickups.pending,
      dispatch: (action: { type: string; device?: "a" | "b"; op?: NewOperation }) => {
        if (action.type !== "enqueue" || !action.op) return;
        const op = { ...action.op, id: deliveryUid("op"), status: "guardada" } as DeliveryOperation;
        dispatch({ type: "enqueue", device: action.device!, op: { type: "entrega", op, id: uid("op"), label: op.label, status: "guardada" } });
      },
      office: (change: (data: DeliveriesValue["server"]) => DeliveriesValue["server"]) => pickups.office((data) => withDeliveries(data, config, change(data.deliveries), nowIso(data.today))),
      setConfig: (shared: PickupConfig["shared"]) => pickups.setConfig({ ...config, shared, modified: true }),
      setFailSend: pickups.setFailSend,
      reset: pickups.reset,
    } as unknown as DeliveriesValue;
  }, [pickups]);
  return <DeliveriesContext.Provider value={value}>{children}</DeliveriesContext.Provider>;
}
