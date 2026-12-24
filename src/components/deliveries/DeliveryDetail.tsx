"use client";

import { count, coverText, word } from "@/features/common/text";
import { FileText } from "lucide-react";
import { HeldCard } from "./Goods";
import { PastAttempts } from "./PastAttempts";
import { Fragment, useState } from "react";
import { PhotoThumb, Signature } from "@/components/demo/Evidence";
import { SignedCopy } from "@/components/demo/Signing";
import { Badge, Field, inputClass, Panel } from "@/components/demo/ui";
import { Merchandise } from "@/components/goods/Merchandise";
import { deliveryPackage } from "@/features/goods/documents";
import { buttonClass } from "@/components/ui/Button";
import { crewOf, details, orgOf, shownGroups, uses } from "@/features/deliveries/assign";
import { outcomes, rejectReasons, unitName } from "@/features/deliveries/config";
import { isDisputed } from "@/features/deliveries/discrepancies";
import { docAmount, docStatus, filePath, money, nowIso, quantities, shopOf, stopFiles, stopStatus, time, workerName, type FileItem } from "@/features/deliveries/logic";
import { keepGroup, updateStop } from "@/features/deliveries/service";
import { useDeliveries } from "@/features/deliveries/store";
import type { Stop } from "@/features/deliveries/types";
import { DiscrepancyCard } from "./Discrepancies";
import { SendGroups } from "./Sends";
import { DocBadge, StatusBadge } from "./StatusBadge";

