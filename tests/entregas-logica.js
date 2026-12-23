// Entregas: datos, cantidades, asignación, envíos, reglas automáticas, importación e idempotencia.
const { contador, cargarLogica } = require("./apoyo");
const cargar = cargarLogica("deliveries");
const { createSeed } = cargar("seed"),
  L = cargar("logic"),
  S = cargar("service"),
  C = cargar("config");
const { ok, fin } = contador();
const today = "2027-01-15",
  clone = structuredClone,
  at = today + "T10:00:00";
const cfg = clone(C.defaultConfig),
  d = createSeed(today, cfg);
const docs = d.stops.flatMap((s) => s.docs),
  lines = docs.flatMap((x) => x.lines);
ok(d.vehicles.length === 3 && d.workers.length === 6 && d.groups.ruta.length === 3 && d.establishments.length === 15, "recuentos base");
ok(docs.length >= 30 && lines.length >= 80, "facturas/productos " + docs.length + "/" + lines.length);
console.log(
  "facturas",
  docs.length,
  "líneas",
  lines.length,
  "unidades",
  lines.reduce((n, l) => n + l.qty, 0),
  "envíos iniciales",
  d.sends.length,
);
ok(new Set(docs.map((x) => x.invoiceRef)).size === docs.length, "facturas repetidas");
ok(
  new Set(docs.map((x) => x.orderRef)).size < docs.length && new Set(docs.map((x) => x.noteRef)).size < docs.length,
  "hay pedidos y albaranes compartidos",
);
const inv = (x, m) =>
  x.stops.forEach((s) => {
    const q = L.quantities(s);
    ok(q.total === q.delivered + q.rejected + q.undelivered + q.pending && Math.min(...Object.values(q)) >= 0, m + " cantidades " + s.id);
  });
inv(d, "semilla");

// 6. Cada criterio reparte distinto
const sig = {};
for (const u of C.units.map((u) => u.id)) {
  // Cada organización trae sus propios datos de ejemplo: una parada solo pertenece a la que está en uso.
  const e = createSeed(today, { ...cfg, assignBy: u });
  sig[u] = e.groups[u]
    .map((g) =>
      e.stops
        .filter((s) => s.assigned[u] === g.id)
        .map((s) => s.id)
        .sort()
        .join(","),
    )
    .sort()
    .join("|");
  ok(
    e.groups[u].every((g) => e.stops.some((s) => s.assigned[u] === g.id && s.date === today)),
    "grupo sin entregas en " + u,
  );
  ok(!e.stops.find((s) => s.id === "s15").assigned[u], "s15 libre en " + u);
  ok(e.stops.find((s) => s.id === "s1").assigned[u] === e.groups[u][0].id, "s1 en el primer grupo de " + u);
}
ok(new Set(Object.values(sig)).size === 6, "repartos iguales: " + new Set(Object.values(sig)).size);

// 1. Niveles de confirmación
const s1 = d.stops[0];
const counts = ["pedido", "factura", "albaran"].map((l) =>
  L.docGroups(s1.docs, l)
    .map((g) => g.length)
    .join("+"),
);
ok(counts.join() === "2+1,1+1+1,1+2", "agrupación por nivel " + counts);

const make = (stop, docIds, { outcome = "completa", reject = [], by = "w1", evidence = {}, batch } = {}) => {
  batch = batch || L.uid("lote");
  const ev = { photos: [], scannedLines: [], serials: {}, custom: {}, ...evidence };
  return {
    id: L.uid("op"),
    label: "",
    status: "guardada",
    type: "resolve",
    stopId: stop.id,
    resolutions: stop.docs
      .filter((x) => docIds.includes(x.id))
      .map((doc) => {
        const ls = doc.lines.map((l, j) => {
          const r = reject.find((r) => r.doc === doc.id && r.line === j);
          const failed = !["completa", "parcial"].includes(outcome);
          const rej = outcome === "rechazada" ? l.qty : r ? r.qty || 1 : 0;
          return {
            lineId: l.id,
            delivered: failed ? 0 : l.qty - rej,
            rejected: rej,
            reason: rej ? r?.reason || "danado" : undefined,
            photo: r?.photo,
          };
        });
        return { docId: doc.id, batch, outcome: L.outcomeFromLines(doc, ls, outcome), lines: ls, by, at, evidence: ev };
      }),
  };
};

