"use client";

import { ModuleWizard } from "@/components/config/ModuleWizard";
import { Panel } from "@/components/demo/ui";
import { usePickups } from "@/features/pickups/store";
import { ImportOrders } from "./NewOrder";

export function SetupWizard({ onFinish }: { onFinish: () => void }) {
  const { config, setConfig } = usePickups();
  // Aquí solo se decide sobre recogidas; las dos funcionalidades siguen activas para las visitas compartidas.
  const { modules } = config;
  return (
    <ModuleWizard lead="Configura Recogidas a tu manera" config={{ ...config, modules: { entregas: false, recogidas: true } }} change={(next) => setConfig({ ...next, modules })} onFinish={onFinish}
      steps={[
        { group: "entrada", title: "Entrada de órdenes", tip: "comun.entrada", extra: <Panel title="Prueba una importación"><ImportOrders methods={config.shared.intro} /></Panel> },
        { group: "asignacion", title: "Asignación", tip: "comun.asignacion", note: "Entregas y recogidas de una tienda van en la misma visita." },
        { group: "condiciones", title: "Condiciones de recogida" },
        { group: "justificantes", title: "Móvil y justificantes" },
        { group: "seguimiento", title: "Reprogramación y almacén" },
        { group: "consulta", title: "Qué ve quien reparte", tip: "comun.consulta" },
        { group: "destino", title: "Destino de la información", tip: "recogidas.envios", note: "Aquí va el expediente interno. La copia de la tienda se elige en el paso 4." },
        { group: "reglas_recogidas", title: "Automatizaciones" },
      ]} />
  );
}
