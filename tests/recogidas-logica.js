// Recogidas: órdenes, visitas, intentos, unidades, permisos, anulaciones, almacén y registros dobles. Escenarios A–F.
const { contador, cargarLogica } = require("./apoyo");
const cargar = cargarLogica("pickups");
const { createPickupSeed } = cargar("seed"),
  L = cargar("logic"),
  S = cargar("service"),
  P = cargar("planning"),
  W = cargar("warehouse"),
  C = cargar("config"),
  F = cargar("files"),
  A = cargar("attempts");
const D = cargar("deliveries/logic"),
  DS = cargar("deliveries/seed");
const { ok, fin } = contador();
const today = "2027-01-15",
  clone = structuredClone,
  at = `${today}T10:00:00`;
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const base = () => clone(C.defaultConfig);
const con = (cambio) => ({ ...base(), ...cambio });
const orden = (d, code) => d.orders.find((o) => o.code === code);
const q = (d, code) => L.quantities(orden(d, code));

/** Reglas que deben cumplirse siempre, pase lo que pase. */
function invariantes(d, m) {
  ok(
    new Set(d.orders.map((o) => o.id)).size === d.orders.length && new Set(d.orders.map((o) => o.code)).size === d.orders.length,
    `${m}: órdenes repetidas`,
  );
  const ids = d.orders.flatMap((o) => o.units.map((u) => u.id));
  ok(new Set(ids).size === ids.length, `${m}: unidades repetidas`);
  for (const o of d.orders) {
    const n = L.quantities(o);
    ok(
      n.total === o.lines.reduce((s, l) => s + l.qty, 0) &&
        n.total === n.shop + n.transit + n.received + n.verified + n.disputed + n.returning + n.cancelled + n.lost,
      `${m}: no cuadra ${o.code}`,
    );
    ok(!o.task || (d.visits.find((v) => v.id === o.task.visitId)?.shopId === o.shopId && !o.closedAt), `${m}: tarea incoherente ${o.code}`);
    const intentos = o.attempts.map((a) => a.id);
    ok(new Set(intentos).size === intentos.length, `${m}: intentos repetidos ${o.code}`);
    ok(
      o.units.every((u) => u.state !== "transito" || u.attemptId),
      `${m}: unidad en tránsito sin intento ${o.code}`,
    );
  }
}
let n = 0;
/** Registro del móvil para una orden. `qty` 0 significa que no se retira nada. */
function intento(d, code, { by = "w1", qty, reason, serials, evidence = {}, checks = {}, detail, damaged, when, taskId, visitId } = {}) {
  const o = orden(d, code),
    l = o.lines[0],
    cantidad = qty ?? L.quantities(o).shop;
  n += 1;
  return {
    id: `at${n}`,
    orderId: o.id,
    taskId: taskId ?? o.task?.id,
    visitId: visitId ?? o.task?.visitId,
    at: when ?? `${d.today}T10:00:00`,
    by,
    reason,
    detail,
    checks,
    unitIds: [],
    outcome: reason ? "no_recogida" : cantidad < L.quantities(o).shop ? "parcial" : "completa",
    lines: reason
      ? []
      : [
          {
            lineId: l.id,
            qty: cantidad,
            serials:
              serials ??
              o.units
                .filter((u) => u.lineId === l.id && u.state === "tienda" && u.serial)
                .slice(0, cantidad)
                .map((u) => u.serial),
            damaged,
          },
        ],
    evidence: {
      photos: reason ? [] : ["mercancia"],
      ...(reason ? { shopSignature: "demo", receiver: "Ana (ficticia)" } : { driverSignature: "demo" }),
      ...evidence,
    },
  };
}
const op = (type, resto) => ({ id: `op${(n += 1)}`, label: "", status: "guardada", type, ...resto });
const recibir = (d, cfg, o, cuando = `${d.today}T10:05:00`) => S.applyPickup(d, cfg, o, true, cuando);
const enviar = (d, cfg, ...lista) => recibir(d, cfg, op("attempt", { attempts: lista }));

/* ---------- Datos de partida ---------- */
{
  const cfg = base(),
    d = createPickupSeed(today, cfg);
  invariantes(d, "semilla");
  ok(d.orders.length === 11, `órdenes de ejemplo ${d.orders.length}`);
  igual(
    JSON.stringify(createPickupSeed(today, cfg).orders.map((o) => o.code)),
    JSON.stringify(d.orders.map((o) => o.code)),
    "la semilla es reproducible",
  );
  ok(d.visits.filter((v) => v.stopId).length === d.deliveries.stops.length, "cada entrega tiene su visita");
  ok(P.visitOrders(d, "v-s1").length === 3, "tres órdenes en una visita con entrega");
  const e = L.stats(d);
  ok(e.orders === 11 && e.attempts === 29 && e.failed === 27, `órdenes e intentos se cuentan aparte ${JSON.stringify(e)}`);
  ok(e.visited < e.attempts + 1 && e.collected.join() === "8 unidades", `recogido ${e.collected}`);
  ok(
    e.pending.some((x) => x.includes("palé")) && e.pending.some((x) => x.includes("saco")) && e.pending.length === 3,
    `no suma unidades distintas: ${e.pending}`,
  );
  ok(
    !JSON.stringify(d).match(/\b[67]\d{8}\b/) && !JSON.stringify(d).match(/@(?!ejemplo|proveedor\.test)/),
    "sin teléfonos ni correos reales",
  );
  ok(
    L.warnings(d, cfg, orden(d, "R-2010")).some((w) => w.kind === "transito"),
    "avisa de demora en tránsito",
  );
  ok(!L.warnings(d, cfg, orden(d, "R-2009")).length, "sin demora no avisa");
  ok(!L.warnings(d, con({ transitDays: 0 }), orden(d, "R-2010")).length, "aviso de tránsito desactivable");
}

