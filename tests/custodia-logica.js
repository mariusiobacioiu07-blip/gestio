// Simplificación: mercancía no entregada, reintentos, confirmaciones conjuntas, envíos con condiciones y cierres.
const { contador, cargarLogica } = require("./apoyo");
const cargar = cargarLogica("pickups");
const { ok, fin } = contador();
const L = cargar("deliveries/logic"),
  S = cargar("deliveries/service"),
  C = cargar("deliveries/config"),
  K = cargar("deliveries/custody"),
  A = cargar("deliveries/autosend"),
  { createSeed, emptyEvidence } = cargar("deliveries/seed"),
  P = cargar("logic"),
  PC = cargar("config"),
  { createPickupSeed } = cargar("seed"),
  PS = cargar("service"),
  PL = cargar("planning");
const hoy = "2027-01-15",
  manana = "2027-01-16",
  at = hoy + "T12:00:00",
  tarde = hoy + "T18:00:00";
const copia = (x) => structuredClone(x);
const cfg = copia(C.defaultConfig);
const base = createSeed(hoy, cfg);
const parada = (d, id) => d.stops.find((s) => s.id === id);
const ficha = (d, doc) => d.held.find((h) => h.docId === doc);
const total = (d) => d.stops.reduce((n, s) => n + s.docs.reduce((m, x) => m + x.lines.reduce((k, l) => k + l.qty, 0), 0), 0);
const facturas = (d) => d.stops.flatMap((s) => s.docs.map((x) => x.invoiceRef)).sort();
const pruebas = (extra = {}) => ({ ...emptyEvidence(), signature: "demo", receiver: "Ana", photos: ["albaran", "factura", "mercancia"], ...extra });
let n = 0;
/** Registro como lo hace el móvil. */
const registrar = (d, stop, outcome, { by = "w1", docs = stop.docs, batch = `b${++n}`, reason, rechazo = {}, intento, evidence = pruebas(), config = cfg, cuando = at, server = true } = {}) =>
  L.applyOperation(d, config, {
    id: `op${++n}`, label: "", status: "guardada", type: "resolve", stopId: stop.id,
    resolutions: docs.map((doc) => ({
      docId: doc.id, batch, outcome, reason, by, at: cuando, evidence, attempt: intento,
      lines: doc.lines.map((l) => { const r = rechazo[l.id] ?? (outcome === "rechazada" ? l.qty : 0); const no = C.groupOf(outcome) === "fallida"; return { lineId: l.id, delivered: no ? 0 : l.qty - r, rejected: no ? 0 : r, reason: r ? "danado" : undefined }; }),
    })),
  }, server, cuando);
const abiertas = base.stops.filter((s) => s.date === hoy && s.docs.length && s.docs.every((d) => !s.resolutions[d.id]) && Object.values(s.assigned).some(Boolean));
// Ninguna visita de ejemplo lleva una sola factura: se recorta una para el caso más simple.
abiertas.find((s) => s.id === "s5").docs.length = 1;
const una = abiertas.find((s) => s.docs.length === 1);
const varias = abiertas.find((s) => s.docs.length > 1);
ok(una && varias, "la demostración tiene visitas pendientes de una y de varias facturas");

