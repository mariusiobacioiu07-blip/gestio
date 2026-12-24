// Firma conjunta, recogidas juntas, cierre automático, resumen del día, guardado automático, listas pegadas, avisos pospuestos y preparar el día.
const { contador, cargarLogica } = require("./apoyo");
const cargar = cargarLogica("pickups", ["features/deliveries/prepare.ts", "features/deliveries/paste.ts", "features/deliveries/presets.ts", "features/inbox/inbox.ts", "features/inbox/actions.ts", "features/goods/pdf.ts", "features/goods/documents.ts", "features/scale/company.ts"]);
const { ok, fin } = contador();
const { createPickupSeed } = cargar("seed"),
  L = cargar("logic"),
  S = cargar("service"),
  P = cargar("planning"),
  F = cargar("files"),
  R = cargar("day"),
  DC = cargar("deliveries/logic"),
  AS = cargar("deliveries/assign"),
  PR = cargar("deliveries/prepare"),
  { parseProducts, pasteLimit } = cargar("deliveries/paste"),
  I = cargar("inbox/inbox"),
  A = cargar("inbox/actions"),
  G = cargar("goods/documents"),
  { pdf } = cargar("goods/pdf"),
  { bigCompany } = cargar("scale/company");
const hoy = "2027-01-15",
  manana = "2027-01-16",
  at = `${hoy}T10:00:00`;
const base = (cambio = {}) => { const c = structuredClone(cargar("config").defaultConfig); Object.assign(c.shared, cambio.shared); return { ...c, ...cambio, shared: c.shared }; };
const cfg = base();
const nuevo = (c = cfg) => createPickupSeed(hoy, c);
const VACIA = cargar("deliveries/logic").emptyEvidence ?? cargar("deliveries/seed").emptyEvidence;
let n = 0;
const enviar = (d, c, resto) => S.applyPickup(d, c, { id: `op${(n += 1)}`, label: "", status: "guardada", ...resto }, true, `${hoy}T10:05:00`);
const orden = (d, code) => d.orders.find((o) => o.code === code);
const visita = (d, id) => d.visits.find((v) => v.id === id);
const intento = (d, code, evidence = {}, { qty, reason, by = "w1" } = {}) => {
  const o = orden(d, code);
  return { id: `at${(n += 1)}`, orderId: o.id, taskId: o.task.id, visitId: o.task.visitId, at, by, reason, checks: {}, unitIds: [], outcome: reason ? "no_recogida" : qty && qty < L.quantities(o).shop ? "parcial" : "completa",
    lines: reason ? [] : o.lines.map((l) => ({ lineId: l.id, qty: qty ?? o.units.filter((u) => u.lineId === l.id).length, serials: o.units.filter((u) => u.lineId === l.id && u.serial).map((u) => u.serial) })),
    evidence: { photos: reason ? [] : ["mercancia"], driverSignature: "demo", ...evidence } };
};
const entregar = (d, c, stopId, docIds, evidence, by = "w1", batch = `b${(n += 1)}`) => {
  const stop = d.deliveries.stops.find((s) => s.id === stopId);
  const resolutions = stop.docs.filter((x) => docIds.includes(x.id) && !stop.resolutions[x.id]).map((doc) => ({ docId: doc.id, batch, outcome: "completa", at, by, lines: doc.lines.map((l) => ({ lineId: l.id, delivered: l.qty, rejected: 0 })), evidence: { ...VACIA(), ...evidence } }));
  return enviar(d, c, { type: "entrega", op: { id: `e${(n += 1)}`, label: "", status: "guardada", type: "resolve", stopId, resolutions } });
};
/** Los datos de ejemplo ya traen registros de hoy: se mira solo lo que añade cada caso. */
const suma = (antes, despues) => (ruta) => { const leer = (x) => ruta.split(".").reduce((o, k) => o[k], x); return leer(despues) - leer(antes); };
const resumen = (d, resto = {}) => R.daySummary(d.deliveries, cfg.shared, { date: hoy, ...resto }, { data: d, config: cfg });
const unidades = (d) => d.orders.map((o) => `${o.code}:${o.units.map((u) => u.state).join()}`).join("|");

