"use client";

import { createDeviceStore, type NewOp } from "@/features/common/devices";
import { regroup } from "./assign";
import { defaultConfig, type DeliveryConfig } from "./config";
import { applyOperation, duplicateNotice, nowIso, uid } from "./logic";
import { deliverSends, loadData } from "./service";
import type { Data, Operation } from "./types";

export type { DeviceId } from "@/features/common/devices";
export type NewOperation = NewOp<Operation>;

/** Entregas sobre el sistema común de dos móviles con cola. */
const store = createDeviceStore<Data, DeliveryConfig, Operation>({
  name: "Entregas",
  defaultConfig,
  load: loadData,
  today: (data) => data.today,
  now: nowIso,
  uid,
  apply: applyOperation,
  notice: duplicateNotice,
  reconfigure: regroup,
  hasQueuedSends: (data) => data.sends.some((s) => s.status === "en_cola"),
  deliverSends,
});

export const DeliveriesProvider = store.Provider;
/** Permite que otra funcionalidad muestre pantallas de Entregas con sus propios datos y su propia cola. */
export const DeliveriesContext = store.Context;
export const DeviceProvider = store.DeviceProvider;
export const useDeliveries = store.useStore;
export const useDevice = store.useDevice;