/* ---------- A. Una sucursal, una entrega y tres órdenes ---------- */
{
  const cfg = base();
  let d = createPickupSeed(today, cfg);
  const entrega = JSON.stringify(d.deliveries.stops.find((s) => s.id === "s1"));
  const lav = intento(d, "R-2001");
  igual(
    L.evaluate(cfg, orden(d, "R-2001"), lav.lines, lav.checks, lav.evidence),
    { breaches: [], missing: [] },
    "A lavadora sin impedimentos",
  );
  const fri = intento(d, "R-2002", { checks: { embalaje: "no" } });
  const e = L.evaluate(cfg, orden(d, "R-2002"), fri.lines, fri.checks, fri.evidence);
  ok(e.breaches.length === 1 && e.breaches[0].id === "embalaje", "A el embalaje obligatorio bloquea");
  ok(L.evaluate(cfg, orden(d, "R-2002"), fri.lines, {}, fri.evidence).missing.length === 1, "A hay que comprobar el embalaje");
  const tv = intento(d, "R-2003", { damaged: true });
  igual(
    L.evaluate(cfg, orden(d, "R-2003"), tv.lines, tv.checks, tv.evidence),
    { breaches: [], missing: [] },
    "A dañado sin condiciones se recoge",
  );
  ok(L.conditionsFor(cfg, orden(d, "R-2002")).find((c) => c.id === "embalaje").source === "orden", "A dice de dónde sale la condición");
  d = enviar(d, cfg, lav, intento(d, "R-2002", { reason: "embalaje", checks: { embalaje: "no" }, evidence: { photos: ["sello"] } }), tv);
  invariantes(d, "A");
  ok(
    q(d, "R-2001").transit === 1 && q(d, "R-2002").shop === 1 && q(d, "R-2002").transit === 0 && q(d, "R-2003").transit === 1,
    "A cantidades por orden",
  );
  igual(
    ["R-2001", "R-2002", "R-2003"].map((c) => L.orderStatus(d, orden(d, c))),
    ["transito", "pendiente", "transito"],
    "A estados independientes",
  );
  const r1 = F.receipt(d, orden(d, "R-2001"), orden(d, "R-2001").attempts[0]),
    r2 = F.receipt(d, orden(d, "R-2002"), orden(d, "R-2002").attempts[0]),
    r3 = F.receipt(d, orden(d, "R-2003"), orden(d, "R-2003").attempts[0]);
  ok(
    r1.title.startsWith("Justificante") && r1.lines[0].qty === 1 && r1.lines[0].serials[0] === "LV-70013" && r1.driverSignature,
    "A justificante de la lavadora",
  );
  ok(
    r2.title.startsWith("Constancia") && r2.lines.length === 0 && r2.reason.includes("embalaje") && r2.shopSignature && r2.stamped,
    "A constancia sin mercancía",
  );
  ok(r3.lines[0].damaged === true, "A el daño queda documentado");
  ok(JSON.stringify(d.deliveries.stops.find((s) => s.id === "s1")) === entrega, "A la entrega no cambia al recoger");
  ok(
    d.alerts.some((a) => a.audience === "responsable"),
    "A la regla de daños avisa",
  );
  ok(
    d.sends.filter((s) => s.stopId === "o2001").length > 0 && !d.receipts.length,
    "A expediente interno sin copia digital si no está configurada",
  );
  const nota = { ...orden(d, "R-2001").attempts[0], evidence: { photos: [], internalNotes: "SOLO EMPRESA", shopNotes: "ok" } };
  ok(!JSON.stringify(F.receipt(d, orden(d, "R-2001"), nota)).includes("SOLO EMPRESA"), "A la copia del cliente no lleva notas internas");
  // Entrega y recogida de la misma visita, con resultados independientes.
  const stop = d.deliveries.stops.find((s) => s.id === "s1");
  const resolutions = stop.docs.map((doc) => ({
    docId: doc.id,
    batch: `b-${doc.id}`,
    outcome: "rechazada",
    by: "w1",
    at,
    lines: doc.lines.map((l) => ({ lineId: l.id, delivered: 0, rejected: l.qty, reason: "danado" })),
    evidence: DS.emptyEvidence(),
  }));
  d = recibir(d, cfg, op("entrega", { op: { id: "x", label: "", status: "guardada", type: "resolve", stopId: "s1", resolutions } }));
  ok(
    Object.keys(d.deliveries.stops.find((s) => s.id === "s1").resolutions).length === 3 && q(d, "R-2001").transit === 1,
    "A la entrega rechazada no altera las recogidas",
  );
  // Lo rechazado ya vuelve: no se crea otra recogida.
  const doc = stop.docs[0],
    borrador = {
      shopId: "e1",
      externalRef: "DEV-900",
      exchangeRef: doc.invoiceRef,
      reason: "x",
      contact: "",
      destination: { type: "almacen", name: "A" },
      lines: [{ product: doc.lines[0].name, model: "", qty: 1, measure: "ud", serials: [], serial: false }],
    };
  ok(S.draftProblem(d, borrador)?.kind === "vuelve", "A lo rechazado no se recoge otra vez");
  ok(S.addOrders(d, cfg, [borrador], at, "manual").created.length === 0, "A no se crea la orden repetida");
  ok(!S.draftProblem(d, { ...borrador, exchangeRef: undefined }), "A otra devolución del mismo producto sí es posible");
}

/* ---------- B. Producto ausente y siguiente visita con otro equipo ---------- */
{
  const cfg = base();
  let d = createPickupSeed(today, cfg);
  const id = orden(d, "R-2004").id,
    primera = orden(d, "R-2004").task;
  d = enviar(
    d,
    cfg,
    intento(d, "R-2004", {
      reason: "ausente",
      detail: "Lo tiene otra tienda",
      evidence: { photos: ["sello"], shopNotes: "Llega el lunes" },
    }),
  );
  let o = orden(d, "R-2004");
  ok(!o.task && o.wait.mode === "oficina" && L.nextAction(d, cfg, o) === "La oficina debe elegir", "B decide la oficina por defecto");
  ok(o.attempts[0].evidence.shopSignature && o.attempts[0].evidence.photos.includes("sello"), "B conserva firma y sello");
  ok(
    L.tray(d).some((x) => x.id === id),
    "B aparece en pendientes",
  );
  d = P.plan(d, id, { mode: "proxima" }, at);
  o = orden(d, "R-2004");
  ok(
    o.task &&
      o.task.id !== primera.id &&
      o.task.visitId !== primera.visitId &&
      L.visitById(d, o.task.visitId).date === DS.addDays(today, 1),
    "B va a la visita siguiente, no a la que falló",
  );
  const misma = P.plan(d, id, { mode: "proxima" }, at);
  ok(misma === d, "B elegir dos veces no duplica la tarea");
  const antes = L.visitGroup(d, cfg, L.visitById(d, o.task.visitId)).id;
  d = P.simulateNextVisit(d, cfg, { shopId: "e3", groupId: "rt3", date: DS.addDays(today, 1) }, at);
  o = orden(d, "R-2004");
  const visita = L.visitById(d, o.task.visitId),
    grupo = L.visitGroup(d, cfg, visita);
  ok(d.today === DS.addDays(today, 1) && grupo.id === "rt3" && antes !== "rt3" && grupo.vehicleId === "v3", "B cambian conductor y camión");
  ok(
    visita.shopId === "e3" && d.visits.filter((v) => v.shopId === "e3" && v.date === d.today && v.status === "prevista").length === 1,
    "B misma sucursal, una sola visita",
  );
  ok(
    P.visitOrders(d, visita.id).filter((x) => x.id === id).length === 1 && o.id === id && o.code === "R-2004" && o.attempts.length === 1,
    "B reaparece una vez con su historial",
  );
  d = enviar(d, cfg, intento(d, "R-2004", { by: "w5" }));
  o = orden(d, "R-2004");
  ok(!o.task && L.quantities(o).transit === 1 && o.attempts.length === 2 && !L.canPlan(o), "B recogida: deja de programarse");
  ok(P.plan(d, id, { mode: "proxima" }, at) === d, "B no se puede volver a programar");
  d = P.simulateNextVisit(d, cfg, { shopId: "e3", groupId: "rt1", date: DS.addDays(d.today, 1) }, at);
  ok(!orden(d, "R-2004").task, "B la visita siguiente ya no la incluye");
  ok(d.orders.filter((x) => x.externalRef === o.externalRef).length === 1, "B una sola orden");
  invariantes(d, "B");
}

