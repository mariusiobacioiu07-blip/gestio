// Entregas: registros dobles que coinciden o se contradicen, y su resolución.
const { contador, cargarLogica } = require("./apoyo");
const cargar = cargarLogica("deliveries");
const { createSeed } = cargar("seed"),
  L = cargar("logic"),
  S = cargar("service"),
  C = cargar("config"),
  D = cargar("discrepancies"),
  K = cargar("custody");
const { ok, fin } = contador();
const today = "2027-01-15",
  at = today + "T10:00:00",
  cfg = structuredClone(C.defaultConfig),
  d = createSeed(today, cfg);
const S1 = (x) => x.stops.find((s) => s.id === "s1");
const op = (by, idx, { outcome = "completa", rej = {}, reason = "danado", ev = {} } = {}) => {
  const st = S1(d),
    batch = L.uid("l");
  return {
    id: L.uid("o"),
    label: "",
    status: "guardada",
    type: "resolve",
    stopId: "s1",
    resolutions: idx.map((i) => {
      const doc = st.docs[i];
      const ls = doc.lines.map((l, j) => {
        const r = outcome === "rechazada" ? l.qty : rej[i]?.[j] || 0,
          f = !["completa", "parcial", "rechazada"].includes(outcome);
        return { lineId: l.id, delivered: f ? 0 : l.qty - r, rejected: r, reason: r ? reason : undefined };
      });
      return {
        docId: doc.id,
        batch,
        outcome: L.outcomeFromLines(doc, ls, outcome),
        lines: ls,
        by,
        at,
        evidence: { photos: [], scannedLines: [], serials: {}, custom: {}, signature: "demo", ...ev },
      };
    }),
  };
};
const go = (x, o, c = cfg) => L.applyOperation(x, c, o, true, at);
const inv = (x, m) =>
  x.stops.forEach((s) => {
    const q = L.quantities(s);
    ok(q.total === q.delivered + q.rejected + q.undelivered + q.pending + q.disputed, m + " " + s.id);
  });
const ret = (x) => x.returns.filter((r) => r.stopId === "s1").reduce((n, r) => n + r.qty, 0);
const sends = (x, st) => x.sends.filter((s) => s.stopId === "s1" && (!st || s.status === st));
const dec = (x, chosen, c = cfg, i = 0) =>
  L.resolveDiscrepancy(x, c, { stopId: "s1", id: D.openDiscrepancies(S1(x))[i].id, chosen, by: d.managers[0], reason: "Llamada" }, at);
const totals = (x) =>
  JSON.stringify(
    x.stops.map(L.quantities).reduce((a, q) => {
      for (const k in q) a[k] = (a[k] || 0) + q[k];
      return a;
    }, {}),
  );

// 1. Coinciden
const partial = { outcome: "parcial", rej: { 0: { 0: 1 } } };
let a = go(d, op("w1", [0], { ...partial, ev: { photos: ["albaran"], notes: "uno" } }));
const second = op("w2", [0], { ...partial, ev: { photos: ["mercancia"], notes: "dos", receiver: "Ana" } });
let b = go(a, second);
ok(
  totals(a) === totals(b) && ret(a) === 1 && ret(b) === 1 && a.runs.length === b.runs.length && sends(a).length === sends(b).length,
  "coincide sin duplicar",
);
const ex = S1(b).resolutions["s1-d0"].extras;
ok(ex.length === 1 && ex[0].by === "w2" && ex[0].evidence.notes === "dos", "conserva observaciones y autor");
const names = L.stopFiles(b, cfg, S1(b));
ok(
  names.some((f) => f.name === "F-1001_mercancia_diego-ruiz.jpg" && f.by === "w2") &&
    names.some((f) => f.name === "F-1001_firma-receptor_diego-ruiz.png") &&
    names.some((f) => f.name === "F-1001_albaran-firmado.jpg"),
  "archivos de ambos",
);
ok(
  sends(b, "revision")
    .filter((s) => !s.subject.startsWith("Just"))
    .every((s) => s.files.some((f) => f.includes("diego"))),
  "pruebas en envíos retenidos",
);
ok(!S1(b).discrepancies?.length, "sin discrepancia");
inv(b, "coincide");
ok(totals(go(b, second)) === totals(b) && S1(go(b, second)).resolutions["s1-d0"].extras.length === 1, "reintento no repite");
b = go(go(d, op("w1", [1])), op("w2", [1], { ev: { photos: ["factura"] } })); // regla que solo activa la segunda prueba
const rules = {
  ...cfg,
  rules: [
    { id: "t", trigger: "foto_factura", condition: "siempre", value: "", action: "informe", active: true },
    { id: "u", trigger: "completada", condition: "siempre", value: "", action: "responsable", active: true },
  ],
};
b = go(go(d, op("w1", [1]), rules), op("w2", [1], { ev: { photos: ["factura"] } }), rules);
ok(
  b.runs.filter((r) => r.ruleId === "t").length === 1 && b.runs.filter((r) => r.ruleId === "u").length === 1,
  "solo se activa la regla nueva",
);