// 4. El caso F-1001: rechazar el frigorífico y fotografiar la mercancía
const fridge = s1.docs[0].lines.findIndex((l) => l.name.startsWith("Frigorífico"));
ok(s1.docs[0].invoiceRef === "F-1001" && fridge >= 0, "F-1001 con frigorífico");
const op = make(s1, [s1.docs[0].id], {
  outcome: "parcial",
  reject: [{ doc: s1.docs[0].id, line: fridge, photo: true }],
  evidence: { photos: ["mercancia"], signature: "demo" },
});
let r = L.applyOperation(d, cfg, op, true, at);
let names = L.stopFiles(r, cfg, r.stops[0]).map((f) => f.name);
console.log(names.join("  "));
ok(
  names.includes("F-1001_mercancia.jpg") &&
    names.includes("F-1001_rechazo-frigorifico-combi.jpg") &&
    !names.some((n) => n.includes("albaran")),
  "nombres F-1001 " + names,
);
for (const [kind, slug] of [
  ["albaran", "albaran-firmado"],
  ["factura", "factura"],
  ["mercancia", "mercancia"],
  ["extra", "foto-adicional"],
]) {
  const x = L.applyOperation(d, cfg, make(s1, [s1.docs[0].id], { evidence: { photos: [kind] } }), true, at);
  const n = L.stopFiles(x, cfg, x.stops[0])
    .map((f) => f.name)
    .filter((n) => n.endsWith(".jpg"));
  ok(n.join() === `F-1001_${slug}.jpg`, "foto " + kind + " → " + n);
}
const two = L.applyOperation(d, cfg, make(s1, [s1.docs[0].id], { evidence: { photos: ["mercancia", "mercancia"] } }), true, at);
ok(
  L.stopFiles(two, cfg, two.stops[0])
    .filter((f) => f.kind === "mercancia")
    .map((f) => f.name)
    .join() === "F-1001_mercancia-1.jpg,F-1001_mercancia-2.jpg",
  "fotos numeradas",
);
const allPaths = d.stops.flatMap((s) => L.stopFiles(d, cfg, s).map((f) => L.filePath(d, cfg, s, f)));
ok(new Set(allPaths).size === allPaths.length, "rutas de archivo repetidas");

// 3. Carpetas en el orden elegido
for (const order of [["fecha", "cliente"], ["cliente", "fecha"], ["trabajador", "vehiculo", "factura", "operacion"], []]) {
  const c = { ...cfg, fileBy: order };
  const path = L.filePath(r, c, r.stops[0], L.stopFiles(r, c, r.stops[0])[0]).split(" / ");
  const exp = {
    fecha: today,
    cliente: "Electro Nova · Centro",
    trabajador: "Laura Vidal",
    vehiculo: "Furgón 1",
    factura: "F-1001",
    operacion: "entrega parcial",
  };
  ok(path.slice(0, -1).join() === order.map((k) => exp[k]).join(), "carpetas " + order + " → " + path);
}

// 2. Envíos
const allD = { ...cfg, destinations: C.destinations.map((x) => x.id), review: true };
r = L.applyOperation(d, allD, op, true, at);
const fresh = r.sends.filter((s) => !d.sends.some((x) => x.id === s.id) && s.subject !== "Justificante para el cliente");
ok(new Set(fresh.map((s) => s.destination)).size === C.destinations.length, "destinos " + new Set(fresh.map((s) => s.destination)).size);
ok(
  fresh.every((s) => s.recipient && s.files.length && s.history.length),
  "destinatario, archivos e historial",
);
ok(fresh.find((s) => s.destination === "panel").status === "enviado", "panel recibe");
ok(
  fresh.filter((s) => s.destination === "drive").every((s) => s.status === "revision"),
  "revisión",
);
ok(
  fresh.filter((s) => s.destination === "whatsapp").every((s) => s.status === "sin_destinatario"),
  "whatsapp sin destinatario",
);
ok(L.docStatus(r, "s1") === "revision", "estado documentación");
let q = S.approveSends(r, "s1", fresh[0].batch, at);
ok(
  q.sends.some((s) => s.status === "en_cola"),
  "aprobar",
);
q = S.deliverSends(q, true, at);
ok(q.sends.filter((s) => s.status === "error").length === 1, "un fallo");
const failed = q.sends.find((s) => s.status === "error");
q = S.deliverSends(S.retrySend(q, failed.id, at), false, at);
const retried = q.sends.find((s) => s.id === failed.id);
ok(retried.status === "enviado" && retried.history.length >= 4, "reintento con historial");
const none = L.applyOperation(d, { ...cfg, destinations: ["panel"], review: false, rules: [] }, op, true, at);
ok(
  none.sends
    .filter((s) => !d.sends.some((x) => x.id === s.id))
    .map((s) => s.destination)
    .join() === "panel",
  "solo los destinos elegidos",
);