/* ---------- Varias recogidas, una firma ---------- */
{
  const antes = nuevo();
  const codes = ["R-2001", "R-2002"];
  const covers = { covers: codes, shopSignature: "demo", receiver: "Ana (ficticia)" };
  const op = { id: "junta", type: "attempt", attempts: codes.map((c) => intento(antes, c, covers)) };
  const d = enviar(antes, cfg, op);
  for (const c of codes) {
    const o = orden(d, c);
    ok(o.attempts.length === 1 && !o.task && L.quantities(o).transit === o.units.length, `${c}: su propio intento y sus unidades`);
    const r = F.receipt(d, o, o.attempts[0]);
    ok(r.covers.join() === codes.join() && r.code === c, `${c}: su justificante dice qué cubre la firma`);
    const papel = JSON.stringify(G.orderPackage(d, cfg, o, "oficina").documents.at(-1).pages);
    ok(papel.includes("Una sola firma para R-2001 y R-2002"), `${c}: el comprobante también lo dice`);
  }
  ok(orden(d, "R-2003").task && !orden(d, "R-2003").attempts.length, "la que no se incluye sigue pendiente y sin firma");
  ok(visita(d, "v-s1").status === "prevista", "con algo pendiente la visita no se cierra");
  const otra = enviar(d, cfg, op);
  ok(unidades(otra) === unidades(d) && codes.every((c) => orden(otra, c).attempts.length === 1), "recibirla dos veces no duplica nada");
  const s = resumen(d);
  const mas = suma(resumen(antes), s);
  ok(mas("pickups.completas") === 2 && mas("proofs.receipts") === 2 && mas("proofs.signatures") === 2 && mas("proofs.joint") === 2, `una firma de cada parte, contada una vez: ${JSON.stringify(s.proofs)}`);
  ok(s.pending.some((x) => x.includes("R-2003")) && !s.pending.some((x) => x.includes("R-2001")), "el resumen separa lo hecho de lo pendiente");
}

/* ---------- Cierre automático ---------- */
{
  let d = nuevo();
  const docs = d.deliveries.stops.find((s) => s.id === "s1").docs.map((x) => x.id);
  d = enviar(d, cfg, { type: "attempt", attempts: ["R-2001", "R-2002"].map((c) => intento(d, c)) });
  d = enviar(d, cfg, { type: "attempt", attempts: [intento(d, "R-2003", {}, { reason: "cerrado" })] });
  ok(visita(d, "v-s1").status === "prevista", "faltan las facturas: sigue abierta");
  if (docs.length > 1) {
    d = entregar(d, cfg, "s1", docs.slice(0, 1));
    ok(visita(d, "v-s1").status === "prevista", "falta una factura: sigue abierta");
  }
  const pedida = enviar(d, cfg, { type: "request", request: { id: "sol1", shopId: "e1", visitId: "v-s1", by: "w1", product: "Silla", model: "", qty: 1, measure: "ud", reason: "La devuelven", photo: false, at, status: "pendiente", history: [] } });
  ok(visita(entregar(pedida, cfg, "s1", docs), "v-s1").status === "prevista", "con un permiso sin respuesta no se cierra");
  const cerrada = entregar(d, cfg, "s1", docs);
  const v = visita(cerrada, "v-s1");
  ok(v.status === "terminada" && v.autoClosed && v.leftAt === at, "al registrar lo último se cierra sola");
  ok(v.history.at(-1).text.includes("cerrada sola") && !v.skipped, "queda escrito que se cerró sola");
  const abierta = enviar(cerrada, cfg, { type: "reopen", visitId: "v-s1", by: "w1" });
  ok(visita(abierta, "v-s1").status === "prevista" && visita(abierta, "v-s1").history.at(-1).text.includes("sigue en la tienda"), "se puede volver a abrir y consta");
  ok(unidades(abierta) === unidades(cerrada), "reabrirla no cambia lo recogido");
  const manual = base({ shared: { autoClose: false } });
  let m = nuevo(manual);
  m = enviar(m, manual, { type: "attempt", attempts: [intento(m, "R-2006", {}, { by: "w5" })] });
  m = entregar(m, manual, "s11", m.deliveries.stops.find((s) => s.id === "s11").docs.map((x) => x.id), {}, "w5");
  ok(visita(m, "v-s11").status === "prevista", "si la empresa lo quita, se cierra a mano");
  let t = nuevo();
  t = enviar(t, cfg, { type: "leave", visitId: "v-s1", by: "w1" });
  ok(visita(t, "v-s1").skipped.length === 3 && !visita(t, "v-s1").autoClosed && orden(t, "R-2001").attempts.length === 0, "marcharse a mano no da nada por recogido");
}