/* ---------- Ficha de lo no entregado ---------- */
{
  ok(base.held.length >= 2, "las visitas no realizadas de ejemplo tienen ficha");
  let d = registrar(base, una, "ausente");
  const f = ficha(d, una.docs[0].id);
  ok(f?.status === "abierta" && f.place === "vehiculo" && f.plan === "almacen", "nace en el vehículo y vuelve al almacén por defecto");
  ok(f.vehicleId === parada(d, una.id).resolutions[una.docs[0].id].stamp.vehicleId, "queda en el vehículo con el que se hizo");
  ok(f.keeper === L.workerName(d, "w1"), "responde quien la registró");
  ok(d.held.filter((h) => h.docId === una.docs[0].id).length === 1, "una sola ficha");
  const movil = registrar(base, una, "ausente", { server: false });
  ok(ficha(movil, una.docs[0].id), "el móvil la ve sin conexión");

  const abordo = registrar(base, una, "ausente", { config: { ...cfg, leftover: "vehiculo" } });
  ok(ficha(abordo, una.docs[0].id).plan === "vehiculo", "la empresa puede decidir que se quede a bordo");

  /* Traspaso */
  const otro = d.vehicles.find((v) => v.id !== f.vehicleId).id;
  const t = K.moveGoods(d, cfg, { ids: [f.id], to: "vehiculo", vehicleId: otro, by: "Tráfico" }, tarde);
  const ft = ficha(t, f.docId);
  ok(ft.vehicleId === otro && ft.keeper !== "" && ft.history.length === f.history.length + 1, "traspaso: cambia vehículo y responsable y se anota");
  ok(ft.keeper === K.driverOf(t, cfg, otro), "responde quien lleva el otro vehículo");
  ok(t.held.length === d.held.length && total(t) === total(d), "traspasar no duplica unidades");
  ok(K.moveGoods(t, cfg, { ids: [f.id], to: "vehiculo", vehicleId: otro, by: "Tráfico" }, tarde) === t, "repetir el traspaso no hace nada");
  ok(K.moveGoods(d, cfg, { ids: [f.id], to: "vehiculo", vehicleId: "no-existe", by: "x" }, tarde) === d, "no se pasa a un vehículo que no existe");
  const porMovil = L.applyOperation(d, cfg, { id: "g1", label: "", status: "guardada", type: "goods", ids: [f.id], to: "vehiculo", vehicleId: otro, by: "w1" }, true, tarde);
  ok(ficha(porMovil, f.docId).vehicleId === otro, "el trabajador también puede traspasarla");
  const dev = d.returns.find((r) => r.status === "transito");
  if (dev) {
    const q = K.moveGoods(d, cfg, { ids: [dev.id], to: "vehiculo", by: "x" }, tarde).returns.find((r) => r.id === dev.id);
    ok(q.stays && q.history.length === 1, "lo rechazado también puede quedarse a bordo");
  }

  /* Recepción */
  const rec = K.receiveGoods(d, { ids: [f.id], by: "Rosa" }, tarde);
  ok(ficha(rec, f.docId).place === "almacen" && ficha(rec, f.docId).keeper === "Rosa", "al recibirla responde el almacén");
  ok(K.receiveGoods(rec, { ids: [f.id], by: "Rosa" }, tarde) === rec, "no se recibe dos veces");
  const linea = f.lines[0];
  const falta = K.receiveGoods(d, { ids: [f.id], by: "Rosa", missing: { [f.id]: { [linea.lineId]: 1 } } }, tarde);
  ok(ficha(falta, f.docId).missing[0].qty === 1 && falta.incidents.length === d.incidents.length + 1, "lo que falta queda como incidencia");
  ok(falta.incidents[0].open && /falta/.test(falta.incidents[0].detail), "la incidencia queda abierta y explica qué falta");
  const todo = K.receiveGoods(d, { ids: [...K.comingHeld(d), ...K.comingReturns(d)].map((x) => x.id), by: "Rosa" }, tarde);
  ok(!K.comingHeld(todo).length && !K.comingReturns(todo).length, "«Ha llegado todo» recibe lo de los vehículos");
  ok(ficha(todo, f.docId).history.at(-1).text.includes("conjunta") && todo.log[0].text.includes("de una vez"), "consta que fue conjunta, con quién y cuándo");
  const enAlmacenAlVehiculo = K.moveGoods(rec, cfg, { ids: [f.id], to: "vehiculo", vehicleId: otro, by: "x" }, tarde);
  ok(ficha(enAlmacenAlVehiculo, f.docId).place === "vehiculo", "del almacén puede salir en otro vehículo");
  ok(K.closeHeld(rec, { id: f.id, by: "x", reason: " " }, tarde) === rec, "cerrarla exige motivo");
  ok(ficha(K.closeHeld(rec, { id: f.id, by: "x", reason: "El cliente la anula" }, tarde), f.docId).status === "cerrada", "se puede cerrar con motivo");
  ok(K.closeHeld(d, { id: f.id, by: "x", reason: "y" }, tarde) === d, "no se cierra mientras va en el vehículo");
}