// 2-5. Se contradicen
for (const review of [true, false])
  for (const delivered of review ? [false] : [false, true]) {
    const c = { ...cfg, review },
      tag = `review=${review} enviado=${delivered}`;
    a = go(d, op("w1", [0], partial), c);
    if (delivered) a = S.deliverSends(a, false, at);
    b = go(a, op("w2", [0], { ev: { photos: ["mercancia"] } }), c);
    const disc = S1(b).discrepancies[0];
    ok(disc.versions.length === 2 && disc.versions[0].by === "w1" && disc.versions[1].by === "w2", "dos versiones " + tag);
    ok(
      b.alerts.some((x) => x.audience === "administracion" && !x.closed),
      "alerta " + tag,
    );
    ok(L.stopStatus(S1(b), today, "ruta") === "discrepancia", "estado");
    const q = L.quantities(S1(b));
    ok(q.disputed > 0 && q.delivered === 0 && q.rejected === 0, "fuera de estadísticas " + tag);
    inv(b, tag);
    ok(!sends(b).some((s) => s.destination !== "panel" && ["revision", "en_cola", "error"].includes(s.status)), "nada sale " + tag);
    if (!delivered) ok(sends(b, "bloqueado").length > 0 && L.docStatus(b, "s1") === "bloqueada", "bloqueados " + tag);
    const held = S.deliverSends(S.approveSends(b, "s1", S1(b).resolutions["s1-d0"].batch, at), false, at);
    ok(sends(held, "bloqueado").length === sends(b, "bloqueado").length, "no se puede forzar " + tag);
    const r0 = b.returns.find((r) => r.stopId === "s1");
    ok(K.receiveGoods(b, { ids: [r0.id], by: "Almacén" }, at) === b, "recepción retenida");
    ok(
      L.stopFiles(b, c, S1(b)).some((f) => f.name.includes("version-en-discrepancia_diego-ruiz")),
      "archivos de la segunda",
    );
    ok(L.resolveDiscrepancy(b, c, { stopId: "s1", id: disc.id, chosen: 1, by: "x", reason: " " }, at) === b, "exige motivo");
    let w = dec(b, 0, c);
    ok(
      totals(w) === totals(a) &&
        ret(w) === 1 &&
        sends(w, "bloqueado").length === 0 &&
        w.runs.length === a.runs.length &&
        sends(w).length === sends(a).length,
      "gana la primera " + tag,
    );
    inv(w, "A");
    let v = dec(b, 1, c);
    const clean = go(d, op("w2", [0]), c);
    ok(totals(v) === totals(clean) && ret(v) === 0, "gana la segunda " + tag + totals(v));
    inv(v, "B");
    ok(!sends(v, "bloqueado").length && (delivered || sends(v, "anulado").length > 0), "anulados " + tag);
    ok(sends(v).some((s) => s.subject.startsWith("Rectificación")) === delivered, "rectificación " + tag);
    ok(v.incidents.filter((i) => i.stopId === "s1" && i.open).length === 0, "incidencia automática cerrada " + tag);
    const done = S1(v).discrepancies[0];
    ok(
      done.resolvedBy === d.managers[0] &&
        done.reason === "Llamada" &&
        done.versions.length === 2 &&
        done.history.length >= 4 &&
        S1(v).history.some((h) => h.text.includes("valida la versión")),
      "historial",
    );
    ok(
      L.stopFiles(v, c, S1(v)).some((f) => f.name.includes("version-descartada_laura-vidal")),
      "archivos descartados conservados",
    );
    ok(L.resolveDiscrepancy(v, c, { stopId: "s1", id: disc.id, chosen: 0, by: "x", reason: "y" }, at) === v, "no se resuelve dos veces");
    ok(
      go(v, op("w2", [0]), c).sends.length === v.sends.length && !D.openDiscrepancies(S1(go(v, op("w2", [0]), c))).length,
      "otro igual a la validada",
    );
    ok(!D.openDiscrepancies(S1(go(v, op("w3", [0], partial), c))).length, "igual a la descartada no reabre");
    ok(D.openDiscrepancies(S1(go(v, op("w3", [0], { outcome: "ausente" }), c))).length === 1, "versión nueva reabre");
  }