/* ---------- C. Seis meses sin embalaje y anulación ---------- */
{
  const cfg = base();
  let d = createPickupSeed(today, cfg);
  let o = orden(d, "R-2006");
  ok(o.attempts.length === 26 && L.daysBetween(o.attempts[0].at, today) >= 180, "C seis meses de intentos");
  ok(
    d.orders.filter((x) => x.externalRef === o.externalRef).length === 1 &&
      !o.closedAt &&
      L.quantities(o).shop === 1 &&
      L.quantities(o).transit === 0,
    "C una orden abierta y nada retirado",
  );
  const avisos = L.warnings(d, cfg, o);
  ok(
    avisos.some((w) => w.kind === "motivo" && w.text.includes("Confirma con la tienda")) &&
      avisos.some((w) => w.kind === "intentos") &&
      avisos.some((w) => w.kind === "antiguedad"),
    "C avisos por motivo, intentos y antigüedad",
  );
  ok(L.canPlan(o) && o.task, "C los avisos no pausan ni cancelan");
  ok(!L.warnings(d, con({ warnDays: 0, warnAttempts: 0, warnSame: 0 }), o).length, "C avisos desactivables");
  // Un intento más cada día durante otros seis meses.
  for (let i = 0; i < 180; i++) {
    d = enviar(d, cfg, intento(d, "R-2006", { by: "w5", reason: "embalaje", checks: { embalaje: "no" } }));
    d = P.plan(d, "o2006", { mode: "proxima" }, `${d.today}T18:00:00`);
    d = P.createVisit(d, cfg, { shopId: "e11", date: DS.addDays(d.today, 1), groupId: "rt3" }, `${d.today}T18:00:00`);
    d = P.skipDays(d, cfg, 1, `${d.today}T07:00:00`);
  }
  o = orden(d, "R-2006");
  ok(
    o.attempts.length === 206 &&
      d.orders.filter((x) => x.externalRef === o.externalRef).length === 1 &&
      L.quantities(o).shop === 1 &&
      !o.closedAt,
    `C otros 180 intentos diarios: ${o.attempts.length}`,
  );
  invariantes(d, "C");
  ok(
    S.requestCancellation(d, { orderId: o.id, requester: "", reason: "x", detail: "", by: "Elena", proof: [] }, at) === d,
    "C hace falta saber quién la pide",
  );
  const pedida = S.requestCancellation(
    d,
    {
      orderId: o.id,
      requester: "Encargado de tienda",
      reason: "Ya no la necesita",
      detail: "Por teléfono",
      by: "Elena Marín",
      proof: ["Correo del cliente"],
    },
    at,
  );
  let p = orden(pedida, "R-2006");
  ok(
    !p.task &&
      !L.canPlan(p) &&
      L.orderStatus(pedida, p) === "anulacion" &&
      p.cancellations[0].proof.length === 1 &&
      p.cancellations[0].by === "Elena Marín",
    "C la petición pausa y guarda quién, cuándo y prueba",
  );
  ok(P.plan(pedida, p.id, { mode: "proxima" }, at) === pedida, "C en pausa no se programa");
  ok(
    S.cancelProblem(p) &&
      S.requestCancellation(pedida, { orderId: p.id, requester: "a", reason: "b", detail: "", by: "c", proof: [] }, at) === pedida,
    "C una petición cada vez",
  );
  ok(
    S.decideCancellation(pedida, cfg, { orderId: p.id, accept: true, by: "Tomás", decision: " " }, at) === pedida,
    "C la decisión lleva motivo",
  );
  let v = S.decideCancellation(pedida, cfg, { orderId: p.id, accept: true, by: "Tomás Gil", decision: "Confirmado con la tienda" }, at);
  p = orden(v, "R-2006");
  ok(
    L.orderStatus(v, p) === "anulada" && L.quantities(p).cancelled === 1 && p.attempts.length === 206 && p.history.length > 206,
    "C validada: cierra y conserva el historial",
  );
  v = P.simulateNextVisit(v, cfg, { shopId: "e11", groupId: "rt3", date: DS.addDays(v.today, 3) }, at);
  ok(!orden(v, "R-2006").task && !L.tray(v).some((x) => x.code === "R-2006"), "C no genera más tareas");
  const r = S.decideCancellation(
    pedida,
    cfg,
    { orderId: p.id, accept: false, by: "Tomás Gil", decision: "La tienda se equivocó de orden" },
    at,
  );
  p = orden(r, "R-2006");
  ok(
    L.quantities(p).shop === 1 &&
      L.canPlan(p) &&
      !p.closedAt &&
      L.tray(r).some((x) => x.code === "R-2006") &&
      p.cancellations[0].status === "rechazada",
    "C rechazada: vuelve a pendientes",
  );
  ok(L.orderStatus(r, p) === "pendiente", "C rechazada decide la oficina");
  const auto = S.decideCancellation(
    pedida,
    con({ reprogram: "automatica" }),
    { orderId: p.id, accept: false, by: "Tomás Gil", decision: "No procede" },
    at,
  );
  ok(orden(auto, "R-2006").wait.mode === "proxima", "C rechazada con modo automático espera la próxima visita");
  // Lo que ya viaja no se anula como pendiente.
  ok(S.cancelProblem(orden(d, "R-2009"))?.includes("ya ha salido"), "C no se anula lo que va en el camión");
  // Anulación pedida en la propia tienda.
  let t = createPickupSeed(today, cfg);
  t = enviar(t, cfg, intento(t, "R-2004", { reason: "anulacion", detail: "Se lo quedan", evidence: { photos: ["sello"] } }));
  p = orden(t, "R-2004");
  ok(
    p.cancellations.length === 1 &&
      p.cancellations[0].proof.join() === "Firma del comercio,Foto del papel sellado" &&
      p.attempts.length === 1,
    "C petición desde el móvil con justificantes",
  );
}

