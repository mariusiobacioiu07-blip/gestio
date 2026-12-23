"use client";

import { Send } from "lucide-react";
import { useState } from "react";
import { PhotoThumb, Signature } from "@/components/demo/Evidence";
import { Badge, Field, inputClass, Panel } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { destinations, outcomes, rejectReasons } from "@/features/deliveries/config";
import { docAmount, filePath, money, nowIso, quantities, stopStatus, time } from "@/features/deliveries/logic";
import { approveDocuments, updateStop } from "@/features/deliveries/service";
import { useDeliveries } from "@/features/deliveries/store";
import type { Stop } from "@/features/deliveries/types";
import { StatusBadge } from "./StatusBadge";
import { assignmentOptions } from "./assignment";

export function DeliveryDetail({ stop }: { stop: Stop }) {
  const { server, config, office } = useDeliveries();
  const shop = server.establishments.find((e) => e.id === stop.establishmentId)!;
  const route = server.routes.find((r) => r.id === stop.routeId);
  const name = (id?: string) => server.workers.find((w) => w.id === id)?.name ?? "—";
  const vehicle = server.vehicles.find((v) => v.id === route?.vehicleId);
  const [form, setForm] = useState({ date: stop.date, routeId: stop.routeId, phone: shop.phone, address: shop.address, notes: shop.notes });
  const [saved, setSaved] = useState(false);
  const sum = quantities(stop);
  const resolutions = stop.docs.map((d) => stop.resolutions[d.id]).filter(Boolean);
  const photos = [...new Set(resolutions.map((r) => r.evidence))].flatMap((e) => e.photos);
  const signature = resolutions.find((r) => r.evidence.signature)?.evidence;
  const incidents = server.incidents.filter((i) => i.stopId === stop.id);
  const returns = server.returns.filter((r) => r.stopId === stop.id);
  const destination = config.destinations.map((d) => destinations.find((x) => x.id === d)!.label).join(", ") || "Panel de Gestio";
  const row = (k: string, v: React.ReactNode) => <div className="flex justify-between gap-3 py-1"><dt className="text-ink-500">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>;
  const set = (change: Partial<typeof form>) => { setForm({ ...form, ...change }); setSaved(false); };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2"><StatusBadge status={stopStatus(stop, server.today)} />{stop.quick && <Badge tone="blue">Entrega rápida</Badge>}</div>
      <Panel title="Cliente y reparto">
        <dl className="text-sm">
          {row("Cliente", shop.name)}
          {row("Dirección", shop.address)}
          {row("Teléfono", shop.phone)}
          {row("Conductor", name(route?.driverId))}
          {row("Ayudante", name(route?.helperId))}
          {row("Vehículo", vehicle ? `${vehicle.name} · ${vehicle.plate}` : "—")}
          {row("Ruta", route?.name ?? "Sin asignar")}
          {row("Fecha", stop.date.split("-").reverse().join("/"))}
          {row("Importe", money(stop.docs.reduce((n, d) => n + docAmount(d), 0)))}
        </dl>
      </Panel>

      <Panel title="Pedidos, facturas, albaranes y productos">
        {!stop.quick && <p className="mb-2 text-sm">{sum.total} unidades: <b>entregadas {sum.delivered}</b>, rechazadas {sum.rejected}, no entregadas {sum.undelivered}, pendientes {sum.pending}.</p>}
        {stop.docs.map((doc) => {
          const result = stop.resolutions[doc.id];
          return (
            <div key={doc.id} className="mb-3 rounded-xl border border-line p-3 text-sm">
              <p className="font-bold">Pedido {doc.orderRef} · Factura {doc.invoiceRef} · Albarán {doc.noteRef}</p>
              <p className="text-ink-500">{result ? `${outcomes[result.outcome]} · ${name(result.by)} · ${time(result.at)}${result.reason ? ` · ${result.reason}` : ""}` : "Sin registrar"}</p>
              {doc.lines.length > 0 && (
                <table className="mt-2 w-full text-left">
                  <thead className="text-xs text-ink-500"><tr><th className="font-semibold">Producto</th><th className="text-right font-semibold">Pedidas</th><th className="text-right font-semibold">Entreg.</th><th className="text-right font-semibold">Rech.</th></tr></thead>
                  <tbody>
                    {doc.lines.map((line) => {
                      const r = result?.lines.find((l) => l.lineId === line.id);
                      return (
                        <tr key={line.id} className="border-t border-line align-top">
                          <td className="py-1 pr-2">{line.name}{r?.reason && <span className="block text-xs text-red-800">{rejectReasons[r.reason]}{r.note ? `: ${r.note}` : ""}</span>}{result?.evidence.serials[line.id] && <span className="block text-xs text-ink-500">{result.evidence.serials[line.id]}</span>}</td>
                          <td className="text-right tabular-nums">{line.qty}</td>
                          <td className="text-right tabular-nums">{r ? r.delivered : "—"}</td>
                          <td className="text-right tabular-nums">{r ? r.rejected : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
              {result && (result.evidence.receiver || result.evidence.notes || Object.keys(result.evidence.custom).length > 0) && (
                <p className="mt-2 text-ink-700">
                  {[result.evidence.receiver && `Recibe: ${result.evidence.receiver}`, result.evidence.notes, ...Object.entries(result.evidence.custom).map(([k, v]) => `${k}: ${v}`)].filter(Boolean).join(" · ")}
                </p>
              )}
            </div>
          );
        })}
      </Panel>

      <Panel title="Fotografías y firma">
        {photos.length || signature ? (
          <div className="flex flex-wrap items-end gap-3">
            {photos.map((p, i) => <PhotoThumb key={i} kind={p} />)}
            {signature?.signature && <Signature value={signature.signature} />}
          </div>
        ) : <p className="text-sm text-ink-500">Sin comprobantes todavía.</p>}
      </Panel>

      <Panel title="Sincronización y documentación">
        <dl className="text-sm">
          {row("Sincronización", stop.receivedAt ? <Badge tone="green">Recibida a las {time(stop.receivedAt)}</Badge> : <Badge>Sin datos del móvil</Badge>)}
          {row("Documentación", stop.documentState === "sent" ? <Badge tone="green">Enviada (simulado)</Badge> : stop.documentState === "review" ? <Badge tone="amber">Pendiente de revisión</Badge> : <Badge>Sin documentación</Badge>)}
          {stop.sentTo && row("Destino", stop.sentTo)}
        </dl>
        {stop.documentState !== "none" && (
          <p className="mt-1 text-xs break-words text-ink-500">Archivo: {filePath(config, { fecha: stop.date, trabajador: name(resolutions[0]?.by), vehiculo: vehicle?.name ?? "—", cliente: shop.name, factura: stop.docs[0].invoiceRef, operacion: "entrega" })}</p>
        )}
        {stop.documentState === "review" && (
          <button type="button" className={buttonClass("primary", "md", "mt-3 w-full")} onClick={() => office((d) => approveDocuments(d, stop.id, destination, nowIso(d.today)))}>
            <Send className="size-5" aria-hidden="true" /> Aprobar y enviar
          </button>
        )}
      </Panel>

      <Panel title="Incidencias y devoluciones">
        {incidents.length + returns.length === 0 && <p className="text-sm text-ink-500">Ninguna.</p>}
        <ul className="space-y-1 text-sm">
          {incidents.map((i) => <li key={i.id}><Badge tone={i.open ? "amber" : "neutral"}>{i.open ? "Abierta" : "Resuelta"}</Badge> <b>{i.title}</b>: {i.detail} <span className="text-ink-500">· {name(i.by)}, {time(i.at)}</span></li>)}
          {returns.map((r) => <li key={r.id}><Badge tone={r.status === "recibido" ? "green" : "amber"}>{r.status === "recibido" ? "Recibido en almacén" : "En tránsito de vuelta"}</Badge> {r.qty} × {r.product}</li>)}
        </ul>
      </Panel>

      <Panel title="Modificar o reasignar">
        <form className="grid gap-2 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); office((d) => updateStop(d, stop.id, form, nowIso(d.today))); setSaved(true); }}>
          <Field label="Fecha"><input type="date" required className={inputClass} value={form.date} onChange={(e) => set({ date: e.target.value })} /></Field>
          <Field label={assignmentOptions(server, config).label}>
            <select className={inputClass} value={form.routeId ?? ""} onChange={(e) => set({ routeId: e.target.value || undefined })}>
              <option value="">Sin asignar</option>
              {assignmentOptions(server, config).options.map((o) => <option key={o.id} value={o.id}>{o.text}</option>)}
            </select>
          </Field>
          <Field label="Teléfono"><input className={inputClass} value={form.phone} onChange={(e) => set({ phone: e.target.value })} /></Field>
          <Field label="Dirección"><input className={inputClass} value={form.address} onChange={(e) => set({ address: e.target.value })} /></Field>
          <div className="sm:col-span-2"><Field label="Observaciones para el trabajador"><input className={inputClass} value={form.notes} onChange={(e) => set({ notes: e.target.value })} /></Field></div>
          <button type="submit" className={buttonClass("primary", "md", "sm:col-span-2")}>Guardar cambios</button>
          {saved && <p role="status" className="text-sm font-semibold text-green-800 sm:col-span-2">Cambios guardados.</p>}
        </form>
      </Panel>

      <Panel title="Historial">
        <ol className="space-y-1 text-sm">
          {stop.history.map((h, i) => <li key={i}><span className="tabular-nums text-ink-500">{time(h.at)}</span> · {h.text}</li>)}
        </ol>
      </Panel>
    </div>
  );
}