/* ---------- Volver a entregar ---------- */
{
  let d = registrar(base, una, "ausente", { reason: "Persiana bajada" });
  const id = ficha(d, una.docs[0].id).id;
  ok(K.redeliveryProblem(d, { ids: [id], date: "2027-01-01" }) && K.redeliveryProblem(d, { ids: [id], date: "" }), "exige una fecha válida");
  const r = K.redeliver(d, cfg, { ids: [id], date: manana, by: "Tráfico" }, tarde);
  const s = r.stops.find((x) => x.docs.some((y) => y.id === una.docs[0].id));
  ok(JSON.stringify(facturas(r)) === JSON.stringify(facturas(base)) && total(r) === total(base), "ni una factura ni una unidad de más");
  ok(s.date === manana && !s.resolutions[una.docs[0].id], "queda pendiente en la fecha nueva");
  ok(s.attempts.length === 1 && s.attempts[0].reason === "Persiana bajada" && s.attempts[0].evidence.signature === "demo", "el intento anterior se conserva con sus pruebas");
  ok(L.quantities(s).delivered === 0 && L.quantities(s).undelivered === 0, "el intento anterior no cuenta unidades");
  ok(L.stopFiles(r, cfg, s).some((f) => f.name.includes("intento-1")), "sus archivos siguen en el expediente");
  ok(K.redeliver(r, cfg, { ids: [id], date: manana, by: "Tráfico" }, tarde) === r, "no se programa dos veces");
  ok(ficha(r, una.docs[0].id).plan === "reparto" && ficha(r, una.docs[0].id).status === "abierta", "la ficha sigue siendo la misma");
  const hecha = registrar(r, s, "completa", { cuando: manana + "T09:00:00" });
  ok(ficha(hecha, una.docs[0].id).status === "entregada" && L.quantities(parada(hecha, s.id)).delivered === una.docs[0].lines.reduce((k, l) => k + l.qty, 0), "al entregarla se cierra la ficha y las unidades cuentan una vez");
  const otra = registrar(r, s, "cerrado", { cuando: manana + "T09:00:00", intento: 1 });
  ok(ficha(otra, una.docs[0].id).attempt === 1 && otra.held.length === r.held.length, "un segundo fallo usa la misma ficha");
  const tercera = K.redeliver(otra, cfg, { ids: [id], date: "2027-01-17", by: "x" }, tarde);
  ok(tercera.stops.find((x) => x.docs.some((y) => y.id === una.docs[0].id)).attempts.length === 2, "se acumulan los intentos");
  const rechazo = registrar(r, s, "rechazada", { cuando: manana + "T09:00:00" });
  ok(ficha(rechazo, una.docs[0].id).status === "cerrada" && rechazo.returns.some((x) => x.docId === una.docs[0].id && x.status === "transito" && !x.past), "si la rechazan pasa a devolución y no queda en los dos sitios");

  /* Registro atrasado del primer intento */
  const igual = registrar(r, s, "ausente", { by: "w2", reason: "Persiana bajada" , intento: 0 });
  const si = parada(igual, s.id);
  ok(!si.resolutions[una.docs[0].id] && si.attempts[0].extras?.length === 1, "un registro atrasado va con el intento anterior");
  const distinto = registrar(r, s, "completa", { by: "w2", intento: 0 });
  ok(!parada(distinto, s.id).resolutions[una.docs[0].id] && distinto.incidents[0].title.includes("atrasado"), "si contradice al anterior avisa y no cierra el nuevo");
  ok(L.duplicateNotice(r, cfg ? { type: "resolve", stopId: s.id, resolutions: [{ ...s.attempts[0], by: "w2", batch: "zz", attempt: 0 }] } : 0)?.includes("intento anterior"), "a quien lo envía se le explica");

  /* Una sola de varias facturas */
  const [primera, ...resto] = varias.docs;
  let m = registrar(base, varias, "completa", { docs: resto });
  m = registrar(m, varias, "ausente", { docs: [primera] });
  const m2 = K.redeliver(m, cfg, { ids: [ficha(m, primera.id).id], date: manana, by: "x" }, tarde);
  ok(JSON.stringify(facturas(m2)) === JSON.stringify(facturas(base)) && total(m2) === total(base), "al separar una factura no se duplica nada");
  ok(parada(m2, varias.id).docs.length === resto.length && parada(m2, varias.id).date === hoy, "lo entregado se queda en su visita y en su fecha");
  const nueva = m2.stops.find((x) => x.docs.some((y) => y.id === primera.id));
  ok(nueva.id !== varias.id && nueva.date === manana && nueva.attempts.length === 1, "la que falta va a otra visita con su intento");
  const tardio = registrar(m2, varias, "ausente", { docs: [primera], by: "w2" , intento: 0 });
  ok(tardio.stops.find((x) => x.id === nueva.id).attempts[0].extras?.length === 1 && tardio.stops.length === m2.stops.length, "un registro enviado a la visita antigua encuentra su factura");

  /* Cambiar la fecha desde la ficha */
  const porFecha = S.updateStop(d, cfg, una.id, { date: manana, groupId: una.assigned[cfg.assignBy], phone: "1", address: "2", notes: "" }, tarde);
  const pf = porFecha.stops.find((x) => x.docs.some((y) => y.id === una.docs[0].id));
  ok(pf.date === manana && !pf.resolutions[una.docs[0].id] && pf.attempts.length === 1, "F2: cambiar la fecha de una no realizada permite volver a confirmarla");

  /* Otra ruta: hay que cargarla */
  const grupo = r.groups[cfg.assignBy].find((g) => g.id !== una.assigned[cfg.assignBy]).id;
  const conOtro = K.redeliver(d, cfg, { ids: [id], date: manana, groupId: grupo, by: "x" }, tarde);
  const so = conOtro.stops.find((x) => x.docs.some((y) => y.id === una.docs[0].id));
  ok(so.assigned[cfg.assignBy] === grupo && /carga/.test(K.loadNotice(conOtro, cfg, so) ?? ""), "si la lleva otro, se avisa de que hay que cargarla");
  const alm = K.redeliver(K.receiveGoods(d, { ids: [id], by: "Rosa" }, tarde), cfg, { ids: [id], date: manana, by: "x" }, tarde);
  ok(/almacén/.test(K.loadNotice(alm, cfg, alm.stops.find((x) => x.docs.some((y) => y.id === una.docs[0].id))) ?? ""), "si está en el almacén, también");

  /* En discrepancia no se mueve nada */
  const disc = registrar(d, una, "completa", { by: "w2" });
  ok(K.redeliver(disc, cfg, { ids: [id], date: manana, by: "x" }, tarde) === disc && K.moveGoods(disc, cfg, { ids: [id], to: "vehiculo", by: "x" }, tarde) === disc && K.receiveGoods(disc, { ids: [id], by: "x" }, tarde) === disc, "en discrepancia no se recibe, mueve ni reprograma");
}