/* ---------- D. Recogida imprevista ---------- */
{
  const cfg = base();
  const pide = (d, id, extra = {}) =>
    op("request", {
      request: {
        id,
        kind: "imprevista",
        shopId: "e4",
        visitId: "v-s4",
        product: "Horno multifunción",
        model: "HOR-60",
        qty: 1,
        measure: "ud",
        serial: false,
        reason: "La tienda lo ofrece",
        photo: true,
        by: "w1",
        at,
        status: "pendiente",
        messages: [],
        ...extra,
      },
    });
  const s = createPickupSeed(today, cfg);
  let d = recibir(s, cfg, pide(s, "rq1"));
  ok(d.requests[0].status === "pendiente" && d.orders.length === s.orders.length, "D pedir no crea la orden");
  const siguiente = P.skipDays(d, cfg, 30, at);
  ok(
    siguiente.requests.find((r) => r.id === "rq1").status === "pendiente" && !siguiente.orders.some((o) => o.id === "o-rq1"),
    "D el silencio no autoriza",
  );
  const info = S.decideRequest(d, { id: "rq1", decision: "informacion", by: "Elena", text: "¿Qué modelo?" }, at);
  ok(
    info.requests[0].status === "informacion" &&
      S.decideRequest(d, { id: "rq1", decision: "informacion", by: "Elena", text: "" }, at) === d,
    "D pedir información",
  );
  const resp = recibir(info, cfg, op("answer", { requestId: "rq1", text: "HOR-60", by: "w1" }));
  ok(resp.requests[0].status === "pendiente" && resp.requests[0].messages.length === 2, "D respuesta del trabajador");
  let a = S.decideRequest(resp, { id: "rq1", decision: "aprobar", by: "Elena", text: "" }, at);
  const o = a.orders.find((x) => x.id === "o-rq1");
  ok(o && o.task.visitId === "v-s4" && L.quantities(o).shop === 1 && !o.attempts.length, "D aprobada: una orden, sin acreditar recogida");
  ok(S.decideRequest(a, { id: "rq1", decision: "aprobar", by: "Tomás", text: "" }, at) === a, "D aprobar dos veces no duplica");
  ok(recibir(a, cfg, pide(a, "rq1")).orders.length === a.orders.length, "D reenviar la petición no duplica");
  a = enviar(a, cfg, intento(a, o.code));
  ok(L.quantities(a.orders.find((x) => x.id === "o-rq1")).transit === 1, "D después se recoge como cualquier otra");
  const no = S.decideRequest(d, { id: "rq1", decision: "rechazar", by: "Elena", text: "No es nuestro" }, at);
  ok(
    no.requests[0].status === "rechazada" &&
      !no.orders.some((x) => x.id === "o-rq1") &&
      S.decideRequest(no, { id: "rq1", decision: "aprobar", by: "x", text: "" }, at) === no,
    "D denegada es definitiva",
  );
  // Aprobada cuando ya se ha ido.
  d = recibir(d, cfg, op("leave", { visitId: "v-s4", by: "w1" }));
  const tarde = S.decideRequest(d, { id: "rq1", decision: "aprobar", by: "Elena", text: "" }, at);
  let x = tarde.orders.find((y) => y.id === "o-rq1");
  ok(x && !x.task && x.wait.mode === "proxima" && !x.attempts.length, "D aprobada tarde: espera otra visita");
  const luego = P.simulateNextVisit(tarde, cfg, { shopId: "e4", groupId: "rt2", date: DS.addDays(today, 5) }, at);
  x = luego.orders.find((y) => y.id === "o-rq1");
  ok(
    x.task && L.visitById(luego, x.task.visitId).date === DS.addDays(today, 5) && luego.orders.filter((y) => y.id === "o-rq1").length === 1,
    "D se programa sola en la siguiente visita",
  );
  // Permitidas y prohibidas.
  const libre = con({ unplanned: "permitido" }),
    l0 = createPickupSeed(today, libre);
  ok(
    !l0.requests.length && recibir(l0, libre, pide(l0, "rq2")).orders.some((y) => y.id === "o-rq2" && y.task),
    "D permitidas: la orden nace al pedirla",
  );
  ok(recibir(l0, cfg, pide(l0, "rq2")).orders.length === l0.orders.length, "D con autorización no nace sola");
  invariantes(luego, "D");
  // Autorización para saltarse una condición.
  let c = recibir(
    s,
    con({ onBreach: "autorizar" }),
    op("request", {
      request: {
        id: "rq3",
        kind: "condicion",
        orderId: "o2002",
        checkId: "embalaje",
        shopId: "e1",
        visitId: "v-s1",
        product: "Frigorífico combi",
        model: "",
        qty: 1,
        measure: "ud",
        serial: true,
        reason: "sin embalaje original",
        photo: true,
        by: "w1",
        at,
        status: "pendiente",
        messages: [],
      },
    }),
  );
  c = S.decideRequest(c, { id: "rq3", decision: "aprobar", by: "Elena", text: "" }, at);
  const f = intento(c, "R-2002", { checks: { embalaje: "no" } });
  ok(
    !L.evaluate(cfg, orden(c, "R-2002"), f.lines, f.checks, f.evidence).breaches.length && c.orders.length === s.orders.length,
    "D condición autorizada permite recoger sin otra orden",
  );
}

