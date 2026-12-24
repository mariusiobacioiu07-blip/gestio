"use client";

import { ModuleWizard } from "@/components/config/ModuleWizard";
import { Panel } from "@/components/demo/ui";
import { templates, type TemplateId } from "@/features/deliveries/config";
import { useDeliveries } from "@/features/deliveries/store";
import { defaultConfig, type PickupConfig } from "@/features/pickups/config";
import { ImportSimulator } from "./ImportSimulator";

/** La demostración de Entregas guarda solo sus ajustes: aquí se completan para usar el catálogo común. */
export function SetupWizard({ onFinish }: { onFinish: () => void }) {
  const { config, setConfig } = useDeliveries();
  const whole: PickupConfig = { ...defaultConfig, template: config.template, modified: config.modified, modules: { entregas: true, recogidas: false }, shared: config };
  // Una plantilla sin tocar trae los ajustes propios de Entregas.
  const change = (next: PickupConfig) => setConfig(next.modified ? { ...next.shared, template: next.template, modified: true } : structuredClone(templates.find((t) => t.id === (next.template as TemplateId))!.config));
  return (
    <ModuleWizard lead="Configura Entregas como al registrar tu empresa" config={whole} change={change} onFinish={onFinish}
      steps={[
        { group: "entrada", title: "Introducción de entregas", tip: "comun.entrada", extra: <Panel title="Prueba una importación"><ImportSimulator methods={config.intro} /></Panel> },
        { group: "asignacion", title: "Asignación", tip: "comun.asignacion" },
        { group: "control", title: "Control de mercancía", tip: "entregas.control" },
        { group: "pruebas", title: "Confirmación", tip: "entregas.requisitos" },
        { group: "consulta", title: "Qué ve quien reparte", tip: "comun.consulta" },
        { group: "destino", title: "Destino de la información", tip: "entregas.destino", note: "Todas las integraciones son simuladas: no se conecta ni se envía nada." },
        { group: "reglas", title: "Automatizaciones", tip: "entregas.reglas" },
        { group: "seguimiento", title: "Lo que vuelve al almacén", tip: "entregas.vuelta" },
      ]} />
  );
}