// Más rechazos en la segunda, y mercancía ya recibida
a = go(d, op("w1", [0], partial));
a = K.receiveGoods(a, { ids: [a.returns.find((r) => r.stopId === "s1").id], by: "Almacén" }, at);
const q0 = S1(d).docs[0].lines;
const j = q0.findIndex((l) => l.qty > 1);
b = go(d, op("w1", [0], { outcome: "parcial", rej: { 0: { [j]: 1 } } }));
b = K.receiveGoods(b, { ids: [b.returns.find((r) => r.stopId === "s1").id], by: "Almacén" }, at);
let v = dec(go(b, op("w2", [0], { outcome: "parcial", rej: { 0: { [j]: 2 } } })), 1);
ok(ret(v) === 2 && v.returns.filter((r) => r.stopId === "s1" && r.status === "recibido").length === 1, "solo la diferencia " + ret(v));
v = dec(go(a, op("w2", [0])), 1);
ok(ret(v) === 1 && v.alerts.some((x) => x.audience === "almacen" && x.text.startsWith("Revisar")), "recibido de más: se avisa");
// Varias facturas en el mismo registro
a = go(d, op("w1", [0, 1, 2], { outcome: "parcial", rej: { 0: { 0: 1 }, 1: { 0: 1 } } }));
b = go(a, op("w2", [0, 1, 2], { outcome: "completa" }));
ok(D.openDiscrepancies(S1(b)).length === 2 && S1(b).resolutions["s1-d2"].extras.length === 1, "solo las que difieren");
let one = dec(b, 1);
ok(sends(one, "bloqueado").length > 0 && D.openDiscrepancies(S1(one)).length === 1, "bloqueado hasta la última");
inv(one, "media");
let two = dec(one, 0);
ok(!sends(two, "bloqueado").length && ret(two) === 1, "mezcla de decisiones " + ret(two));
inv(two, "mezcla");
ok(sends(two, "revision").filter((s) => s.destination === "drive").length === 2, "un envío por versión validada");
ok(two.runs.filter((r) => !r.closed && r.text.startsWith("Producto rechazado → Crear")).length <= 1, "regla de devolución una vez");
two = dec(dec(b, 1), 1);
ok(ret(two) === 0 && totals(two) === totals(go(d, op("w2", [0, 1, 2]))), "ambas de la segunda");
// Tres versiones
b = go(go(go(d, op("w1", [0])), op("w2", [0], partial)), op("w3", [0], { outcome: "ausente" }));
ok(S1(b).discrepancies.length === 1 && S1(b).discrepancies[0].versions.length === 3, "tres versiones");
v = dec(b, 2);
ok(L.quantities(S1(v)).undelivered > 0, "gana la tercera");
inv(v, "tres");
b = go(go(go(d, op("w1", [0])), op("w2", [0], partial)), op("w3", [0], partial));
ok(S1(b).discrepancies[0].versions[1].extras?.length === 1, "apoya la segunda");
// Fin de jornada antes de que llegue el segundo móvil
const end = { id: "e", label: "", status: "guardada", type: "end_day", unit: "ruta", groupId: "rt1", by: "w1" },
  dr = {
    ...cfg,
    rules: [
      { id: "t", trigger: "fin_jornada", condition: "siempre", value: "", action: "drive", active: true },
      { id: "i", trigger: "fin_jornada", condition: "siempre", value: "", action: "informe", active: true },
      { id: "z", trigger: "fin_jornada", condition: "siempre", value: "", action: "archivar", active: true },
    ],
  };