// 8. Cada combinación permitida de suceso × acción tiene un efecto observable
const shop = d.stops.find((s) => s.id === "s3"),
  ids = shop.docs.map((x) => x.id);
const scen = {
  completada: { evidence: { signature: "demo" } },
  confirmada: { evidence: { signature: "demo" } },
  importe: { evidence: { signature: "demo" } },
  parcial: { outcome: "parcial", reject: [{ doc: ids[0], line: 0, reason: "equivocado" }], evidence: { signature: "demo" } },
  rechazado: { outcome: "rechazada" },
  danado: { outcome: "parcial", reject: [{ doc: ids[0], line: 0, reason: "danado" }] },
  ausente: { outcome: "ausente" },
  sin_firma: {},
  foto_factura: { evidence: { photos: ["factura"], signature: "demo" } },
};
const snap = (x) =>
  JSON.stringify([
    x.runs.length,
    x.alerts.length,
    x.reports.length,
    x.returns.length,
    x.incidents.length,
    x.sends.length,
    x.sends.reduce((n, s) => n + s.history.length, 0),
    x.stops.filter((s) => s.archivedAt).length,
  ]);
let combos = 0;
for (const t of C.triggers.map((t) => t.id))
  for (const a of C.actionsFor(t)) {
    combos++;
    const c = {
      ...clone(cfg),
      destinations: ["panel"],
      review: false,
      rules: [
        {
          id: "t",
          trigger: t,
          condition: t === "importe" ? "importe_mayor" : "siempre",
          value: t === "importe" ? "1" : "",
          action: a,
          active: true,
        },
      ],
    };
    const off = { ...c, rules: [] };
    if (t === "fin_jornada") {
      const end = { id: "e", label: "", status: "guardada", type: "end_day", unit: "ruta", groupId: "rt1", by: "w1" };
      const x = L.applyOperation(d, c, end, true, at),
        y = L.applyOperation(d, off, end, true, at);
      ok(snap(x) !== snap(y) && x.runs.length === 1, "sin efecto fin_jornada→" + a);
      continue;
    }
    if (a === "impedir") {
      const free = clone(c);
      free.requirements.completa.firma = "no";
      const m = L.effectiveRequirements(free, "completa", 100, "muebles");
      ok(
        m.modes.firma === "obligatorio" &&
          m.reasons.length &&
          L.effectiveRequirements({ ...free, rules: [] }, "completa", 100, "muebles").modes.firma === "no",
        "impedir no exige firma",
      );
      const x = L.applyOperation(d, c, make(shop, ids, { evidence: { signature: "demo" } }), true, at);
      ok(x.runs.length === 1, "impedir sin registro");
      continue;
    }
    const o = make(shop, ids, scen[t]);
    const x = L.applyOperation(d, c, o, true, at),
      y = L.applyOperation(d, off, o, true, at);
    ok(x.runs.length === 1 && snap(x) !== snap(y), `sin efecto ${t}→${a} (${x.runs.length})`);
    if (a === "devolucion") ok(x.returns.length > y.returns.length, `sin devolución ${t}`);
    if (a === "incidencia") ok(x.incidents.length > y.incidents.length, `sin incidencia ${t}`);
    if (a === "drive" || a === "erp")
      ok(
        x.sends.some((s) => s.destination === a && !d.sends.some((z) => z.id === s.id)),
        `sin envío ${t}→${a}`,
      );
    if (a === "extra")
      ok(
        L.effectiveRequirements(c, t === "parcial" ? "parcial" : t === "rechazado" ? "rechazada" : "completa", 100, "muebles", {
          rejected: t === "rechazado",
          damaged: t === "danado",
        }).modes.firma === "obligatorio",
        `extra no exige ${t}`,
      );
  }
console.log("combinaciones de regla probadas:", combos);
const amount = {
  ...clone(cfg),
  rules: [{ id: "t", trigger: "importe", condition: "importe_mayor", value: "999999", action: "informe", active: true }],
};
ok(
  L.applyOperation(d, amount, make(shop, ids, { evidence: { signature: "demo" } }), true, at).runs.length === 0,
  "condición de importe no cumplida",
);

// 7. Dos móviles
const a1 = make(shop, ids, { by: "w1", evidence: { signature: "demo" } }),
  a2 = make(shop, ids, { by: "w2", evidence: { signature: "demo" } });