/* ---------- Firma conjunta de documentos ---------- */
{
  const d = nuevo();
  const stop = d.deliveries.stops.find((s) => s.docs.length > 1 && !s.resolutions[s.docs[0].id]);
  const refs = stop.docs.map((x) => x.invoiceRef);
  const todos = stop.docs.map((x) => x.id);
  const junta = entregar(d, cfg, stop.id, todos, { signature: "demo", receiver: "Luis (ficticio)", covers: refs });
  const s1 = junta.deliveries.stops.find((s) => s.id === stop.id);
  const firmas = (s) => DC.stopFiles(junta.deliveries, cfg.shared, s).filter((f) => /firma-receptor/.test(typeof f === "string" ? f : f.name));
  ok(firmas(s1).length === 1, `una firma, un archivo: ${JSON.stringify(firmas(s1))}`);
  const una = suma(resumen(d), resumen(junta));
  ok(una("proofs.signatures") === 1 && una("proofs.joint") === 1 && una("deliveries.completas") === refs.length, "el resumen cuenta una firma y todas las facturas");
  let sueltas = d;
  const lote = "mismo";
  const st = d.deliveries.stops.find((s) => s.id === stop.id);
  sueltas = enviar(d, cfg, { type: "entrega", op: { id: "sep", label: "", status: "guardada", type: "resolve", stopId: stop.id, resolutions: st.docs.map((doc) => ({ docId: doc.id, batch: lote, outcome: "completa", at, by: "w1", lines: doc.lines.map((l) => ({ lineId: l.id, delivered: l.qty, rejected: 0 })), evidence: { ...VACIA(), signature: "demo", covers: [doc.invoiceRef] } })) } });
  const s2 = sueltas.deliveries.stops.find((s) => s.id === stop.id);
  ok(firmas(s2).length === refs.length, "una por documento: un archivo cada una");
  ok(suma(resumen(d), resumen(sueltas))("proofs.signatures") === refs.length, "y se cuentan todas");
  const comprobante = JSON.stringify(G.deliveryPackage(junta.deliveries, cfg.shared, s1, "oficina").documents.map((x) => x.pages));
  ok(refs.every((r) => comprobante.includes(r)) && comprobante.includes("Una sola firma para"), "el comprobante dice qué documentos cubre");
}