/* ---------- E. Dos de tres, una recibida y serie incorrecta ---------- */
{
  const cfg = base();
  let d = createPickupSeed(today, cfg);
  d = enviar(d, cfg, intento(d, "R-2005", { qty: 2, serials: ["TP-9001", "TP-9003"] }));
  let o = orden(d, "R-2005");
  igual([L.quantities(o).shop, L.quantities(o).transit, L.quantities(o).verified], [1, 2, 0], "E saldo en tienda y tránsito");
  ok(o.units.find((u) => u.serial === "TP-9002").state === "tienda", "E queda en tienda la serie que no se recogió");
  ok(F.receipt(d, o, o.attempts[0]).lines[0].qty === 2, "E el justificante solo certifica dos");
  const l = o.lines[0].id;
  ok(
    W.receiveProblem(d, cfg, { orderId: o.id, lineId: l, qty: 1, serials: [], by: "Rosa" })?.includes("código del modelo"),
    "E el código del modelo no basta",
  );
  ok(
    W.receiveProblem(d, cfg, { orderId: o.id, lineId: l, qty: 2, serials: ["TP-9001", "tp-9001"], by: "Rosa" })?.includes("repetida"),
    "E serie repetida",
  );
  d = W.receive(d, cfg, { orderId: o.id, lineId: l, qty: 1, serials: ["tp-9001"], by: "Rosa" }, at);
  o = orden(d, "R-2005");
  igual([L.quantities(o).shop, L.quantities(o).transit, L.quantities(o).verified], [1, 1, 1], "E una recibida");
  ok(
    W.receiveProblem(d, cfg, { orderId: o.id, lineId: l, qty: 1, serials: ["TP-9001"], by: "Rosa" })?.includes("ya está recibida"),
    "E no se recibe dos veces",
  );
  d = W.receive(d, cfg, { orderId: o.id, lineId: l, qty: 1, serials: ["TP-1111"], by: "Rosa" }, at);
  o = orden(d, "R-2005");
  const dif = d.differences.find((x) => x.kind === "serie");
  ok(
    dif &&
      dif.found === "TP-1111" &&
      L.quantities(o).transit === 1 &&
      L.quantities(o).verified === 1 &&
      L.orderStatus(d, o) === "diferencia",
    "E serie incorrecta separada, sin borrar lo recibido",
  );
  ok(
    d.incidents.some((i) => i.orderId === o.id),
    "E la regla abre una incidencia",
  );
  ok(W.closeOrder(d, o.id, "Elena", at) === d && L.closingBlocks(d, o).length >= 2, "E no se cierra con diferencias");
  ok(W.resolveDifference(d, cfg, { id: dif.id, resolution: "aceptar", by: "Elena", reason: "" }, at) === d, "E resolver exige motivo");
  const corrige = W.resolveDifference(d, cfg, { id: dif.id, resolution: "aceptar", by: "Elena", reason: "Etiqueta cambiada" }, at);
  o = orden(corrige, "R-2005");
  igual([L.quantities(o).shop, L.quantities(o).transit, L.quantities(o).verified], [1, 0, 2], "E serie corregida");
  ok(corrige.differences[0].resolvedBy === "Elena" && corrige.differences[0].reason, "E responsable y motivo");
  const aparta = W.resolveDifference(d, cfg, { id: dif.id, resolution: "apartar", by: "Elena", reason: "Es de otra orden" }, at);
  o = orden(aparta, "R-2005");
  ok(
    L.quantities(o).transit === 1 &&
      W.receive(aparta, cfg, { orderId: o.id, lineId: l, qty: 1, serials: ["TP-9003"], by: "Rosa" }, at)
        .orders.find((x) => x.id === o.id)
        .units.filter((u) => u.state === "verificado").length === 2,
    "E apartada: la correcta sigue esperándose",
  );
  const demas = enviar(corrige, cfg, intento(corrige, "R-2005", { qty: 3, taskId: "sin-red", visitId: "v-s6" }));
  ok(
    orden(demas, "R-2005").attempts[1].lines[0].qty === 1 &&
      demas.differences[0].qty === 2 &&
      L.closingBlocks(demas, orden(demas, "R-2005")).length,
    "E el móvil no puede sumar más de lo que quedaba: el exceso se revisa",
  );
  // El saldo de la tienda sigue su camino.
  let z = P.plan(corrige, "o2005", { mode: "proxima" }, at);
  z = P.simulateNextVisit(z, cfg, { shopId: "e6", groupId: "rt1", date: DS.addDays(today, 2) }, at);
  z = enviar(z, cfg, intento(z, "R-2005"));
  ok(orden(z, "R-2005").attempts[1].lines[0].qty === 1 && q(z, "R-2005").transit === 1, "E solo se reprograma el saldo");
  z = W.receive(z, cfg, { orderId: "o2005", lineId: l, qty: 1, serials: ["TP-9002"], by: "Rosa" }, at);
  ok(!L.closingBlocks(z, orden(z, "R-2005")).length, "E todo resuelto");
  z = W.closeOrder(z, "o2005", "Elena", at);
  ok(L.orderStatus(z, orden(z, "R-2005")) === "cerrada" && orden(z, "R-2005").id === "o2005", "E cierra con el mismo identificador");
  invariantes(z, "E");
  // Faltantes, sobrantes y pérdidas.
  let g = createPickupSeed(today, cfg);
  g = W.receive(g, cfg, { orderId: "o2010", lineId: "o2010-l0", qty: 4, serials: [], by: "Rosa" }, at);
  g = W.reportMissing(g, cfg, "o2010", "Rosa", at);
  ok(
    g.differences[0].kind === "faltante" && g.differences[0].qty === 2 && q(g, "R-2010").verified === 4 && q(g, "R-2010").transit === 2,
    "E faltantes sin cerrar",
  );
  ok(W.reportMissing(g, cfg, "o2010", "Rosa", at) === g, "E no se avisa dos veces de lo mismo");
  for (const [r, campo] of [
    ["sigue", "transit"],
    ["tienda", "shop"],
    ["baja", "lost"],
  ])
    ok(
      q(W.resolveDifference(g, cfg, { id: g.differences[0].id, resolution: r, by: "Elena", reason: "x" }, at), "R-2010")[campo] === 2,
      `E faltante → ${r}`,
    );
  let h = W.receive(createPickupSeed(today, cfg), cfg, { orderId: "o2009", lineId: "o2009-l0", qty: 3, serials: [], by: "Rosa" }, at);
  ok(h.differences[0].kind === "sobrante" && h.differences[0].qty === 1 && q(h, "R-2009").verified === 2, "E sobrante separado");
  h = W.resolveDifference(h, cfg, { id: h.differences[0].id, resolution: "apartar", by: "Elena", reason: "De otra tienda" }, at);
  ok(!L.closingBlocks(h, orden(h, "R-2009")).length && q(h, "R-2009").total === 2, "E el sobrante no infla la orden");
  // Doble control y peso.
  const doble = con({ control: "doble" });
  let k = W.receive(createPickupSeed(today, doble), doble, { orderId: "o2009", lineId: "o2009-l0", qty: 2, serials: [], by: "Rosa" }, at);
  ok(q(k, "R-2009").received === 2 && W.verify(k, "o2009", "Rosa", at) === k, "E doble control: no verifica quien recibió");
  k = W.verify(k, "o2009", "Julio", at);
  ok(q(k, "R-2009").verified === 2, "E doble control: verifica otra persona");
  let lav = createPickupSeed(today, cfg);
  const saco = lav.orders.find((x) => x.origin === "periodica");
  lav = enviar(lav, cfg, { ...intento(lav, saco.code), by: "w1" });
  lav = W.receive(lav, cfg, { orderId: saco.id, lineId: saco.lines[0].id, qty: 5, serials: [], by: "Rosa" }, at);
  ok(L.closingBlocks(lav, orden(lav, saco.code)).join() === "peso sin confirmar", "E la lavandería confirma el peso en destino");
  ok(
    !L.closingBlocks((lav = W.confirmWeight(lav, saco.id, 48.5, "Rosa", at)), orden(lav, saco.code)).length,
    "E con el peso ya puede cerrarse",
  );
  // Recogido sin registrar.
  let m = enviar(createPickupSeed(today, con({ verifySerial: false })), cfg, intento(createPickupSeed(today, cfg), "R-2005", { qty: 2 }));
  m = W.receive(m, con({ verifySerial: false }), { orderId: "o2005", lineId: l, qty: 3, serials: [], by: "Rosa" }, at);
  ok(
    m.differences[0].kind === "sobrante" && W.resolutionsFor(m, m.differences[0]).length === 2,
    "E sobrante que cuadra con el saldo de la tienda",
  );
  m = W.resolveDifference(m, cfg, { id: m.differences[0].id, resolution: "recogida", by: "Elena", reason: "Se cargó sin anotar" }, at);
  ok(
    q(m, "R-2005").shop === 0 && q(m, "R-2005").verified === 3 && !orden(m, "R-2005").task,
    "E se descuenta del pendiente sin sumar unidades",
  );
}