let x = L.applyOperation(d, cfg, a1, true, at);
ok(L.duplicateNotice(x, a2)?.includes("Laura"), "aviso de duplicado");
let y = L.applyOperation(x, cfg, a2, true, at);
ok(y.sends.length === x.sends.length && y.runs.length === x.runs.length && y.returns.length === x.returns.length, "duplicado sin efectos");
const incOp = (id, by) => ({
  id,
  label: "",
  status: "guardada",
  type: "incident",
  incident: { id, stopId: "s3", title: "Retraso", detail: "", by, at, open: true, photo: true },
});
x = L.applyOperation(d, cfg, incOp("i9", "w1"), true, at);
y = L.applyOperation(x, cfg, incOp("i10", "w2"), true, at);
ok(y.incidents.length === d.incidents.length + 1 && y.sends.length === x.sends.length, "incidencia duplicada");
ok(
  L.stopFiles(
    x,
    cfg,
    x.stops.find((s) => s.id === "s3"),
  ).some((f) => /_incidencia-retraso\.jpg$/.test(f.name)),
  "foto de incidencia",
);
const end = (id, by) => ({ id, label: "", status: "guardada", type: "end_day", unit: "ruta", groupId: "rt1", by });
x = L.applyOperation(d, cfg, end("e1", "w1"), true, at);
y = L.applyOperation(x, cfg, end("e2", "w2"), true, at);
ok(y.reports.length === x.reports.length && y.runs.length === x.runs.length, "fin de jornada duplicado");
const claim = { id: "c", label: "", status: "guardada", type: "claim", stopId: "s15", unit: "ruta", groupId: "rt1", by: "w1" };
x = L.applyOperation(d, cfg, claim, true, at);
ok(x.stops.find((s) => s.id === "s15").assigned.ruta === "rt1" && L.duplicateNotice(x, { ...claim, groupId: "rt2" }), "coger entrega");
const add = (data, by, ref, pages, client = "Tienda Sol") => ({
  id: L.uid("op"),
  label: "",
  status: "guardada",
  type: "add",
  ...S.mobileStop(data, cfg, { client, invoiceRef: ref, groupId: "rt1", by, pages, lines: [{ name: "Caja", qty: 1, price: 1 }] }, at),
});
x = L.applyOperation(d, cfg, add(d, "w1", "F-9001", 1), true, at);
y = L.applyOperation(x, cfg, add(d, "w2", "F-9001", 1), true, at);
ok(
  x.stops.length === d.stops.length + 1 && y.stops.length === x.stops.length && y.sends.length === x.sends.length,
  "envío rápido duplicado",
);
ok(
  L.stopFiles(x, cfg, x.stops.at(-1))
    .map((f) => f.name)
    .includes("F-9001_documento.jpg"),
  "nombre de documento rápido",
);
x = L.applyOperation(d, cfg, add(d, "w1", "F-9002"), true, at);
ok(!x.stops.at(-1).resolutions[x.stops.at(-1).docs[0].id], "alta manual queda pendiente");
x = L.applyOperation(d, cfg, add(d, "w1", "F-9003", 1, "Electro Nova · Centro"), true, at);
ok(x.stops.length === d.stops.length && L.hasQuickDoc(x.stops[0]), "rápida unida a la visita abierta");

// 5. Importación y reparto automático
const all = ["pdf", "excel", "csv", "masiva", "foto", "qr", "barras", "correo", "erp", "api"];
const drafts = (data, m) => S.sampleImport(data, m).rows.map((r) => ({ ...r, date: today }));
for (const m of all) {
  const s = S.sampleImport(d, m);
  ok(s.file && s.rows.length, "muestra " + m);
  const res = S.addDeliveries(d, cfg, drafts(d, m), at, "x");
  ok(res.created > 0, "importa " + m);
  ok(S.addDeliveries(res.data, cfg, drafts(res.data, m), at, "x").created === 0, "reimportar " + m);
}
ok(
  new Set(
    all.map((m) =>
      S.sampleImport(d, m)
        .rows.map((r) => r.invoiceRef)
        .join(),
    ),
  ).size === 10,
  "muestras distintas",
);
let res = S.addDeliveries(d, { ...cfg, autoAssign: true }, drafts(d, "erp"), at, "ERP");
ok(
  res.data.stops.filter((s) => !d.stops.some((z) => z.id === s.id)).every((s) => s.assigned.ruta),
  "auto asigna al crear",
);
res = S.addDeliveries(d, cfg, drafts(d, "erp"), at, "ERP");
ok(
  res.data.stops.filter((s) => !d.stops.some((z) => z.id === s.id)).every((s) => !s.assigned.ruta),
  "sin regla quedan libres",
);
ok(
  S.autoAssign(res.data, "ruta", at).data.stops.every((s) => s.assigned.ruta),
  "aplicar reglas",
);
for (const t of C.templates) {
  const s = createSeed(today, t.config);
  ok(s.sends.length > 0, "semilla " + t.id);
  inv(s, t.id);
}
fin();