/* ---------- Resumen del día ---------- */
{
  let d = nuevo();
  const vacio = R.daySummary(d.deliveries, cfg.shared, { date: "2027-02-20" }, { data: d, config: cfg });
  ok(R.nothingYet(vacio) && !vacio.pending.length, "un día sin nada no inventa nada");
  const inicio = [resumen(d), resumen(d, { member: "w1" }), resumen(d, { member: "w3" }), resumen(d, { groupId: "rt1" })];
  const stop = d.deliveries.stops.find((s) => s.id === "s3");
  const doc = stop.docs[0];
  const resolutions = [{ docId: doc.id, batch: "r1", outcome: "parcial", at, by: "w1", lines: doc.lines.map((l, i) => ({ lineId: l.id, delivered: i ? l.qty : l.qty - 1, rejected: i ? 0 : 1, ...(i ? {} : { reason: "danado" }) })), evidence: { ...VACIA(), photos: ["mercancia"], signature: "demo" } }];
  d = enviar(d, cfg, { type: "entrega", op: { id: "parc", label: "", status: "guardada", type: "resolve", stopId: "s3", resolutions } });
  d = enviar(d, cfg, { type: "attempt", attempts: [intento(d, "R-2004")] });
  const todo = R.daySummary(d.deliveries, cfg.shared, { date: hoy }, { data: d, config: cfg });
  const mio = R.daySummary(d.deliveries, cfg.shared, { date: hoy, member: "w1" }, { data: d, config: cfg });
  const suyo = R.daySummary(d.deliveries, cfg.shared, { date: hoy, member: "w3" }, { data: d, config: cfg });
  const ruta = R.daySummary(d.deliveries, cfg.shared, { date: hoy, groupId: "rt1" }, { data: d, config: cfg });
  ok(suma(inicio[0], todo)("deliveries.parciales") === 1 && todo.rejected.length === inicio[0].rejected.length + 1 && todo.rejected.some((x) => x.includes(doc.invoiceRef) && x.includes("dañad")), "rechazo con su factura");
  ok(todo.goods.some((x) => x.includes("rechazado")) && todo.goods.some((x) => x.includes("R-2004")), "mercancía pendiente de recibir, de las dos funcionalidades");
  ok(suma(inicio[1], mio)("deliveries.parciales") === 1 && suma(inicio[2], suyo)("deliveries.parciales") === 0 && suma(inicio[3], ruta)("pickups.completas") === 1, "cada persona y cada jornada, lo suyo");
  const partes = ["rt1", "rt2", "rt3"].map((groupId) => R.daySummary(d.deliveries, cfg.shared, { date: hoy, groupId }, { data: d, config: cfg }).pending.length);
  const sin = d.deliveries.stops.filter((s) => s.date === hoy && !s.assigned.ruta).flatMap((s) => s.docs).length;
  ok(partes.reduce((a, b) => a + b, 0) + sin === todo.pending.length, `lo pendiente de las jornadas más lo no asignado suma el total: ${partes} + ${sin} = ${todo.pending.length}`);
  const archivo = Buffer.from(pdf(R.dayPages(todo, "Ruta Centro"), "Resumen")).toString("latin1");
  ok(archivo.startsWith("%PDF-") && archivo.trimEnd().endsWith("%%EOF"), "se descarga como PDF");
  const antes = JSON.stringify(d);
  R.dayPages(todo, "x");
  ok(JSON.stringify(d) === antes, "calcularlo no cambia nada");
}

/* ---------- Listas pegadas ---------- */
{
  const una = (texto, saber) => parseProducts(texto, saber).lines[0];
  const casos = [["3 x Silla tapizada", "Silla tapizada", 3], ["2 Sofá de 3 plazas", "Sofá de 3 plazas", 2], ["- Mesa de centro, 1", "Mesa de centro", 1], ["Lámpara (4)", "Lámpara", 4], ["Estantería modular x2", "Estantería modular", 2], ["Lavadora 8 kg 2 uds", "Lavadora 8 kg", 2], ["5x Tornillo 4x40", "Tornillo 4x40", 5], ["Armario: 2", "Armario", 2]];
  for (const [texto, nombre, qty] of casos) { const l = una(texto); ok(l.name === nombre && l.qty === qty && !l.doubt, `${texto} → ${JSON.stringify(l)}`); }
  // Un número que es parte del nombre nunca se toma por cantidad sin avisar.
  for (const texto of ["Colchón 150x190", "Microondas 23 L", "TV 55", "Silla Oslo 6", "Mesa"]) ok(una(texto).doubt, `«${texto}» se marca como dudosa`);
  ok(una("TV 55").whole === "TV 55" && !una("3 x Mesa").whole, "ofrece las dos lecturas de un número suelto");
  ok(una("Mesa").qty === 1, "sin cantidad se pone una");
  const hoja = parseProducts("Referencia\tProducto\tCantidad\tPrecio\nSI-1\tSilla\t3\t1.250,50\nME-2\tMesa\t\t30").lines;
  ok(hoja.length === 2 && hoja[0].ref === "SI-1" && hoja[0].qty === 3 && hoja[0].price === 1250.5 && hoja[1].doubt, "columnas de una hoja de cálculo");
  const lista = parseProducts("1. Silla\n2. Mesa x3\n3. Banco").lines;
  ok(lista.map((l) => `${l.name}${l.qty}`).join() === "Silla1,Mesa3,Banco1", "el número de una lista numerada no es la cantidad");
  ok(una("2 silla TAPIZADA", ["Silla tapizada"]).name === "Silla tapizada", "usa el nombre que ya existía");
  ok(parseProducts("2 Silla\n2 silla").lines[1].doubt.includes("repetido"), "avisa de repetidos sin sumarlos");
  const larga = parseProducts(Array.from({ length: pasteLimit + 30 }, (_, i) => `2 Producto número ${i}a`).join("\n"));
  ok(larga.lines.length === pasteLimit && larga.extra === 30, "dice cuántas líneas quedan fuera");
  ok(!parseProducts("  \n\n").lines.length, "un texto vacío no añade nada");
}

