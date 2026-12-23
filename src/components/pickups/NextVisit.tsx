"use client";

import { CalendarClock } from "lucide-react";
import { useState } from "react";
import { Field, inputClass, Sheet } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import { addDays } from "@/features/deliveries/seed";
import { dayText, nowIso, quantities, tray } from "@/features/pickups/logic";
import { simulateNextVisit, skipDays } from "@/features/pickups/planning";
import { usePickups } from "@/features/pickups/store";

/** Mando de la demostración: hace pasar el tiempo y lleva a otro equipo a la misma tienda. */
export function NextVisit() {
  const { server, config, office } = usePickups();
  const unit = config.shared.assignBy;
  const groups = config.shared.solo ? server.deliveries.groups[unit].slice(0, 1) : server.deliveries.groups[unit];
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const waiting = tray(server).filter((o) => o.attempts.length && !o.closedAt);
  const suggested = waiting.find((o) => o.attempts.some((a) => a.at.slice(0, 10) === server.today)) ?? waiting[0] ?? server.orders.find((o) => quantities(o).shop);
  const [form, setForm] = useState({ shopId: "", groupId: "", date: "" });
  const values = { shopId: form.shopId || suggested?.shopId || "e1", groupId: form.groupId || groups[1 % groups.length].id, date: form.date || addDays(server.today, 1) };
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white p-3 shadow-card">
        <p className="text-sm font-semibold">Hoy en la demostración: {dayText(server.today)}</p>
        <button type="button" data-tour="proxima-visita" className={buttonClass("soft", "sm")} onClick={() => { setOpen(true); setMessage(""); setForm({ shopId: "", groupId: "", date: "" }); }}><CalendarClock className="size-4" aria-hidden="true" /> Simular próxima visita</button>
        {message && <p role="status" className="w-full text-sm font-semibold text-green-800">{message}</p>}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Simular próxima visita">
        <p className="mb-3 text-sm text-ink-700">Crea otra entrega de ejemplo en la tienda y pasa a ese día. Solo existe en la demostración: Gestio no genera viajes por su cuenta.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Tienda"><select className={inputClass} value={values.shopId} onChange={(e) => setForm({ ...form, shopId: e.target.value })}>{server.deliveries.establishments.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          {groups.length > 1 && <Field label="Quién va esta vez"><select className={inputClass} value={values.groupId} onChange={(e) => setForm({ ...form, groupId: e.target.value })}>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></Field>}
          <Field label="Día"><input type="date" className={inputClass} min={addDays(server.today, 1)} value={values.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" disabled={values.date <= server.today} className={buttonClass("primary", "md", "disabled:opacity-50")} onClick={() => {
            office((d) => simulateNextVisit(d, config, values, nowIso(d.today)));
            setMessage(`Ya es ${dayText(values.date)}. ${server.deliveries.establishments.find((s) => s.id === values.shopId)!.name} la visita ${groups.find((g) => g.id === values.groupId)!.name}.`);
            setOpen(false);
          }}>Ir a esa visita</button>
          <button type="button" className={buttonClass("soft", "md")} onClick={() => { office((d) => skipDays(d, config, 7, nowIso(d.today))); setMessage("Ha pasado una semana."); setOpen(false); }}>Solo avanzar una semana</button>
        </div>
        <p className="mt-3 text-sm text-ink-500">Solo aparecerán las recogidas que la oficina haya dejado para la próxima visita o para ese día.</p>
      </Sheet>
    </>
  );
}
