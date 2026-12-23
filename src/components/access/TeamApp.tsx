"use client";

import { WorkerView as DeliveriesWorker } from "@/components/deliveries/WorkerView";
import { WorkerView as PickupsWorker } from "@/components/pickups/WorkerView";
import { DeliveriesBridge, usePickups } from "@/features/pickups/store";

/** La aplicación del trabajador según lo que usa la empresa. Lo que ya existe sigue a la vista aunque se desactive. */
export function TeamApp() {
  const { server, config } = usePickups();
  if (config.modules.recogidas || server.orders.length > 0) return <PickupsWorker combined={config.modules.entregas} />;
  return <DeliveriesBridge><DeliveriesWorker /></DeliveriesBridge>;
}