/* ---------- Avisos pospuestos ---------- */
{
  let d = bigCompany(hoy, cfg);
  const todos = I.decisions(d, cfg);
  const puede = todos.filter(I.canPostpone);
  ok(puede.length > 0 && todos.some((x) => !I.canPostpone(x)), `hay de los dos tipos: ${puede.length} de ${todos.length}`);
  ok(todos.filter((x) => x.priority < 3 || x.kind === "permiso").every((x) => !I.canPostpone(x)), "lo urgente, lo de hoy y los permisos no se posponen");
  const urgentes = todos.filter((x) => !I.canPostpone(x));
  ok(A.postpone(d, urgentes, manana, "Ana", at) === d, "aunque se pida, no hace nada");
  ok(A.postpone(d, puede, hoy, "Ana", at) === d, "no se pospone para hoy");
  const uno = puede[0];
  const fuera = A.postpone(d, [uno], manana, "Ana", at);
  const sp = I.splitPostponed(fuera, I.decisions(fuera, cfg));
  ok(sp.later.length === 1 && sp.later[0].id === uno.id && sp.now.length === todos.length - 1, "sale de la lista y se ve en Pospuestos");
  ok(fuera.log[0].text.includes("Ana") && fuera.log[0].text.includes(uno.title), "consta quién lo dejó");
  ok(JSON.stringify({ ...fuera, postponed: 0, log: 0 }) === JSON.stringify({ ...d, postponed: 0, log: 0 }), "el asunto no cambia");
  ok(!I.splitPostponed({ ...fuera, today: manana }, todos).later.length, "vuelve ese día");
  ok(!I.splitPostponed(fuera, todos.map((x) => (x.id === uno.id ? { ...x, detail: "Otra cosa" } : x))).later.length, "y antes si cambia");
  ok(!I.splitPostponed(fuera, todos.map((x) => (x.id === uno.id ? { ...x, priority: 1 } : x))).later.length, "y si pasa a ser urgente");
  const vuelta = A.recall(fuera, [uno.id], "Ana", at);
  ok(I.splitPostponed(vuelta, I.decisions(vuelta, cfg)).now.length === todos.length, "se puede recuperar");
}