/* ---------- F. Dos móviles, sin cobertura y reenvíos ---------- */
{
  const cfg = base(),
    s = createPickupSeed(today, cfg);
  const a = intento(s, "R-2005", { qty: 2 }),
    b = { ...intento(s, "R-2005", { qty: 2, by: "w2" }) };
  const envio = op("attempt", { attempts: [a] });
  let d = recibir(s, cfg, envio);
  ok(recibir(d, cfg, envio) === d, "F la misma operación no se aplica dos veces");
  let r = recibir(d, cfg, op("attempt", { attempts: [a] }));
  ok(
    q(r, "R-2005").transit === 2 && orden(r, "R-2005").attempts.length === 1 && r.sends.length === d.sends.length,
    "F el mismo intento reenviado no suma ni reenvía",
  );
  ok(S.pickupNotice(d, op("attempt", { attempts: [a] }))?.includes("ya estaba recibido"), "F avisa del reenvío");
  r = enviar(d, cfg, b);
  ok(
    orden(r, "R-2005").attempts.length === 1 &&
      orden(r, "R-2005").attempts[0].extras.length === 1 &&
      q(r, "R-2005").transit === 2 &&
      L.stats(r).attempts === L.stats(d).attempts,
    "F conductor y ayudante coinciden: cuenta una vez",
  );
  ok(
    r.sends.find((x) => x.batch === a.id).files.length > d.sends.find((x) => x.batch === a.id).files.length,
    "F conserva las pruebas de los dos",
  );
  // Se contradicen.
  const c = intento(s, "R-2005", { qty: 3, by: "w2" });
  let e = enviar(d, cfg, c);
  igual([q(e, "R-2005").shop, q(e, "R-2005").transit, q(e, "R-2005").disputed], [0, 2, 1], "F solo se bloquea la unidad discutida");
  ok(
    orden(e, "R-2005").attempts.length === 1 &&
      L.openDispute(orden(e, "R-2005")).dispute.versions.length === 2 &&
      L.orderStatus(e, orden(e, "R-2005")) === "discrepancia",
    "F conserva las dos versiones",
  );
  ok(
    e.sends.filter((x) => x.batch === a.id && x.destination !== "panel").every((x) => x.status === "bloqueado"),
    "F bloquea sus envíos",
  );
  ok(L.quantities(orden(e, "R-2001")).shop === 1 && orden(e, "R-2001").task, "F las demás órdenes siguen igual");
  ok(A.attemptDifferences(orden(e, "R-2005"), a, c).join().includes("2 o 3"), "F explica la diferencia");
  const w = W.receive(e, cfg, { orderId: "o2005", lineId: "o2005-l0", qty: 1, serials: ["TP-9001"], by: "Rosa" }, at);
  ok(q(w, "R-2005").verified === 1, "F lo no discutido se recibe");
  const decide = (x, chosen, reason = "Lo confirma la tienda") =>
    S.resolveDispute(x, cfg, { orderId: "o2005", attemptId: a.id, chosen, by: "Elena", reason }, at);
  ok(decide(e, 0, " ") === e, "F decidir exige motivo");
  let uno = decide(e, 0),
    dos = decide(w, 1);
  igual([q(uno, "R-2005").shop, q(uno, "R-2005").transit, q(uno, "R-2005").disputed], [1, 2, 0], "F vale el primero");
  ok(
    uno.sends.filter((x) => x.batch === a.id).every((x) => x.status !== "bloqueado" && x.status !== "anulado"),
    "F desbloquea los envíos",
  );
  igual(
    [q(dos, "R-2005").shop, q(dos, "R-2005").transit, q(dos, "R-2005").verified],
    [0, 2, 1],
    "F vale el segundo sin perder lo recibido",
  );
  ok(
    dos.sends.some((x) => x.subject.startsWith("Rectificación")) && dos.sends.some((x) => x.status === "anulado"),
    "F rectifica los envíos",
  );
  ok(decide(uno, 1) === uno, "F una decisión no se repite");
  ok(orden(dos, "R-2005").attempts[0].dispute.versions.length === 2, "F conserva la versión descartada");
  (invariantes(uno, "F1"), invariantes(dos, "F2"), invariantes(e, "F3"));
  // Uno recoge y el otro dice que no estaba.
  const nada = enviar(d, cfg, intento(s, "R-2005", { reason: "ausente", by: "w2" }));
  ok(
    q(nada, "R-2005").disputed === 2 && q(nada, "R-2005").shop === 1,
    "F recogido frente a ausente: discute dos, la tercera sigue pendiente",
  );
  // Mismo hecho, motivo distinto.
  const m1 = enviar(s, cfg, intento(s, "R-2004", { reason: "ausente" })),
    m2 = enviar(m1, cfg, intento(s, "R-2004", { reason: "cerrado", by: "w2" }));
  ok(
    orden(m2, "R-2004").attempts.length === 1 && L.openDispute(orden(m2, "R-2004")) && q(m2, "R-2004").shop === 1,
    "F motivos distintos: un intento con dos versiones",
  );
  // Otro intento, otro día.
  let otro = P.plan(m1, "o2004", { mode: "proxima" }, at);
  otro = P.skipDays(otro, cfg, 1, at);
  otro = enviar(otro, cfg, intento(otro, "R-2004", { reason: "ausente" }));
  ok(orden(otro, "R-2004").attempts.length === 2 && !L.openDispute(orden(otro, "R-2004")), "F mismo resultado otro día: es otro intento");
  // La oficina reprograma y después llega el segundo móvil.
  const tardio = enviar(P.plan(m1, "o2004", { mode: "proxima" }, at), cfg, intento(s, "R-2004", { reason: "ausente", by: "w2" }));
  ok(
    orden(tardio, "R-2004").attempts.length === 1 && orden(tardio, "R-2004").task,
    "F el registro tardío no crea intento ni quita la nueva tarea",
  );
  // Anulada en la oficina, recogida sin conexión.
  const sinRed = intento(s, "R-2004");
  let an = S.requestCancellation(s, { orderId: "o2004", requester: "Cliente", reason: "x", detail: "", by: "Elena", proof: [] }, at);
  an = S.decideCancellation(an, cfg, { orderId: "o2004", accept: true, by: "Elena", decision: "ok" }, at);
  ok(S.pickupNotice(an, op("attempt", { attempts: [sinRed] }))?.includes("anulado"), "F avisa al móvil de la anulación");
  an = enviar(an, cfg, sinRed);
  ok(
    q(an, "R-2004").transit === 1 &&
      !orden(an, "R-2004").closedAt &&
      an.differences[0].kind === "tras_anulacion" &&
      orden(an, "R-2004").attempts[0].evidence.driverSignature,
    "F tras la anulación: revisión sin perder la prueba",
  );
  let vuelve = W.resolveDifference(an, cfg, { id: an.differences[0].id, resolution: "devolver", by: "Elena", reason: "x" }, at);
  ok(q(vuelve, "R-2004").returning === 1 && W.closeOrder(vuelve, "o2004", "Elena", at) === vuelve, "F se devuelve a la tienda");
  vuelve = W.confirmReturned(vuelve, "o2004", "Elena", at);
  ok(L.orderStatus(vuelve, orden(vuelve, "R-2004")) === "anulada", "F devuelta y anulada");
  const sigue = W.resolveDifference(an, cfg, { id: an.differences[0].id, resolution: "seguir", by: "Elena", reason: "x" }, at);
  ok(L.orderStatus(sigue, orden(sigue, "R-2004")) === "transito", "F o continúa a destino");
  // Envío fallido y reintento.
  let f = S.approveBatch(d, a.id, at);
  ok(S.hasQueuedSends(f), "F aprobar pone en cola");
  f = S.deliverSends(f, true, at);
  const malo = f.sends.find((x) => x.status === "error");
  ok(malo && f.sends.filter((x) => x.batch === a.id && x.status === "error").length === 1, "F un envío falla");
  f = S.deliverSends(S.retrySend(f, malo.id, at), false, at);
  ok(f.sends.find((x) => x.id === malo.id).status === "enviado" && f.sends.length === d.sends.length, "F el reintento no duplica");
}