b = go(go(go(d, op("w1", [0]), dr), op("w2", [0], partial), dr), end, dr);
const day = (x) => x.sends.filter((s) => s.batch === "dia-rt1");
ok(day(b)[0].status === "bloqueado" && !S1(b).archivedAt, "jornada bloqueada");
ok(day(dec(b, 1, dr))[0].status === "en_cola", "jornada liberada");
b = S.deliverSends(go(go(d, op("w1", [0]), dr), end, dr), false, at);
ok(S1(b).archivedAt, "archivada");
b = go(b, op("w2", [0], partial), dr);
ok(!S1(b).archivedAt, "archivo en espera");
ok(S1(dec(b, 0, dr)).archivedAt, "archivo recuperado");
v = dec(b, 1, dr);
ok(
  day(v).length === 2 &&
    day(v)[0].subject.startsWith("Rectificación") &&
    v.reports.some((r) => r.lines.at(-1).startsWith("Discrepancia resuelta")),
  "jornada rectificada",
);
// Envío rápido de la misma factura
const quick = (by, ref, x = d) => ({
  id: L.uid("o"),
  label: "",
  status: "guardada",
  type: "add",
  ...S.mobileStop(x, cfg, { client: "Tienda Sol", invoiceRef: ref, groupId: "rt1", by, pages: 1 }, at),
});
b = go(go(d, quick("w1", "F-9001")), quick("w2", "F-9001"));
ok(
  b.stops.length === d.stops.length + 1 && b.stops.at(-1).resolutions[b.stops.at(-1).docs[0].id].extras.length === 1,
  "rápido doble conserva pruebas",
);
b = go(go(d, op("w1", [0], partial)), quick("w2", "F-1001"));
ok(D.openDiscrepancies(S1(b)).length === 1 && b.stops.length === d.stops.length, "rápido contradictorio");
// Incidencias
const inc = (id, by, detail) => ({
  id,
  label: "",
  status: "guardada",
  type: "incident",
  incident: { id, stopId: "s1", title: "Retraso", detail, by, at, open: true, photo: true },
});
b = go(go(d, inc("x1", "w1", "a")), inc("x2", "w2", "b"));
const i = b.incidents.find((i) => i.id === "x1");
ok(
  b.incidents.length === d.incidents.length + 1 &&
    i.extras[0].detail === "b" &&
    L.stopFiles(b, cfg, S1(b)).filter((f) => f.kind === "incidencia").length === 2,
  "incidencia con dos autores",
);

// Cada criterio de contradicción por separado, y lo que no lo es
const linea = S1(d).docs[0].lines[0].id;
const otro = (reason, by) => {
  const o = op(by, [0], { outcome: "otro" });
  o.resolutions[0].reason = reason;
  return o;
};
const CRITERIOS = [
  ["resultado distinto con las mismas cantidades", op("w1", [0], { outcome: "ausente" }), op("w2", [0], { outcome: "cerrado" }), true],
  ["unidades rechazadas", op("w1", [0], { outcome: "parcial", rej: { 0: { 0: 1 } } }), op("w2", [0]), true],
  [
    "producto rechazado",
    op("w1", [0], { outcome: "parcial", rej: { 0: { 0: 1 } } }),
    op("w2", [0], { outcome: "parcial", rej: { 0: { 1: 1 } } }),
    true,
  ],
  ["motivo de rechazo", op("w1", [0], { outcome: "rechazada" }), op("w2", [0], { outcome: "rechazada", reason: "equivocado" }), true],
  ["otro motivo", otro("Obras", "w1"), otro("Huelga", "w2"), true],
  ["número de serie", op("w1", [0], { ev: { serials: { [linea]: "A1" } } }), op("w2", [0], { ev: { serials: { [linea]: "B2" } } }), true],
  ["mismo motivo con otra escritura", otro("Obras", "w1"), otro(" obras ", "w2"), false],
  ["número de serie que solo anota uno", op("w1", [0], { ev: { serials: { [linea]: "A1" } } }), op("w2", [0]), false],
  [
    "receptor y observaciones",
    op("w1", [0], { ev: { receiver: "Ana", notes: "a" } }),
    op("w2", [0], { ev: { receiver: "Ana López", notes: "b" } }),
    false,
  ],
  [
    "fotos y firma",
    op("w1", [0], { ev: { photos: ["albaran"] } }),
    op("w2", [0], { ev: { photos: ["mercancia"], signature: "otra" } }),
    false,
  ],
];
for (const [nombre, uno, dos, contradice] of CRITERIOS) {
  const abiertas = D.openDiscrepancies(S1(go(go(d, uno), dos))).length;
  ok(abiertas === (contradice ? 1 : 0), `${nombre}: ${contradice ? "debe" : "no debe"} abrir discrepancia`);
}
fin();
