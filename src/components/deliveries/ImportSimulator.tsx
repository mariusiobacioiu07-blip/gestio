"use client";

import { count } from "@/features/common/text";
import { CircleAlert, FileUp, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { usePager } from "@/components/demo/Pager";
import { Badge, Field, inputClass, Segmented } from "@/components/demo/ui";
import { buttonClass } from "@/components/ui/Button";
import type { IntroMethod } from "@/features/deliveries/config";
import { useRemembered } from "@/features/common/drafts";
import { usualGroups } from "@/features/deliveries/suggest";
import { sampleImport, type Draft, type ImportRow } from "@/features/deliveries/service";
import { useDeliveries } from "@/features/deliveries/store";

/** Métodos en los que alguien aporta un archivo o un código. */
export const fileMethods: IntroMethod[] = ["pdf", "excel", "csv", "masiva", "foto", "qr", "barras"];
/** Métodos en los que las entregas llegan solas desde otro sistema. */
export const autoMethods: IntroMethod[] = ["correo", "erp", "api"];

export const methodNames: Partial<Record<IntroMethod, string>> = { pdf: "PDF", excel: "Excel", csv: "CSV", masiva: "Masiva", foto: "Foto", qr: "QR", barras: "Barras", correo: "Correo", erp: "ERP", api: "API" };
const actionNames: Partial<Record<IntroMethod, string>> = {
  pdf: "Leer PDF de ejemplo", excel: "Abrir Excel de ejemplo", csv: "Abrir CSV de ejemplo", masiva: "Subir lote de ejemplo",
  foto: "Fotografiar documento", qr: "Leer código QR", barras: "Leer código de barras",
};

/** Ninguno de estos archivos se abre ni se sube. Sin `onImport` es solo una vista previa. */
export function ImportSimulator({ methods, onImport }: { methods: IntroMethod[]; onImport?: (drafts: Draft[], origin: string) => void }) {
  const available = fileMethods.filter((m) => methods.includes(m));
  const [method, setMethod] = useState<IntroMethod | undefined>(available[0]);
  const chosen = method && available.includes(method) ? method : available[0];
  if (!chosen) return <p className="rounded-xl bg-mist p-3 text-sm">No hay ningún método de importación con archivo o código seleccionado.</p>;
  return (
    <div className="space-y-3">
      <Segmented label="Método de importación" value={chosen} onChange={setMethod} options={available.map((id) => ({ id, label: methodNames[id]! }))} />
      <Flow key={chosen} method={chosen} onImport={onImport} />
    </div>
  );
}

function Flow({ method, onImport }: { method: IntroMethod; onImport?: (drafts: Draft[], origin: string) => void }) {
  const { server, config } = useDeliveries();
  const [state, setState] = useState<"idle" | "reading" | "setup" | "review">("idle");
  const [column, setColumn] = useState("");
  /** Lo que se contestó la última vez con este tipo de archivo: no se vuelve a preguntar. */
  const [known, setKnown] = useRemembered(`columna-${method}`, "");
  /** Direcciones corregidas y confirmadas, factura a factura. */
  const [address, setAddress] = useState<Record<string, string>>({});
  const [confirmed, setConfirmed] = useState<Record<string, boolean>>({});
  const [date, setDate] = useState(server.today);
  const [usual, setUsual] = useState(false);
  const { file, rows: source } = sampleImport(server, method);
  const needsSetup = method === "excel" || method === "csv";

  useEffect(() => {
    if (state !== "reading") return;
    const timer = setTimeout(() => setState(needsSetup && !known ? "setup" : "review"), 800);
    return () => clearTimeout(timer);
  }, [state, needsSetup, known]);

  const taken = new Set(server.stops.flatMap((s) => s.docs.map((d) => d.invoiceRef.toLowerCase())));
  const rows = source.map((row) => ({ ...row, duplicate: taken.has(row.invoiceRef.toLowerCase()) }));
  const usable = (r: (typeof rows)[number]) => !r.duplicate && (!r.doubt || confirmed[r.invoiceRef]);
  const ready = rows.filter(usable);
  const resolved = (row: ImportRow) => (row.doubt && address[row.invoiceRef]) || row.address;
  // Lo dudoso y lo repetido va primero: es lo único que hay que mirar.
  const page = usePager(rows.length > 20 ? [...rows].sort((a, b) => Number(b.duplicate || Boolean(b.doubt)) - Number(a.duplicate || Boolean(a.doubt))) : rows, 20);
  const shops = new Map(server.establishments.map((e) => [`${e.name}|${e.address}`.toLowerCase(), e.id]));
  const suggest = usualGroups(server, config);
  const groupFor = (r: ImportRow) => suggest(shops.get(`${r.client}|${resolved(r)}`.toLowerCase()) ?? "")?.groupId;
  const withUsual = config.solo || config.autoAssign ? 0 : ready.filter(groupFor).length;

  if (state === "idle")
    return (
      <button type="button" className={buttonClass("soft", "md", "w-full")} onClick={() => { setState("reading"); setConfirmed({}); setAddress({}); setColumn(""); }}>
        <FileUp className="size-5" aria-hidden="true" /> {actionNames[method]}
      </button>
    );
  if (state === "reading")
    return (
      <p role="status" className="flex items-center justify-center gap-2 rounded-xl bg-mist p-4 font-semibold">
        <Loader2 className="size-5 animate-spin" aria-hidden="true" /> Reconociendo {file}…
      </p>
    );
  if (state === "setup")
    return (
      <div className="space-y-2 rounded-xl border border-line bg-white p-3 text-sm">
        <p className="font-bold">{file}</p>
        {method === "csv" && <pre className="overflow-x-auto rounded-lg bg-mist p-2 text-xs">{source.slice(0, 6).map((r) => `${r.invoiceRef};${r.client};${r.lines[0].qty};${r.lines[0].name}`).join("\n")}</pre>}
        <Field label={method === "excel" ? "¿Qué columna es el número de factura?" : "¿Qué separa las columnas?"}>
          <select className={inputClass} value={column} onChange={(e) => setColumn(e.target.value)}>
            <option value="">Elige una opción</option>
            {(method === "excel" ? ["Columna A · Nº factura", "Columna B · Cliente", "Columna C · Cantidad"] : ["Punto y coma (;)", "Coma (,)", "Tabulador"]).map((o) => <option key={o}>{o}</option>)}
          </select>
        </Field>
        {column && !column.includes("factura") && !column.includes(";") && <p role="alert" className="font-semibold text-red-800">Con esa opción los datos no cuadran. Prueba otra.</p>}
        <button type="button" disabled={!column.includes("factura") && !column.includes(";")} className={buttonClass("primary", "md", "w-full disabled:opacity-50")} onClick={() => { setKnown(column); setState("review"); }}>
          Continuar
        </button>
      </div>
    );

  return (
    <>
      <p role="status" className="font-semibold">
        {file}: {count(rows.length, "registro leído", "registros leídos")}, {count(ready.length, "listo")}, {count(rows.filter((r) => r.duplicate).length, "duplicado")}.
      </p>
      {needsSetup && known && <p className="text-sm text-ink-700">Leído con «{known}», como la última vez. <button type="button" className="min-h-11 font-semibold text-brand-600 underline" onClick={() => { setColumn(known); setKnown(""); setState("setup"); }}>Cambiar</button></p>}
      <ul className="space-y-2">
        {page.shown.map((row) => (
          <li key={row.invoiceRef} className="rounded-xl border border-line bg-white p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold">{row.invoiceRef} · {row.client}</span>
              {row.duplicate ? <Badge tone="red">Duplicada: no se importa</Badge> : row.doubt && !confirmed[row.invoiceRef] ? <Badge tone="amber">Dato dudoso</Badge> : <Badge tone="green">Correcta</Badge>}
            </div>
            <p className="text-ink-500">{row.lines.map((l) => `${l.qty} × ${l.name}`).join(", ")} · {resolved(row)}</p>
            {row.doubt && !row.duplicate && !confirmed[row.invoiceRef] && (
              <div className="mt-2 rounded-lg bg-amber-50 p-2">
                <p className="flex items-center gap-2 font-semibold text-amber-900"><CircleAlert className="size-4" aria-hidden="true" />{row.doubt}</p>
                <Field label="Comprueba la dirección">
                  <input className={inputClass} value={address[row.invoiceRef] ?? row.address.replace("?", "4")} onChange={(e) => setAddress({ ...address, [row.invoiceRef]: e.target.value })} />
                </Field>
                <button type="button" className={buttonClass("primary", "sm", "mt-2")} onClick={() => { setAddress({ ...address, [row.invoiceRef]: address[row.invoiceRef] ?? row.address.replace("?", "4") }); setConfirmed({ ...confirmed, [row.invoiceRef]: true }); }}>Confirmar dato</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {page.pager}
      {onImport && (
        <div className="space-y-2 rounded-xl bg-mist p-3" data-tour="importar-asignar">
          <Field label="Para el día"><input type="date" required min={server.today} className={inputClass} value={date} onChange={(e) => setDate(e.target.value || server.today)} /></Field>
          {withUsual > 0 && <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-5 shrink-0 accent-brand-600" checked={usual} onChange={(e) => setUsual(e.target.checked)} />Asignar a quien suele ir a cada cliente ({withUsual} de {ready.length})</label>}
        </div>
      )}
      {onImport ? (
        <button type="button" disabled={!ready.length} className={buttonClass("primary", "md", "w-full disabled:opacity-50")}
          onClick={() => {
            onImport(ready.map((r) => ({ client: r.client, address: resolved(r), invoiceRef: r.invoiceRef, lines: r.lines, date, groupId: usual ? groupFor(r) : undefined })), `Importado desde ${methodNames[method]} (${file})`);
            setState("idle");
          }}>
          Importar {count(ready.length, "factura")}
        </button>
      ) : (
        <p className="text-sm text-ink-500">Vista previa: en el panel de empresa podrás crear las entregas.</p>
      )}
    </>
  );
}
