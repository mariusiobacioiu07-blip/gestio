"use client";

/** Piezas del móvil del trabajador comunes a cualquier funcionalidad. */
import { RefreshCw, Wifi, WifiOff, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Badge, Field, inputClass, Panel, Segmented } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import type { BaseOperation, DeviceId } from "@/features/common/devices";

type Crew = { id: string; name: string; members: string[] };

/**
 * Móviles de la demostración. Cada uno es de una persona, tenga o no jornada: la aplicación no depende
 * de cómo reparta la empresa. Si comparte la jornada con alguien, se enseña también el segundo móvil.
 */
export function CrewPhones({ people, groups, roles, hint, render }: {
  people: { id: string; name: string }[];
  /** Jornadas de hoy, solo para saber con quién se comparte el trabajo. */
  groups: Crew[];
  /** La empresa distingue conductor y ayudante: el primero conduce. */
  roles: { driver: boolean; helper: boolean };
  hint: string;
  render: (phone: { id: DeviceId; member: string; title: string }) => React.ReactNode;
}) {
  const busy = groups.find((g) => g.members.length)?.members[0];
  const [picked, setPicked] = useState<Partial<Record<DeviceId, string>>>({});
  const [shown, setShown] = useState<DeviceId>("a");
  const first = picked.a ?? busy ?? people[0].id;
  const group = groups.find((g) => g.members.includes(first));
  const mates = group?.members.filter((m) => m !== first) ?? [];
  const second = picked.b && mates.includes(picked.b) ? picked.b : mates[0];
  const role = (member: string, other: string) => (!group || group.members.length < 2 ? other : roles.driver && member === group.members[0] ? "Móvil del conductor" : roles.helper && member === group.members[1] ? "Móvil del ayudante" : other);
  const phones: { id: DeviceId; member: string; title: string }[] = [{ id: "a", member: first, title: role(first, "Móvil 1") }, ...(second ? [{ id: "b" as const, member: second, title: role(second, "Móvil 2") }] : [])];
  const active = phones.some((p) => p.id === shown) ? shown : "a";
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? id;

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <h1 className="sr-only">Aplicación del trabajador</h1>
      <Panel>
        <div data-tour="jornada">
          {people.length === 1 ? <p className="font-semibold">Móvil de {people[0].name}</p> : <Field label="¿De quién es el móvil?">
            <select className={inputClass} value={first} onChange={(e) => setPicked({ a: e.target.value })}>
              {people.map((p) => { const mine = groups.filter((g) => g.members.includes(p.id) && g.name !== p.name).map((g) => g.name); return <option key={p.id} value={p.id}>{p.name}{mine.length ? ` · ${mine.join(", ")}` : groups.some((g) => g.members.includes(p.id)) ? "" : " · sin jornada hoy"}</option>; })}
            </select>
          </Field>}
        </div>
        <p className="mt-2 text-sm text-ink-500">
          {phones.length > 1 ? hint : group ? people.length === 1 ? "Trabajas solo: todo el trabajo llega a este móvil." : "Esta persona no comparte la jornada con nadie: usa un móvil." : "Hoy no está en ninguna jornada. Puede entrar igualmente y consultar lo que ha registrado."}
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
            {phone.id === "b" && mates.length > 1 && (
              <div className="mb-2">
                <select className={inputClass} aria-label="Quién usa el segundo móvil" value={phone.member} onChange={(e) => setPicked({ ...picked, b: e.target.value })}>
                  {mates.map((m) => <option key={m} value={m}>{nameOf(m)}</option>)}
                </select>
              </div>
            )}
            {render(phone)}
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