/* ---------- La regla «Cliente ausente → devolución» no duplica ---------- */
{
  const regla = { ...cfg, rules: [...cfg.rules, { id: "zz", trigger: "ausente", condition: "siempre", value: "", action: "devolucion", active: true }] };
  const d = registrar(base, una, "ausente", { config: regla });
  ok(d.returns.some((r) => r.docId === una.docs[0].id), "la regla crea la devolución");
  ok(!K.comingReturns(d).some((r) => r.docId === una.docs[0].id) && K.comingHeld(d).some((h) => h.docId === una.docs[0].id), "el almacén la ve una sola vez");
  const rec = K.receiveGoods(d, { ids: [ficha(d, una.docs[0].id).id], by: "Rosa" }, tarde);
  ok(rec.returns.filter((r) => r.docId === una.docs[0].id).every((r) => r.status === "recibido"), "al recibirla se cierran las dos a la vez");
  const vuelve = K.redeliver(d, regla, { ids: [ficha(d, una.docs[0].id).id], date: manana, by: "x" }, tarde);
  ok(!vuelve.returns.some((r) => r.docId === una.docs[0].id && r.status === "transito"), "si sale otra vez deja de ser devolución");
}

/* ---------- Envíos con condiciones ---------- */
{
  const bien = { complete: true, damaged: false, missingProofs: false, incident: false, amount: 100 };
  const auto = { ...cfg, review: true, auto: { on: true, complete: true, undamaged: true, proofs: true, noIncidents: true, max: 500 } };
  ok(C.templates.every((t) => t.config.auto.on === false), "desactivado en todas las plantillas");
  ok(C.templates.every((t) => t.config.restOk && t.config.allArrived), "«El resto está bien» y «Ha llegado todo» vienen activados");
  ok(A.reviewFor(auto, () => bien).review === false, "cumple todo: sale");
  for (const [cambio, texto] of [[{ complete: false }, "completo"], [{ damaged: true }, "daños"], [{ missingProofs: true }, "prueba"], [{ incident: true }, "incidencia"], [{ amount: 501 }, "500"]]) {
    const r = A.reviewFor(auto, () => ({ ...bien, ...cambio }));
    ok(r.review && r.note.includes(texto), `retiene y explica: ${texto}`);
  }
  ok(A.reviewFor({ ...auto, auto: { ...auto.auto, max: 0 } }, () => ({ ...bien, amount: 1e9 })).review === false, "importe 0: sin límite");
  ok(A.reviewFor({ ...auto, auto: { ...auto.auto, on: false } }, () => bien).review, "apagado: todo se revisa");
  ok(A.reviewFor({ ...auto, review: false }, () => ({ ...bien, damaged: true })).review === false, "sin revisión no se retiene nada");

  const sin = { ...auto, auto: { ...auto.auto, max: 0 } };
  const envios = (d, b) => d.sends.filter((s) => s.batch === b && s.destination !== "panel");
  const uno = abiertas.find((s) => !base.incidents.some((i) => i.stopId === s.id && i.open) && s.docs.length === 1);
  let d = registrar(base, uno, "completa", { config: sin, batch: "bien" });
  ok(envios(d, "bien").length && envios(d, "bien").every((s) => s.status !== "revision"), "una entrega correcta sale sola");
  ok(envios(d, "bien").some((s) => s.history.some((h) => h.text.includes("condiciones"))), "queda escrito por qué salió sin revisión");
  d = registrar(base, uno, "parcial", { config: sin, batch: "mal", rechazo: { [uno.docs[0].lines[0].id]: 1 } });
  ok(envios(d, "mal").length && envios(d, "mal").every((s) => s.status === "revision" || s.status === "bloqueada"), "una parcial espera");
  ok(envios(d, "mal").some((s) => s.history.some((h) => h.text.includes("no está completo"))), "y dice por qué");
}

