"use client";

/** Piezas del móvil del trabajador comunes a cualquier funcionalidad. */
import { RefreshCw, Wifi, WifiOff, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge, Field, inputClass, Panel, Segmented } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import type { BaseOperation, DeviceId } from "@/features/common/devices";

type Crew = { id: string; name: string; members: string[]; vehicleId?: string };
const crewUnits = ["pareja", "vehiculo", "ruta", "zona"];

/** La jornada y los móviles que la comparten. */
export function CrewPhones<G extends Crew>({ unit, unitLabel, groups, personName, hint, render }: {
  unit: string;
  unitLabel: string;
  groups: G[];
  personName: (id: string) => string;
  hint: string;
  render: (phone: { id: DeviceId; member: string; title: string }, group: G) => React.ReactNode;
}) {
  const [groupId, setGroupId] = useState("");
  const [picked, setPicked] = useState<Partial<Record<DeviceId, string>>>({});
  const [shown, setShown] = useState<DeviceId>("a");
  const group = groups.find((g) => g.id === groupId) ?? groups[0];
  const owner = (device: DeviceId, fallback?: string) => (picked[device] && group.members.includes(picked[device]!) ? picked[device]! : fallback);
  const first = owner("a", group.members[0])!;
  const second = owner("b", group.members.find((m) => m !== first));
  const phones: { id: DeviceId; member: string; title: string }[] = [
    { id: "a", member: first, title: crewUnits.includes(unit) && group.members.length > 1 ? "Móvil del conductor" : "Móvil 1" },
    ...(second && second !== first ? [{ id: "b" as const, member: second, title: crewUnits.includes(unit) ? "Móvil del ayudante" : "Móvil 2" }] : []),
  ];
  const active = phones.some((p) => p.id === shown) ? shown : "a";

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <h1 className="sr-only">Aplicación del trabajador</h1>
      <Panel>
        <div data-tour="jornada">
          <Field label={`Jornada (reparto por ${unitLabel.toLowerCase()})`}>
            <select className={inputClass} value={group.id} onChange={(e) => { setGroupId(e.target.value); setPicked({}); }}>
              {groups.map((g) => <option key={g.id} value={g.id}>{g.name}{unit === "trabajador" ? "" : ` · ${g.members.map((m) => personName(m).split(" ")[0]).join(", ")}`}</option>)}
            </select>
          </Field>
        </div>
        <p className="mt-2 text-sm text-ink-500">
          {phones.length > 1 ? hint : "Con este reparto, esta jornada es de una sola persona y usa un móvil."}
        </p>
        {phones.length > 1 && (
          <div className="mt-2 lg:hidden">
            <Segmented label="Móvil en pantalla" value={active} onChange={setShown} options={phones.map((p) => ({ id: p.id, label: p.title }))} />
          </div>
        )}
      </Panel>
      <div className={`grid grid-cols-[minmax(0,1fr)] items-start justify-center gap-6 ${phones.length > 1 ? "lg:grid-cols-[repeat(2,minmax(0,26rem))]" : "lg:grid-cols-[minmax(0,27rem)]"}`}>
        {phones.map((phone) => (
          <div key={phone.id} className={`${active === phone.id ? "" : "hidden lg:block"} min-w-0`}>
            <p className="mb-1 text-center text-sm font-bold text-ink-700">{phone.title}</p>
            {group.members.length > 2 && (
              <div className="mb-2">
                <select className={inputClass} aria-label={`Quién usa el ${phone.title.toLowerCase()}`} value={phone.member} onChange={(e) => setPicked({ ...picked, a: first, b: second, [phone.id]: e.target.value })}>
                  {group.members.filter((m) => m === phone.member || !phones.some((p) => p.member === m)).map((m) => <option key={m} value={m}>{personName(m)}</option>)}
                </select>
              </div>
            )}
            {render(phone, group)}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Marco del móvil: vuelve arriba al cambiar de pantalla y muestra avisos y confirmaciones. */
export function PhoneFrame({ device, title, screen, notice, onCloseNotice, toast, children }: {
  device: DeviceId; title: string; screen: unknown; notice?: string; onCloseNotice: () => void; toast: string; children: React.ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const shown = useRef(screen);
  useEffect(() => {
    if (shown.current === screen) return;
    shown.current = screen;
    frame.current?.scrollTo({ top: 0 });
    if (frame.current && frame.current.getBoundingClientRect().top < 0) frame.current.scrollIntoView({ block: "start" });
  }, [screen]);
  return (
    <div ref={frame} aria-label={title} role="region" tabIndex={0} data-device={device}
      className="relative scroll-mt-2 space-y-3 lg:h-[46rem] lg:overflow-y-auto lg:rounded-[2.5rem] lg:border-8 lg:border-ink-900 lg:bg-snow lg:p-4">
      {notice && (
        <div role="alert" className="flex items-start gap-2 rounded-xl bg-amber-100 p-3 text-sm font-semibold text-amber-900">
          <span className="flex-1">{notice}</span>
          <button type="button" aria-label="Cerrar aviso" onClick={onCloseNotice} className="grid size-8 shrink-0 place-items-center"><X className="size-4" aria-hidden="true" /></button>
        </div>
      )}
      {toast && <p role="status" className="rounded-xl bg-ink-900 p-3 text-sm font-semibold text-white">{toast}</p>}
      {children}
    </div>
  );
}

/** Conexión simulada y cola de operaciones sin sincronizar. */
export function DeviceBar({ online, failNext, outbox, synced, notice, setOnline, setFailNext, retry }: {
  online: boolean; failNext: boolean; outbox: BaseOperation[]; synced: number; notice?: string;
  setOnline: (online: boolean) => void; setFailNext: (value: boolean) => void; retry: (id: string) => void;
}) {
  return (
    <div className="space-y-2" data-tour="conexion">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge tone={online ? "green" : "red"}>{online ? <Wifi className="size-3.5" aria-hidden="true" /> : <WifiOff className="size-3.5" aria-hidden="true" />}{online ? "Conectado" : "Sin conexión"}</Badge>
        <button type="button" onClick={() => setOnline(!online)} className={buttonClass("soft", "sm")}>{online ? "Simular sin cobertura" : "Recuperar conexión"}</button>
      </div>
      <label className="flex min-h-10 items-center gap-2 text-sm">
        <input type="checkbox" className="size-5 accent-brand-600" checked={failNext} onChange={(e) => setFailNext(e.target.checked)} /> Simular error en el próximo envío
      </label>
      {outbox.length > 0 && (
        <ul aria-label="Operaciones sin sincronizar" className="space-y-1">
          {outbox.map((op) => (
            <li key={op.id} className="rounded-xl bg-mist p-2 text-sm">
              <p className="font-semibold">{op.label}</p>
              <div className="flex flex-wrap items-center gap-2">
                {op.status === "error" ? (
                  <>
                    <Badge tone="red">Error de envío</Badge>
                    <button type="button" onClick={() => retry(op.id)} className={buttonClass("primary", "sm")}><RefreshCw className="size-4" aria-hidden="true" /> Reintentar</button>
                  </>
                ) : op.status === "enviando" ? (
                  <Badge tone="blue">Enviando…</Badge>
                ) : (
                  <><Badge tone="amber">Guardado en el dispositivo</Badge><Badge>Pendiente de sincronización</Badge></>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {!outbox.length && synced > 0 && !notice && <p role="status" className="text-sm font-semibold text-green-800">Sincronizado: la empresa ha recibido todo.</p>}
    </div>
  );
}