/* ---------- Planificación ---------- */
{
  const cfg = base(),
    s = createPickupSeed(today, cfg);
  for (const codigo of ["R-2009", "R-2010"]) {
    const o = orden(s, codigo);
    ok(L.nextAction(s, cfg, o) === `Recibir en ${o.destination.name}`, codigo + ": ya cargada, lo siguiente es recibirla");
  }
  ok(orden(s, "R-2008").wait.mode === "oficina" && !orden(s, "R-2008").task, "sin fecha no se programa");
  let d = P.plan(s, "o2008", { mode: "proxima" }, at);
  ok(
    orden(d, "R-2008").task === undefined || !orden(d, "R-2008").attempts.some((a) => a.visitId === orden(d, "R-2008").task.visitId),
    "nunca vuelve a la visita que falló",
  );
  d = P.plan(s, "o2008", { mode: "fecha", date: DS.addDays(today, 6) }, at);
  ok(
    !orden(d, "R-2008").task && L.nextAction(d, cfg, orden(d, "R-2008")).includes("falta una visita"),
    "fecha sin visita: espera y no crea el viaje",
  );
  ok(d.visits.length === s.visits.length, "no genera viajes");
  d = P.createVisit(d, cfg, { shopId: "e13", date: DS.addDays(today, 6), groupId: "rt2" }, at);
  ok(orden(d, "R-2008").task, "se enlaza al crear la visita");
  ok(
    P.createVisit(d, cfg, { shopId: "e13", date: DS.addDays(today, 6), groupId: "rt2" }, at).visits.length === d.visits.length,
    "no duplica visitas",
  );
  const id = orden(d, "R-2008").task.visitId;
  const c = P.cancelVisit(d, cfg, id, at);
  ok(
    !orden(c, "R-2008").task && L.tray(c).some((o) => o.code === "R-2008") && orden(c, "R-2008").attempts.length === 1,
    "cancelar la ruta recupera la tarea sin contar intento",
  );
  const re = P.reassignVisit(d, cfg, id, "rt1", at);
  ok(orden(re, "R-2008").task.visitId === id && L.visitGroup(re, cfg, L.visitById(re, id)).id === "rt1", "reasignar conserva la tarea");
  const noFue = P.skipDays(d, cfg, 7, at);
  ok(
    orden(noFue, "R-2008").attempts.length === 1 && L.visitById(noFue, id).status === "no_atendida" && !orden(noFue, "R-2008").task,
    "programada sin acudir no es un intento",
  );
  ok(
    P.planProblem(s, orden(s, "R-2008"), { mode: "fecha", date: DS.addDays(today, -1) }) &&
      P.planProblem(s, orden(s, "R-2008"), { mode: "fecha", date: "" }),
    "fechas no válidas",
  );
  // Primera fecha posible del cliente.
  let e = enviar(s, cfg, intento(s, "R-2004", { reason: "aplazada", evidence: { suggestedDate: DS.addDays(today, 3) } }));
  ok(
    orden(e, "R-2004").earliest === DS.addDays(today, 3) &&
      P.planProblem(e, orden(e, "R-2004"), { mode: "fecha", date: DS.addDays(today, 1) })?.includes("no puede antes"),
    "respeta la primera fecha posible",
  );
  e = P.plan(e, "o2004", { mode: "proxima" }, at);
  ok(!orden(e, "R-2004").task, "no la mete en una visita anterior a esa fecha");
  e = P.createVisit(e, cfg, { shopId: "e3", date: DS.addDays(today, 4) }, at);
  ok(orden(e, "R-2004").task, "sí en una posterior");
  // Esperar confirmación.
  let w = P.plan(s, "o2008", { mode: "confirmacion", review: DS.addDays(today, 2) }, at);
  ok(!L.warnings(w, cfg, orden(w, "R-2008")).some((x) => x.kind === "revision"), "todavía no toca revisar");
  w = P.skipDays(w, cfg, 2, at);
  ok(
    L.warnings(w, cfg, orden(w, "R-2008")).some((x) => x.kind === "revision") && L.canPlan(orden(w, "R-2008")),
    "avisa el día de la revisión sin bloquear",
  );
  // Automático.
  const auto = con({ reprogram: "automatica" });
  const m = enviar(s, auto, intento(s, "R-2004", { reason: "ausente" }));
  ok(
    orden(m, "R-2004").task && L.visitById(m, orden(m, "R-2004").task.visitId).date > today,
    "en automático elige la próxima visita compatible",
  );
  // Servicio periódico.
  const p7 = P.skipDays(s, cfg, 14, at),
    per = p7.orders.filter((o) => o.origin === "periodica");
  ok(
    per.length === 3 && new Set(per.map((o) => o.id)).size === 3 && per.every((o) => q(p7, o.code).shop === 5),
    "cada periodo genera su orden y no duplica",
  );
  ok(P.skipDays(s, con({ recurring: false }), 14, at).orders.length === s.orders.length, "servicio periódico desactivable");
  const terminada = recibir(s, cfg, op("leave", { visitId: "v-s1", by: "w1" }));
  ok(!orden(terminada, "R-2001").task && !orden(terminada, "R-2001").attempts.length, "marcharse sin intentarlo no cuenta como intento");
  (invariantes(noFue, "plan"), invariantes(p7, "periódico"), invariantes(terminada, "terminada"));
}