/* ---------- Incidencias y cierres ---------- */
{
  const i = base.incidents.find((x) => x.open);
  ok(S.closeIncidents(base, { ids: [i.id], by: "x", solution: "  " }, tarde) === base, "F9: no se cierra sin explicar cómo");
  const d = S.closeIncidents(base, { ids: [i.id], by: "La oficina", solution: "Se repone" }, tarde).incidents.find((x) => x.id === i.id);
  ok(!d.open && d.solution === "Se repone" && d.closedBy === "La oficina" && d.closedAt === tarde, "F9: consta la solución, quién y cuándo");
  const unit = cfg.assignBy, g = una.assigned[unit];
  const fin1 = L.applyOperation(base, cfg, { id: "f", label: "", status: "guardada", type: "end_day", unit, groupId: g, by: "w1", left: ["Lo que vio"] }, true, tarde);
  ok(fin1.closings.length === 1 && fin1.closings[0].left.includes("Lo que vio") && fin1.closings[0].left.length > 1, "F7: el cierre guarda lo pendiente");
  ok(fin1.log.some((l) => /Sin registrar/.test(l.text)), "F7: y la oficina lo ve");
}

/* ---------- Recogidas ---------- */
{
  const pc = copia(PC.defaultConfig);
  const d = createPickupSeed(hoy, pc);
  /* F1 */
  const conSerie = d.orders.find((o) => o.lines.some((l) => l.serial) && o.units.some((u) => u.serial));
  const linea = conSerie.lines.find((l) => l.serial);
  const cs = { ...pc, checks: { ...pc.checks, serie: "obligatorio" } };
  const buena = conSerie.units.find((u) => u.lineId === linea.id && u.serial).serial;
  const mirar = (serie, escribiendo) => P.evaluate(cs, conSerie, [{ lineId: linea.id, qty: 1, serials: [serie] }], {}, { photos: [] }, escribiendo).breaches.some((b) => b.id === "serie");
  for (let i = 1; i < buena.length; i++) ok(!mirar(buena.slice(0, i), true), `F1: escribir ${i} caracteres no bloquea`);
  ok(!mirar(buena, true) && !mirar(buena, false), "F1: la serie correcta vale");
  ok(mirar("X".repeat(buena.length), true) && mirar("X", false), "F1: una equivocada, completa o ya terminada, sí se señala");
  /* F2 con visitas */
  const v = d.visits.find((x) => x.stopId && x.status === "prevista" && x.date === hoy && d.deliveries.stops.find((s) => s.id === x.stopId).docs.every((y) => !d.deliveries.stops.find((s) => s.id === x.stopId).resolutions[y.id]));
  const stop = parada(d.deliveries, v.stopId);
  const op = (o) => ({ id: `e${++n}`, label: "", status: "guardada", type: "entrega", op: { id: `i${n}`, label: "", status: "guardada", ...o } });
  let e = PS.applyPickup(d, pc, op({ type: "resolve", stopId: stop.id, resolutions: stop.docs.map((x) => ({ docId: x.id, batch: "v1", outcome: "ausente", by: "w1", at, evidence: pruebas(), lines: x.lines.map((l) => ({ lineId: l.id, delivered: 0, rejected: 0 })) })) }), true, at);
  e = PS.applyPickup(e, pc, { id: "ida", label: "", status: "guardada", type: "leave", visitId: v.id, by: "w1" }, true, at);
  const ids = e.deliveries.held.filter((h) => h.stopId === stop.id).map((h) => h.id);
  const otraVez = (fecha) => PL.withDeliveries(e, pc, K.redeliver(e.deliveries, pc.shared, { ids, date: fecha, by: "x" }, tarde), tarde);
  for (const fecha of [hoy, manana]) {
    const r = otraVez(fecha);
    const s = r.deliveries.stops.find((x) => x.docs.some((y) => y.id === stop.docs[0].id));
    ok(r.visits.filter((x) => x.stopId === s.id && x.status === "prevista" && x.date === fecha).length === 1, `F2: hay una visita nueva el ${fecha} y solo una`);
    ok(r.visits.find((x) => x.id === v.id).status === "terminada", "F2: la visita hecha se conserva");
    ok(PL.withDeliveries(r, pc, r.deliveries, tarde).visits.length === r.visits.length, "F2: repetirlo no crea más visitas");
  }
  /* F5: el cierre del día también funciona desde la visita conjunta */
  const cierre = PS.applyPickup(d, pc, op({ type: "end_day", unit: pc.shared.assignBy, groupId: v.assigned[pc.shared.assignBy], by: "w1" }), true, tarde);
  ok(cierre.deliveries.closings.length === 1, "F5: la jornada se puede finalizar en la aplicación conjunta");
  /* F9 */
  const conInc = { ...copia(d), incidents: [{ id: "pi", orderId: d.orders[0].id, title: "T", detail: "D", by: "w1", at, open: true }] };
  ok(PS.closeIncidents(conInc, { ids: ["pi"], by: "x", solution: "" }, tarde) === conInc && PS.closeIncidents(conInc, { ids: ["pi"], by: "x", solution: "Hecho" }, tarde).incidents[0].solution === "Hecho", "F9: también en recogidas");
}
fin();
