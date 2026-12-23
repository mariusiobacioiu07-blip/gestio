"use client";

import { count } from "@/features/common/text";
import { Building2, Settings2, Smartphone, Warehouse } from "lucide-react";
import { useEffect, useState } from "react";
import { DemoShell } from "@/components/demo/DemoShell";
import { Sheet } from "@/components/demo/ui";
import { useHelpScreen } from "@/components/help/HelpProvider";
import { buttonClass } from "@/components/ui/Button";
import { DeliveriesProvider, useDeliveries } from "@/features/deliveries/store";
import { CompanyView } from "./CompanyView";
import { SetupWizard } from "./SetupWizard";
import { WarehouseView } from "./WarehouseView";
import { WorkerView } from "./WorkerView";

const tabs = [
  { id: "config", label: "Configurar", icon: Settings2 },
  { id: "empresa", label: "Empresa", icon: Building2 },
  { id: "trabajador", label: "Trabajador", icon: Smartphone },
  { id: "almacen", label: "Almacén", icon: Warehouse },
] as const;
type Tab = (typeof tabs)[number]["id"];

function Demo() {
  const { reset, pending, config, setConfig } = useDeliveries();
  const [tab, setTab] = useState<Tab>("config");
  const [confirming, setConfirming] = useState(false);
  // Al reiniciar se vuelven a montar las pantallas, sin filtros ni formularios a medias.
  const [round, setRound] = useState(0);

  const show = (next: Tab) => { setTab(next); window.scrollTo({ top: 0, behavior: "instant" }); };
  useHelpScreen({ module: "entregas", tab, goTo: (id) => show(id as Tab), config, applyConfig: (next) => setConfig(next as typeof config) });

  return (
    <DemoShell name="Entregas" backHref="/funcionalidades/entregas" tabs={[...tabs]} tab={tab} onTab={show} onReset={() => setConfirming(true)}>
      {pending > 0 && (tab === "empresa" || tab === "almacen") && (
        <p role="status" className="mb-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">
          Los móviles tienen {count(pending, "operación", "operaciones")} sin sincronizar: todavía no aparecen aquí.
        </p>
      )}
      <div key={round}>
        {tab === "config" && <SetupWizard onFinish={() => show("trabajador")} />}
        {tab === "empresa" && <CompanyView />}
        {tab === "almacen" && <WarehouseView />}
        {/* El móvil se mantiene montado para conservar la pantalla al cambiar de perspectiva. */}
        <div hidden={tab !== "trabajador"}><WorkerView /></div>
      </div>
      <Sheet open={confirming} onClose={() => setConfirming(false)} title="¿Reiniciar la demostración?">
        <p className="mb-4 text-ink-700">Se recuperan los datos y la configuración iniciales.</p>
        <div className="flex gap-2">
          <button type="button" className={buttonClass("primary", "md")} onClick={() => { reset(); setRound(round + 1); setTab("config"); setConfirming(false); }}>Sí, reiniciar</button>
          <button type="button" className={buttonClass("soft", "md")} onClick={() => setConfirming(false)}>Cancelar</button>
        </div>
      </Sheet>
    </DemoShell>
  );
}

/** Se monta en el navegador porque los datos de ejemplo usan la fecha de hoy. */
export function DeliveriesDemo() {
  const [today, setToday] = useState<string>();
  useEffect(() => {
    const now = new Date();
    setToday(new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10));
  }, []);
  if (!today) return <p className="grid min-h-dvh place-items-center bg-mist font-semibold">Cargando la demostración…</p>;
  return (
    <DeliveriesProvider today={today}>
      <Demo />
    </DeliveriesProvider>
  );
}