/* ---------- Altas, importación y perfiles ---------- */
{
  const cfg = base(),
    s = createPickupSeed(today, cfg);
  const linea = (product, extra = {}) => ({ product, model: "", qty: 1, measure: "ud", serials: [], serial: false, ...extra });
  const borrador = {
    shopId: "e1",
    externalRef: "DEV-900",
    reason: "x",
    contact: "y",
    destination: { type: "taller", name: "T" },
    lines: [linea("Lavadora 7 kg"), linea("Horno")],
  };
  const dos = S.addOrders(s, cfg, [borrador], at, "manual");
  ok(
    dos.created.length === 2 && S.addOrders(s, con({ multiLine: true }), [borrador], at, "manual").created.length === 1,
    "una orden por producto o varias líneas",
  );
  ok(S.addOrders(dos.data, cfg, [borrador], at, "manual").created.length === 0, "referencia repetida se descarta");
  ok(
    S.addOrders(dos.data, cfg, [{ ...borrador, externalRef: "DEV-901" }], at, "manual").created.length === 2,
    "dos pedidos idénticos con otra referencia son legítimos",
  );
  ok(orden(dos.data, dos.created[0]).task?.visitId === "v-s1", "se enlaza a la visita que ya existe");
  const metodos = Object.keys({ pdf: 1, excel: 1, csv: 1, masiva: 1, foto: 1, qr: 1, barras: 1, correo: 1, erp: 1, api: 1 });
  for (const x of metodos) {
    const { file, rows } = S.sampleImport(s, x),
      nuevas = rows.filter((r) => !S.draftProblem(s, r.draft));
    ok(file && rows.length && nuevas.length, `importación ${x}`);
    const res = S.addOrders(
      s,
      cfg,
      rows.map((r) => r.draft),
      at,
      "importada",
    );
    ok(
      res.created.length === nuevas.length && res.created.length + res.skipped.length === rows.length,
      `importación ${x}: repetidas fuera`,
    );
    invariantes(res.data, `importar ${x}`);
  }
  ok(
    S.sampleImport(s, "pdf").rows.some((r) => r.doubt) &&
      S.sampleImport(s, "excel").rows.some((r) => S.draftProblem(s, r.draft)?.kind === "duplicada"),
    "hay dudosas y repetidas que revisar",
  );
  // Condiciones: empresa, producto y orden.
  const o = orden(s, "R-2003");
  ok(!L.conditionsFor(cfg, o).some((c) => c.id === "embalaje"), "sin instrucciones no se exige embalaje");
  ok(
    L.conditionsFor(con({ checks: { ...cfg.checks, embalaje: "obligatorio" } }), o).find((c) => c.id === "embalaje").source === "empresa",
    "condición de empresa",
  );
  const regla = con({ productRules: [{ id: "p", product: "televisor", check: "estado", mode: "obligatorio" }] });
  ok(
    L.conditionsFor(regla, o).find((c) => c.id === "estado").source === "producto" &&
      !L.conditionsFor(regla, orden(s, "R-2002")).some((c) => c.id === "estado"),
    "condición de producto",
  );
  ok(!L.conditionsFor(regla, { ...o, checks: { estado: "no" } }).some((c) => c.id === "estado"), "la orden manda sobre el producto");
  for (const [mode, espera] of [
    ["obligatorio", 1],
    ["opcional", 0],
    ["informativo", 0],
    ["no", 0],
  ]) {
    const e = L.evaluate(
      con({ checks: { ...cfg.checks, estado: mode } }),
      o,
      [{ lineId: "o2003-l0", qty: 1, serials: ["TV-50921"] }],
      { estado: "no" },
      { photos: ["mercancia"] },
    );
    ok(e.breaches.length === espera, `condición ${mode}`);
  }
  const dano = enviar(
    s,
    con({ onBreach: "incidencia", checks: { ...cfg.checks, estado: "obligatorio" } }),
    intento(s, "R-2003", { checks: { estado: "no" } }),
  );
  ok(dano.incidents.some((i) => i.title.includes("sin cumplir")) && q(dano, "R-2003").transit === 1, "se admite con incidencia");
  // Pruebas según resultado y excepción.
  igual(L.missingProofs(cfg, "retirada", { photos: [] }), ["firma_repartidor"], "con retirada firma el repartidor");
  igual(L.missingProofs(cfg, "sin_retirada", { photos: [] }), ["firma_comercio", "receptor"], "sin retirada firma el comercio");
  const cerrado = enviar(
    s,
    cfg,
    intento(s, "R-2004", {
      reason: "cerrado",
      evidence: { shopSignature: undefined, receiver: undefined, exception: { missing: ["firma_comercio"], reason: "Comercio cerrado" } },
    }),
  );
  const ce = orden(cerrado, "R-2004").attempts[0];
  ok(
    !ce.evidence.shopSignature &&
      ce.evidence.exception &&
      !ce.exceptionReviewed &&
      S.reviewException(cerrado, "o2004", ce.id, "Elena", at).orders.find((x) => x.id === "o2004").attempts[0].exceptionReviewed,
    "excepción documentada, sin firma inventada",
  );
  // Perfiles.
  for (const p of C.profiles) {
    const c = C.applyProfile(base(), p.id),
      d = createPickupSeed(today, c);
    ok(c.profile === p.id && c.modified && c.shared.assignBy === cfg.shared.assignBy, `perfil ${p.id} no toca lo demás`);
    invariantes(d, `perfil ${p.id}`);
    invariantes(enviar(d, c, intento(d, "R-2007")), `perfil ${p.id} recoge`);
  }
  const paq = C.applyProfile(base(), "paqueteria"),
    con7 = { ...orden(s, "R-2007"), returnCode: "RET-1" };
  ok(
    L.evaluate(paq, con7, [], {}, { photos: [] }).missing.includes("Código de devolución") &&
      L.evaluate(paq, con7, [], { codigo: "RET-2" }, { photos: [] }).breaches.length === 1 &&
      !L.evaluate(paq, con7, [], { codigo: "ret-1" }, { photos: [] }).breaches.length,
    "paquetería exige el código correcto",
  );
  const mue = C.applyProfile(base(), "muebles");
  ok(
    L.evaluate(mue, orden(s, "R-2004"), [], { "Preparado para retirar": "no" }, { photos: ["mercancia"] }).breaches.length === 1,
    "muebles: preparado para retirar",
  );
  const rep = C.applyProfile(base(), "reparacion");
  ok(
    L.conditionsFor(rep, orden(s, "R-2004"))
      .find((c) => c.id === "accesorios")
      ?.detail.includes("Juego de patas") && rep.onBreach === "incidencia",
    "reparación: accesorios",
  );
  // Reglas y canales de la tienda.
  const canales = con({ receipts: ["correo", "whatsapp"] });
  const env = enviar(createPickupSeed(today, canales), canales, intento(createPickupSeed(today, canales), "R-2001"));
  ok(
    env.receipts.length === 2 &&
      env.receipts.every((x) => x.files.length === 1 && x.files[0].includes("justificante") && !x.files[0].includes("expediente")),
    "copias de la tienda separadas del expediente",
  );
  for (const a of C.actions) {
    const c = con({ rules: [{ id: "z", trigger: "recogida", condition: "siempre", value: "", action: a.id, active: true }] }),
      b0 = createPickupSeed(today, c),
      d = enviar(b0, c, intento(b0, "R-2001"));
    ok(d.runs.length === 1 && d.runs[0].text.includes(a.label), `regla ${a.id} tiene efecto`);
    const x = { ...c, rules: [{ ...c.rules[0], active: false }] };
    ok(!enviar(b0, x, intento(b0, "R-2001")).runs.length, `regla ${a.id} inactiva`);
  }
  const lim = con({ rules: [{ id: "z", trigger: "no_recogida", condition: "intentos", value: "2", action: "responsable", active: true }] });
  let r = enviar(s, lim, intento(s, "R-2004", { reason: "ausente" }));
  ok(!r.runs.length, "condición por intentos: todavía no");
  r = P.skipDays(P.plan(r, "o2004", { mode: "proxima" }, at), lim, 1, at);
  ok(enviar(r, lim, intento(r, "R-2004", { reason: "ausente" })).runs.length === 1, "condición por intentos: a la segunda");
  ok(D.nowIso(today).startsWith(today), "misma fecha de demostración que Entregas");
}
fin();
