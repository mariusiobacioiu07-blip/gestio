"use client";

import { SendList } from "@/components/demo/SendList";
import { nowIso } from "@/features/deliveries/logic";
import { approveSends, retrySend } from "@/features/deliveries/service";
import { useDeliveries } from "@/features/deliveries/store";
import type { Send } from "@/features/deliveries/types";

/** Envíos de Entregas: la oficina aprueba registro a registro. */
export function SendGroups({ sends, showTitle }: { sends: Send[]; showTitle?: boolean }) {
  const { office } = useDeliveries();
  return (
    <SendList sends={sends} showTitle={showTitle} onRetry={(id) => office((d) => retrySend(d, id, nowIso(d.today)))}
      onApprove={(first) => office((d) => approveSends(d, first.stopId!, first.batch, nowIso(d.today)))} />
  );
}