/* ---------- Preparar el día ---------- */
{
  let d = nuevo();
  const agenda = (x) => { const busy = P.workIndex(x); return x.visits.filter((v) => v.status !== "cancelada").map((v) => ({ id: v.id, name: v.shopId, shopId: v.shopId, date: v.date, order: v.order, assigned: v.assigned, org: v.org, open: busy(v) })); };
  // Hoy la ruta Centro la lleva otro equipo; mañana hay visitas a las mismas tiendas, dos sin nadie.
  const g = d.deliveries.groups.ruta.find((x) => x.id === "rt1");
  d = P.changeCrews(d, (x) => AS.updateCrew(x, cfg.shared, "rt1", { ...AS.storedCrew(cfg.shared, g, hoy), members: ["w2", "w1"] }, at, hoy));
  for (const [shopId, groupId] of [["e6", "rt1"], ["e1", undefined], ["e3", undefined], ["e4", "rt1"]]) d = P.createVisit(d, cfg, { shopId, date: "2027-01-22", groupId }, at);
  const dia = "2027-01-22";
  const lista = agenda(d);
  ok(PR.sourceDays(d.deliveries, cfg.shared, lista, dia)[0] === hoy, "propone el mismo día de la semana más reciente");
  const plan = PR.planDay(d.deliveries, cfg.shared, lista, hoy, dia);
  ok(plan.crews.length === 1 && plan.crews[0].groupId === "rt1", `copia solo lo que cambia: ${JSON.stringify(plan.crews.map((c) => c.changes))}`);
  ok(plan.moves.length === 2 && plan.moves.every((m) => m.groupId === "rt1" && m.why === "dia"), "propone a quien fue ese día");
  ok(plan.routes.length === 1 && plan.routes[0].names.join() === "e1,e3,e4,e6", `mismo recorrido: ${plan.routes[0]?.names}`);
  const foto = JSON.stringify(d);
  PR.planDay(d.deliveries, cfg.shared, lista, hoy, dia);
  ok(JSON.stringify(d) === foto, "mirarlo no cambia nada");
  const hecho = P.prepareVisits(d, cfg, plan, at);
  ok(JSON.stringify(d) === foto, "los datos de partida no se tocan");
  const suyas = hecho.visits.filter((v) => v.date === dia).sort((a, b) => a.order - b.order);
  ok(suyas.length === 4 && suyas.every((v) => v.assigned.ruta === "rt1") && suyas.map((v) => v.shopId).join() === "e1,e3,e4,e6", "queda asignado y ordenado");
  ok(hecho.visits.length === d.visits.length && hecho.deliveries.stops.length === d.deliveries.stops.length && hecho.orders.length === d.orders.length, "no crea ni borra nada");
  const rt1 = hecho.deliveries.groups.ruta.find((x) => x.id === "rt1");
  ok(rt1.byDate[dia].members.join() === "w2,w1" && rt1.members.join() === "w1,w2" && !rt1.byDate[manana], "el equipo cambia solo ese día");
  ok(hecho.log[0].text.includes("prepara el 22/01/2027"), "consta en el registro");
  const otros = (x) => JSON.stringify(x.visits.filter((v) => v.date !== dia));
  ok(otros(hecho) === otros(d), "los demás días siguen igual");
  ok(PR.nothingToPrepare(PR.planDay(hecho.deliveries, cfg.shared, agenda(hecho), hoy, dia)), "repetirlo no hace nada más");
  // Lo decidido a mano para ese día se respeta.
  const amano = P.changeCrews(d, (x) => AS.updateCrew(x, cfg.shared, "rt1", { ...AS.storedCrew(cfg.shared, g, dia), vehicleId: undefined }, at, dia));
  const respeta = PR.planDay(amano.deliveries, cfg.shared, agenda(amano), hoy, dia);
  ok(!respeta.crews.length && respeta.kept[0]?.text.includes("ya tiene un cambio"), "no pisa un cambio hecho para ese día");
  // Nadie acaba en dos jornadas: si la persona ya está en otra ese día, la primera se queda como estaba.
  const cruce = structuredClone(d);
  cruce.deliveries.groups.ruta.find((x) => x.id === "rt2").byDate = { [dia]: { members: ["w3", "w9"], shift: "manana" } };
  cruce.deliveries.groups.ruta.find((x) => x.id === "rt1").byDate[hoy].members = ["w9", "w1"];
  cruce.deliveries.workers.push({ ...cruce.deliveries.workers[0], id: "w9", name: "Prueba" });
  const choque = PR.planDay(cruce.deliveries, cfg.shared, agenda(cruce), hoy, dia);
  ok(!choque.crews.some((c) => c.groupId === "rt1") && choque.kept.some((k) => k.text.includes("ya está en")), `sin personas duplicadas: ${JSON.stringify(choque.kept)}`);
  const parte = P.prepareVisits(d, cfg, { ...plan, crews: [], routes: [] }, at);
  ok(!parte.deliveries.groups.ruta.find((x) => x.id === "rt1").byDate[dia] && parte.visits.filter((v) => v.date === dia).every((v) => v.assigned.ruta), "se puede aplicar solo una parte");
  // Con mucho volumen sigue siendo inmediato.
  const grande = bigCompany(hoy, cfg);
  const t = performance.now();
  const p = PR.planDay(grande.deliveries, cfg.shared, agenda(grande), "2027-01-08", hoy);
  const ms = performance.now() - t;
  ok(p.moves.length > 0 && ms < 1500, `empresa grande: ${p.moves.length} asignadas en ${Math.round(ms)} ms`);
  console.log(`preparar un día con 1.000 facturas: ${Math.round(ms)} ms, ${p.moves.length} asignadas, ${p.left.length} sin propuesta`);
}
fin();
