/** La configuración contada en frases que entiende cualquiera. Todo sale del catálogo y de los valores reales. */
import { listed } from "../common/text";
import type { PickupConfig } from "../pickups/config";
import { activeModules, applies, groupsFor, isOn, options, optionsIn, rulePieces } from "./catalog";
import { ruleText } from "./changes";
import type { Group, GroupId, Option } from "./types";

export const listText = listed;
const lower = (text: string) => (/^[A-ZÁÉÍÓÚ]{2}/.test(text) || /^(Excel|WhatsApp|Google|OneDrive|Dropbox|Webhooks|Drive)/.test(text) ? text : text[0].toLowerCase() + text.slice(1));
const names = (list: Option[]) => listText(list.map((o) => lower(o.name)));
const wholesale = ["control.conjunta", "control.resto", "control.firma"];
export type SummaryLine = { group: Group; lines: string[] };

export function summary(config: PickupConfig): SummaryLine[] {
  const active = activeModules(config);
  const on = (group: GroupId, prefix = "") => optionsIn(group, active).filter((o) => o.id.startsWith(prefix) && isOn(o, config));
  const one = (group: GroupId, question: string) => on(group).find((o) => o.kind === "una" && o.question === question)?.name;
  const required = (group: GroupId, prefix: string) => {
    const items = on(group, prefix).filter((o) => o.kind === "nivel");
    const scopes = items[0]?.scopes ?? [];
    return scopes.map((s) => { const must = items.filter((o) => o.read(config, s.id) === "obligatorio"); return `${s.label}: ${must.length ? `${names(must)} (obligatorio)` : "sin pruebas obligatorias"}`; });
  };
  const has = (id: string) => config.shared.assign.includes(id as never);
  const lines: Record<GroupId, () => string[]> = {
    funciones: () => [active.map((m) => (m === "entregas" ? "Entregas" : "Recogidas")).join(" y ")],
    entrada: () => [
      config.shared.quickOnly && active.includes("entregas") ? "Entregas: el equipo fotografía el documento y lo envía, sin preparar nada antes" : "",
      ...(config.shared.quickOnly && !active.includes("recogidas") ? [] : [`Entrada: ${names(on("entrada").filter((o) => o.question === "¿Cómo entran las operaciones?")) || "ningún método elegido"}`]),
      ...on("entrada").filter((o) => o.modules.length === 1 && o.modules[0] === "recogidas").map((o) => o.name),
    ],
    asignacion: () => [
      config.shared.solo ? "Trabaja una sola persona: todo es suyo" : `Asignación por ${listText([has("ruta") && "ruta", has("zona") && "zona", has("vehiculo") && "vehículo", has("equipo") && "equipo", has("conductor") && "conductor", has("ayudante") && "ayudante", has("trabajador") && "trabajador"].filter(Boolean) as string[])}`,
      [has("fecha") && "por fechas", has("turno") && "por turnos"].some(Boolean) ? `Jornadas planificadas ${listText([has("fecha") && "por fechas", has("turno") && "por turnos"].filter(Boolean) as string[])}` : "",
      has("almacen") || has("delegacion") ? `Con ${listText([has("almacen") && "almacén de salida", has("delegacion") && "delegación"].filter(Boolean) as string[])}` : "",
      has("transportista") ? "Con jornadas de transportistas subcontratados" : "",
      ...on("asignacion").filter((o) => ["asignacion.automatica", "asignacion.libres", "asignacion.orden"].includes(o.id)).map((o) => o.name),
    ],
    control: () => [
      `Confirmación: ${lower(one("control", "¿Qué confirma el trabajador?") ?? "")}`,
      config.shared.confirmLevel === "general" ? "Sin revisar productos uno a uno" : names(on("control").filter((o) => o.kind === "varias" && !wholesale.includes(o.id))) ? `Se comprueba: ${names(on("control").filter((o) => o.kind === "varias" && !wholesale.includes(o.id)))}` : "Sin comprobaciones por producto",
      config.shared.confirmAll ? "Con confirmación conjunta" : "",
      config.shared.restOk ? "En las parciales, el resto se confirma de una vez" : "",
      config.shared.jointSign ? "Una firma puede cubrir varias facturas o albaranes, y dice cuáles" : "Se pide una firma por documento",
    ],
    pruebas: () => [...required("pruebas", "prueba."), config.shared.customFields.length ? `Campos propios: ${listText(config.shared.customFields)}` : ""],
    consulta: () => {
      const hidden = optionsIn("consulta", active).filter((o) => !isOn(o, config));
      return [`Quien reparte ve: ${names(on("consulta")) || "solo los totales y las instrucciones"}`, hidden.length ? `No ve: ${names(hidden)}` : ""];
    },
    condiciones: () => {
      const must = [...on("condiciones").filter((o) => o.kind === "nivel" && o.read(config) === "obligatorio").map((o) => lower(o.name)), ...config.customChecks.filter((c) => config.checks[c] === "obligatorio").map(lower)];
      return [`Tipo de recogida: ${lower(one("condiciones", "¿Qué recoges?") ?? "")}`, must.length ? `Antes de cargar se exige: ${listText(must)}` : "Sin condiciones obligatorias", `Si algo no se cumple: ${lower(one("condiciones", "Si no se cumple algo obligatorio, ¿qué debe pasar?") ?? "")}`];
    },
    justificantes: () => [...required("justificantes", "justificante."), on("justificantes", "copia.").length ? `Copia para la tienda: ${names(on("justificantes", "copia."))}` : "La tienda no recibe copia", config.jointPickups ? "Varias recogidas de una tienda se guardan juntas, con una firma" : "", `Recogidas imprevistas: ${lower(one("justificantes", "Si en la tienda aparece algo más, ¿qué se hace?") ?? "")}`],
    seguimiento: () => [
      config.shared.leftover === "almacen" ? "Lo no entregado vuelve al almacén" : "Lo no entregado se queda en el vehículo",
      config.shared.autoClose ? "La visita se cierra sola al registrar lo último" : "Cada visita se cierra a mano",
      config.shared.allArrived ? "El almacén puede confirmar de una vez todo lo que llega" : "",
      ...(active.includes("recogidas") ? [
      config.reprogram === "oficina" ? "Si no se puede recoger, la oficina decide cuándo volver" : "Si no se puede recoger, pasa a la próxima visita",
      config.control === "doble" ? "Recepción en almacén con doble comprobación" : "Recepción en almacén con una comprobación",
      config.verifySerial ? "La serie se comprueba al llegar" : "",
      on("seguimiento").some((o) => o.kind === "numero") ? `Avisos: ${names(on("seguimiento").filter((o) => o.kind === "numero"))}` : "",
      ] : []),
    ],
    destino: () => [`La documentación llega a: ${names(on("destino", "destino.").filter((o) => o.kind === "varias")) || "ningún sitio"}`, !config.shared.review ? "Se envía automáticamente" : config.shared.auto.on ? `Sale sin revisión lo que cumpla: ${[names(on("destino", "envio.").filter((o) => o.kind === "varias")) || "ninguna condición", config.shared.auto.max > 0 && active.includes("entregas") ? `hasta ${config.shared.auto.max.toLocaleString("es-ES")} €` : ""].filter(Boolean).join(", ")}` : "La oficina la revisa antes de enviarla", config.shared.fileBy.length ? `Carpetas ${listText(config.shared.fileBy.map((k) => `por ${{ fecha: "fecha", trabajador: "trabajador", vehiculo: "vehículo", cliente: "cliente", factura: "factura", operacion: "operación" }[k]}`))}` : ""],
    reglas: () => config.shared.rules.filter((r) => r.active).map((r) => ruleText("reglas", r)),
    reglas_recogidas: () => config.rules.filter((r) => r.active).map((r) => ruleText("reglas_recogidas", r)),
  };
  return groupsFor(active).map((group) => ({ group, lines: lines[group.id]().filter(Boolean) }));
}