export function DeliveryDetail({ stop }: { stop: Stop }) {
  const { server, config, office } = useDeliveries();
  // Una entrega repartida con la organización anterior se muestra con aquella.
  const org = orgOf(config, stop);
  const unit = org.assignBy;
  const shop = shopOf(server, stop);
  const name = (id?: string) => workerName(server, id);
  const crew = crewOf(server, config, stop);
  const [form, setForm] = useState({ date: stop.date, groupId: stop.org ? keepGroup : stop.assigned[unit], phone: shop.phone, address: shop.address, notes: shop.notes });
  const [saved, setSaved] = useState(false);
  const sum = quantities(stop);
  const files = stopFiles(server, config, stop);
  const sends = server.sends.filter((s) => s.stopId === stop.id);
  const incidents = server.incidents.filter((i) => i.stopId === stop.id);
  const returns = server.returns.filter((r) => r.stopId === stop.id);
  const held = server.held.filter((h) => h.stopId === stop.id);
  const row = (k: string, v: React.ReactNode) => <div className="flex justify-between gap-3 py-1"><dt className="text-ink-500">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>;
  const set = (change: Partial<typeof form>) => { setForm({ ...form, ...change }); setSaved(false); };
  const thumb = (file: FileItem) => {
    if (file.kind === "firma") return file.signature ? <Signature value={file.signature} /> : null;
    if (file.kind === "registro" || file.kind === "escaneo") return <FileText className="size-10 text-brand-600" aria-hidden="true" />;
    return <PhotoThumb kind={file.kind === "rechazo" || file.kind === "incidencia" ? "mercancia" : file.kind} />;
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2"><StatusBadge status={stopStatus(stop, server.today, unit)} />{stop.quick && <Badge tone="blue">Entrega rápida</Badge>}{stop.archivedAt && <Badge tone="green">Archivada</Badge>}</div>
      {(stop.discrepancies ?? []).map((item) => <DiscrepancyCard key={item.id} stop={stop} item={item} />)}
      <Panel title="Cliente y reparto">
        <dl className="text-sm">
          {row("Cliente", shop.name)}
          {row("Dirección", shop.address)}
          {row("Teléfono", shop.phone)}
          {row(unitName[unit], crew.name ?? "Sin asignar")}
          {uses(org, "conductor") && crew.members[0] && row("Conductor", name(crew.members[0]))}
          {unit !== "trabajador" && (uses(org, "conductor") ? crew.members.length > 1 && row(uses(org, "ayudante") ? "Ayudante" : "Más personas", crew.members.slice(1).map(name).join(", ")) : row("Personas", crew.members.map(name).join(", ") || "—"))}
          {details(server, { id: "", name: "", ...crew }).map((d) => <Fragment key={d.dim}>{row(d.label, d.value)}</Fragment>)}
          {row("Fecha", stop.date.split("-").reverse().join("/"))}
          {row("Importe", money(stop.docs.reduce((n, d) => n + docAmount(d), 0)))}
        </dl>
      </Panel>

      <PastAttempts data={server} stop={stop} />
      <Merchandise pack={deliveryPackage(server, config, stop, "oficina")} name={shop.name} />

      <Panel title="Pedidos, facturas, albaranes y productos">
        {!stop.quick && <p className="mb-2 text-sm">{count(sum.total, "unidad", "unidades")}: <b>entregadas {sum.delivered}</b>, rechazadas {sum.rejected}, no entregadas {sum.undelivered}, pendientes {sum.pending}{sum.disputed > 0 && <b>, en discrepancia {sum.disputed}</b>}.</p>}
        {stop.docs.map((doc) => {
          const result = stop.resolutions[doc.id];
          return (
            <div key={doc.id} className="mb-3 rounded-xl border border-line p-3 text-sm">
              <p className="font-bold">Pedido {doc.orderRef} · Factura {doc.invoiceRef} · Albarán {doc.noteRef}</p>
              <p className="text-ink-500">{result ? `${outcomes[result.outcome]} · ${name(result.by)}${result.evidence.noTime ? "" : ` · ${time(result.at)}`}${result.reason ? ` · ${result.reason}` : ""}${result.joint ? " · productos confirmados de una vez" : ""}${result.evidence.signature && result.evidence.covers ? ` · ${coverText(result.evidence.covers)}` : ""}` : "Sin registrar"}</p>
              {isDisputed(stop, doc.id) && <p className="font-semibold text-red-800">En discrepancia: se muestra el primer registro recibido, todavía sin validar.</p>}
              {doc.lines.length > 0 && (
                <table className="mt-2 w-full text-left">
                  <thead className="text-xs text-ink-500"><tr><th className="font-semibold">Producto</th><th className="text-right font-semibold">Pedidas</th><th className="text-right font-semibold">Entreg.</th><th className="text-right font-semibold">Rech.</th></tr></thead>
                  <tbody>
                    {doc.lines.map((line) => {
                      const r = result?.lines.find((l) => l.lineId === line.id);
                      return (
                        <tr key={line.id} className="border-t border-line align-top">
                          <td className="py-1 pr-2">{line.name}{r?.condition === "desperfecto" && <span className="block text-xs text-amber-900">Con desperfecto: {r.note}</span>}{r?.reason && <span className="block text-xs text-red-800">{rejectReasons[r.reason]}{r.note ? `: ${r.note}` : ""}</span>}{result?.evidence.serials[line.id] && <span className="block text-xs text-ink-500">{result.evidence.serials[line.id]}</span>}</td>
                          <td className="text-right tabular-nums">{line.qty}</td>
                          <td className="text-right tabular-nums">{r ? r.delivered : "—"}</td>
                          <td className="text-right tabular-nums">{r ? r.rejected : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
              {result && (result.evidence.receiver || result.evidence.notes || result.evidence.location || Object.keys(result.evidence.custom).length > 0) && (
                <p className="mt-2 text-ink-700">
                  {[result.evidence.receiver && `Recibe: ${result.evidence.receiver}`, result.evidence.notes, result.evidence.location, ...Object.entries(result.evidence.custom).map(([k, v]) => `${k}: ${v}`)].filter(Boolean).join(" · ")}
                </p>
              )}
              {result?.evidence.signed && <SignedCopy text={result.evidence.signed} />}
              {result?.extras?.map((x) => (
                <p key={x.batch} className="mt-2 rounded-lg bg-mist p-2">
                  <b>{name(x.by)}</b> registró lo mismo{x.evidence.noTime ? "" : ` a las ${time(x.at)}`}. {[x.evidence.receiver && `Recibe: ${x.evidence.receiver}`, x.evidence.notes, ...x.lines.map((l) => l.note), ...Object.entries(x.evidence.custom).map(([k, v]) => `${k}: ${v}`)].filter(Boolean).join(" · ") || "Sin observaciones."}
                </p>
              ))}
            </div>
          );
        })}
      </Panel>

      <Panel title="Archivos y comprobantes">
        {files.length ? (
          <ul className="space-y-2">
            {files.map((f) => (
              <li key={f.id} className="flex items-center gap-3 rounded-xl border border-line p-2">
                <span className="grid w-20 shrink-0 place-items-center overflow-hidden" aria-hidden="true">{thumb(f)}</span>
                <span className="min-w-0 text-sm break-all">
                  <b>{f.name}</b>
                  <span className="block text-xs">{name(f.by)}{f.note && ` · ${f.note}`}</span>
                  <span className="block text-xs text-ink-500">{filePath(server, config, stop, f)}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ink-500">Sin comprobantes todavía.</p>}
      </Panel>

      <Panel title="Sincronización y envíos">
        <dl className="mb-2 text-sm">
          {row("Sincronización", stop.receivedAt ? <Badge tone="green">Recibida a las {time(stop.receivedAt)}</Badge> : <Badge>Sin datos del móvil</Badge>)}
          {row("Documentación", <DocBadge status={docStatus(server, stop.id)} />)}
        </dl>
        <SendGroups sends={sends} />
      </Panel>

      <Panel title="Incidencias y devoluciones">
        {incidents.length + returns.length + held.length === 0 && <p className="text-sm text-ink-500">Ninguna.</p>}
        <ul className="space-y-1 text-sm">
          {incidents.map((i) => <li key={i.id}><Badge tone={i.open ? "amber" : "neutral"}>{i.open ? "Abierta" : "Resuelta"}</Badge> <b>{i.title}</b>: {i.detail} <span className="text-ink-500">· {name(i.by)}, {time(i.at)}</span>{i.solution && <span className="block pl-4">Resuelta por {i.closedBy}, {time(i.closedAt)}: {i.solution}</span>}{i.extras?.map((x, n) => <span key={n} className="block pl-4">También {name(x.by)}, {time(x.at)}: {x.detail}</span>)}</li>)}
          {returns.map((r) => <li key={r.id}><Badge tone={r.status === "recibido" ? "green" : "amber"}>{r.status === "recibido" ? "Recibido en almacén" : r.stays ? "Sigue en el vehículo" : "En tránsito de vuelta"}</Badge> {r.qty} × {r.product}{r.missing ? ` · ${word(r.missing, "faltó", "faltaron")} ${r.missing}` : ""}{r.past ? " · intento anterior" : ""}{r.history?.map((h, n) => <span key={n} className="block pl-4 text-ink-500">{time(h.at)} · {h.text}</span>)}</li>)}
        </ul>
        {held.length > 0 && <div className="mt-3 space-y-2"><h3 className="font-bold">Mercancía no entregada</h3>{held.map((h) => <HeldCard key={h.id} item={h} by="La oficina" />)}</div>}
      </Panel>

      <Panel title="Modificar o reasignar">
        <form className="grid gap-2 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); office((d) => updateStop(d, config, stop.id, form, nowIso(d.today))); setSaved(true); }}>
          <Field label="Fecha"><input type="date" required className={inputClass} value={form.date} onChange={(e) => set({ date: e.target.value })} /></Field>
          <Field label={`Asignar a (${unitName[config.assignBy].toLowerCase()})`}>
            <select className={inputClass} value={form.groupId ?? ""} onChange={(e) => set({ groupId: e.target.value || undefined })}>
              <option value="">Sin asignar</option>
              {stop.org && <option value={keepGroup}>{crew.name} (como estaba)</option>}
              {shownGroups(server, config, (id) => id === form.groupId).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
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