/** Lo que podrá hacer cada trabajador desde su móvil. */
export function workerCan(config: PickupConfig): string[] {
  const active = activeModules(config);
  const s = config.shared;
  return [
    active.length === 2 ? "Ver sus entregas y recogidas en la misma lista" : `Ver sus ${active[0]} del día`,
    s.see.includes("originales") ? "Consultar la mercancía y los documentos de cada visita sin confirmar nada" : "Consultar la mercancía de cada visita sin confirmar nada",
    active.includes("entregas") && (s.quickOnly ? "Fotografiar y enviar documentos" : "Confirmar, rechazar o marcar como no entregado"),
    active.includes("entregas") && !s.quickOnly && s.intro.includes("movil") && "Crear entregas nuevas",
    active.includes("recogidas") && "Registrar lo que recoge o por qué no se puede",
    active.includes("recogidas") && config.unplanned === "autorizacion" && "Pedir permiso para una recogida imprevista",
    active.includes("recogidas") && config.unplanned === "permitido" && "Añadir una recogida imprevista",
    s.allowUnassigned && "Coger trabajo sin asignar",
    s.freeOrder && "Cambiar el orden de sus paradas",
    "Trabajar sin cobertura y enviar después",
  ].filter(Boolean) as string[];
}

export function templateSheet(config: PickupConfig) {
  const sheet = summary(config);
  const get = (...ids: GroupId[]) => sheet.filter((s) => ids.includes(s.group.id)).flatMap((s) => s.lines);
  return { functions: get("funciones", "entrada", "asignacion"), controls: get("control", "pruebas", "consulta", "condiciones", "justificantes", "seguimiento"), automations: get("reglas", "reglas_recogidas"), workers: workerCan(config) };
}
export const pieceText = (module: "entregas" | "recogidas", kind: "suceso" | "condicion" | "accion", id: string) => rulePieces.find((p) => p.module === module && p.kind === kind && p.id === id)?.text;
export const searchable = (config: PickupConfig) => options.filter((o) => applies(o.modules, activeModules(config)));
