// «Necesita tu decisión», decisiones conjuntas, recepción de un vehículo, asignación habitual y empresa grande.
const { contador, cargarLogica } = require("./apoyo");
const cargar = cargarLogica("inbox", ["features/scale/company.ts", "features/deliveries/suggest.ts"]);
const { ok, fin } = contador();
const I = cargar("inbox"),
  A = cargar("actions"),
  U = cargar("deliveries/suggest"),
  DS = cargar("deliveries/service"),
  P = cargar("pickups/logic"),
  PC = cargar("pickups/config"),
  PL = cargar("pickups/planning"),
  PS = cargar("pickups/service"),
  W = cargar("pickups/warehouse"),
  { createPickupSeed } = cargar("pickups/seed"),
  { bigCompany, bigSize } = cargar("scale/company");
const hoy = "2027-01-15",
  manana = "2027-01-16",
  at = hoy + "T12:00:00",
  jefa = "Administración";
const copia = (x) => structuredClone(x);
const cfg = copia(PC.defaultConfig);
const unidad = cfg.shared.assignBy;
const de = (lista, tipo) => lista.filter((d) => d.kind === tipo);
const ids = (lista) => lista.flatMap((d) => d.ids);
const facturas = (d) => d.deliveries.stops.flatMap((s) => s.docs.map((x) => x.invoiceRef)).sort().join();
const piezas = (d) => [facturas(d), d.orders.map((o) => o.code).sort().join(), d.orders.reduce((n, o) => n + o.units.length, 0)].join("|");
/** Una decisión conjunta no puede perder ni duplicar nada, ni tocar los datos de partida, ni repetirse. */
const conjunta = (nombre, antes, aplicar, repetible = true) => {
  const foto = JSON.stringify(antes);
  const despues = aplicar(antes);
  ok(JSON.stringify(antes) === foto, nombre + ": cambia los datos de partida");
  ok(despues !== antes, nombre + ": no hace nada");
  ok(piezas(despues) === piezas(antes), nombre + ": pierde o duplica facturas, órdenes o unidades");
  if (repetible) ok(JSON.stringify(aplicar(despues)) === JSON.stringify(despues), nombre + ": repetirla vuelve a cambiar algo");
  return despues;
};

try {
  /* ---------- La bandeja ---------- */
  const base = createPickupSeed(hoy, cfg);
  const lista = I.decisions(base, cfg);
  ok(lista.length > 0, "la bandeja de ejemplo está vacía");
  ok(new Set(lista.map((d) => d.id)).size === lista.length, "un asunto sale dos veces");
  ok(lista.every((d, i) => !i || lista[i - 1].priority <= d.priority), "lo urgente no va primero");
  ok(lista.every((d) => d.title && d.detail && d.who && d.ids.length && !d.detail.includes("undefined") && !d.title.includes("undefined") && !/\.\./.test(d.detail)), "un asunto sin explicación completa");
  ok(I.pendingDecisions(lista) === lista.filter((d) => !I.isNotice(d)).length, "los avisos suman como decisiones");
  ok(lista.every((d) => d.kind !== "permiso" || d.priority === 1), "un permiso con alguien esperando no es urgente");
  for (const tipo of ["discrepancia", "disputa", "permiso", "anulacion", "diferencia"]) ok(!I.jointOf(tipo), `${tipo} se puede resolver en bloque`);
  ok(I.filterDecisions(lista, { ...I.noFilters, kind: "permiso" }).every((d) => d.kind === "permiso"), "el filtro por tipo falla");
  ok(I.filterDecisions(lista, { ...I.noFilters, priority: "1" }).every((d) => d.priority === 1), "el filtro de prioridad falla");
  ok(I.filterDecisions(lista, { ...I.noFilters, text: "zzz" }).length === 0, "la búsqueda no filtra");
  const quien = lista[0].who;
  ok(I.filterDecisions(lista, { ...I.noFilters, who: quien }).every((d) => d.who === quien), "el filtro de quién falla");
  const conTilde = lista.find((d) => /[áéíóú]/.test(d.title));
  if (conTilde) ok(I.filterDecisions(lista, { ...I.noFilters, text: conTilde.title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() }).includes(conTilde), "la búsqueda exige tildes");

  /* ---------- Empresa grande ---------- */
  const g = bigCompany(hoy, cfg);
  const d = g.deliveries;
  ok(d.workers.length === 100 && d.vehicles.length === 100, "no son 100 trabajadores y 100 vehículos");
  ok(d.stops.reduce((n, s) => n + s.docs.length, 0) === 1000 && g.orders.length === 200, "no son 1.000 facturas y 200 recogidas");
  ok(new Set(d.stops.flatMap((s) => s.docs.map((x) => x.invoiceRef))).size === 1000, "facturas repetidas");
  ok(new Set(d.workers.map((w) => w.name)).size === 100, "personas repetidas");
  // Los identificadores internos de cada tarea son únicos a propósito; lo demás debe coincidir.
  const fijo = (x) => JSON.stringify(x).replace(/"t-[a-z0-9]+-\d+"/g, '"t"');
  ok(fijo(bigCompany(hoy, cfg)) === fijo(g), "no se genera siempre igual");
  ok(bigSize.workers === 100, "el tamaño por defecto ha cambiado");
  const personas = new Set(d.workers.map((w) => w.id)), coches = new Set(d.vehicles.map((v) => v.id));
  for (const lista of Object.values(d.groups)) ok(lista.every((x) => x.members.every((m) => personas.has(m)) && (!x.vehicleId || coches.has(x.vehicleId))), "una jornada apunta a quien no existe");
  // Con cualquier forma de organizarse y cualquier conjunto de funciones.
  for (const u of ["trabajador", "pareja", "equipo", "vehiculo", "ruta", "zona"]) {
    const c = copia(cfg); c.shared.assignBy = u;
    const x = bigCompany(hoy, c);
    ok(x.deliveries.stops.filter((s) => s.assigned[u]).every((s) => x.deliveries.groups[u].some((k) => k.id === s.assigned[u])), `${u}: asignada a una jornada que no existe`);
    ok(I.decisions(x, c).length > 0, `${u}: bandeja vacía`);
  }
  for (const [e, r] of [[true, false], [false, true]]) { const c = copia(cfg); c.modules = { entregas: e, recogidas: r }; const x = bigCompany(hoy, c); ok((x.deliveries.stops.length > 0) === e && (x.orders.length > 0) === r, "carga datos de una función desactivada"); I.decisions(x, c); }

  const grande = I.decisions(g, cfg);
  const pend = (x) => I.decisions(x, cfg);

  /* ---------- Decisiones conjuntas ---------- */
  const sinNadie = de(grande, "sin_asignar");
  ok(sinNadie.length === 30, `esperaba 30 visitas sin nadie y hay ${sinNadie.length}`);
  const visitas = sinNadie.map((x) => g.visits.find((v) => v.id === x.ids[0]));
  const sugerir = U.usualGroups(d, cfg.shared, g.visits);
  const habitual = visitas.map((v) => ({ id: v.id, groupId: sugerir(v.shopId)?.groupId }));
  ok(habitual.every((m) => m.groupId), "no propone a quien ha ido antes");
  const asignada = conjunta("asignar", g, (x) => PL.reorganizeVisits(x, cfg, habitual, at));
  ok(de(pend(asignada), "sin_asignar").length === 0, "siguen sin asignar");
  ok(habitual.every((m) => { const v = asignada.visits.find((x) => x.id === m.id), s = asignada.deliveries.stops.find((x) => x.id === v.stopId); return v.assigned[unidad] === m.groupId && (!s || s.assigned[unidad] === m.groupId); }), "visita y entrega quedan con jornadas distintas");
  ok(g.visits.every((v) => habitual.some((m) => m.id === v.id) || JSON.stringify(v.assigned) === JSON.stringify(asignada.visits.find((x) => x.id === v.id).assigned)), "asignar unas mueve otras");

  const viejas = de(grande, "atrasada");
  ok(viejas.length === 20, "esperaba 20 entregas atrasadas");
  const movidas = conjunta("cambiar de fecha", g, (x) => A.rescheduleStops(x, cfg, { ids: ids(viejas), date: manana, by: jefa }, at));
  ok(de(pend(movidas), "atrasada").length === 0 && ids(viejas).every((id) => movidas.deliveries.stops.find((s) => s.id === id).date === manana), "no cambian de fecha");
  ok(ids(viejas).every((id) => movidas.deliveries.stops.find((s) => s.id === id).history.at(-1).text.includes(jefa)), "no consta quién las pasó");
  ok(A.rescheduleStops(g, cfg, { ids: ids(viejas), date: "2027-01-01", by: jefa }, at) === g, "acepta una fecha pasada");

  const revisar = de(grande, "envio_revision");
  const aprobada = conjunta("aprobar", g, (x) => A.releaseSends(x, ids(revisar), "revision", at));
  ok(aprobada.deliveries.sends.filter((s) => s.status === "en_cola").length === ids(revisar).length, "no aprueba todos");
  ok(aprobada.deliveries.sends.filter((s) => s.status === "error").length === g.deliveries.sends.filter((s) => s.status === "error").length, "aprobar toca los que dieron error");
  conjunta("reintentar", g, (x) => A.releaseSends(x, ids(de(grande, "envio_error")), "error", at));
  const cuerpo = copia(g); cuerpo.deliveries.sends[0].status = "sin_destinatario";
  ok(A.setRecipient(cuerpo, [cuerpo.deliveries.sends[0].id], "no es un correo", at) === cuerpo, "acepta un correo mal escrito");
  conjunta("destinatario", cuerpo, (x) => A.setRecipient(x, [cuerpo.deliveries.sends[0].id], "pedidos@cliente.test", at));

  const paradas = de(grande, "recogida");
  const choice = { mode: "fecha", date: manana };
  const planeada = conjunta("programar recogidas", g, (x) => A.planOrders(x, cfg, { ids: ids(paradas), choice, create: true }, at), false);
  ok(ids(paradas).every((id) => { const o = planeada.orders.find((x) => x.id === id); return o.task && planeada.visits.find((v) => v.id === o.task.visitId).date === manana; }), "una recogida programada sigue sin visita");
  const porTienda = new Map(); for (const v of planeada.visits) if (v.date === manana && v.status === "prevista") porTienda.set(v.shopId, (porTienda.get(v.shopId) ?? 0) + 1);
  ok([...porTienda.values()].every((n) => n === 1), "crea dos visitas a la misma tienda el mismo día");
  // Programar no puede cambiar 80 decisiones por otras 80: las visitas nuevas salen con quien suele ir.
  const conHabitual = conjunta("programar con quien suele ir", g, (x) => A.planOrders(x, cfg, { ids: ids(paradas), choice, create: true, usual: true }, at), false);
  const huerfanas = (x) => de(pend(x), "sin_asignar").length;
  ok(huerfanas(conHabitual) === huerfanas(g) && huerfanas(planeada) > huerfanas(g), `programar deja ${huerfanas(conHabitual) - huerfanas(g)} visitas más sin asignar`);
  const dobles = new Map(); for (const v of conHabitual.visits) if (v.date === manana && v.status === "prevista") dobles.set(v.shopId, (dobles.get(v.shopId) ?? 0) + 1);
  ok([...dobles.values()].every((n) => n === 1), "con quien suele ir crea dos visitas a la misma tienda");

  const vuelta = de(grande, "no_entregado");
  const otra = conjunta("volver a entregar", g, (x) => A.redeliverMany(x, cfg, { ids: ids(vuelta), date: manana, by: jefa }, at));
  ok(de(pend(otra), "no_entregado").length === 0, "la mercancía programada sigue pidiendo decisión");

  const incidencias = de(grande, "incidencia");
  const cerrada = conjunta("cerrar incidencias", g, (x) => A.closeAll(x, { ids: ids(incidencias), by: jefa, solution: "Avisados por teléfono" }, at));
  ok(cerrada.deliveries.incidents.every((i) => !i.open && i.solution && i.closedBy === jefa), "se cierran sin decir cómo ni quién");
  const cierre = copia(g); cierre.deliveries.closings = [{ id: "c1", unit: unidad, groupId: d.groups[unidad][0].id, date: hoy, by: "w1", at, left: ["Una entrega"] }];
  ok(de(pend(cierre), "cierre").length === 1, "la oficina no ve una jornada cerrada con pendientes");
  ok(de(pend(conjunta("jornadas vistas", cierre, (x) => A.seeClosings(x, ["c1"], jefa, at))), "cierre").length === 0, "la jornada vista vuelve a salir");

  /* ---------- Ha llegado todo ---------- */
  const llegan = W.arrivals(g, cfg);
  ok(llegan.length > 1 && llegan.every((x) => x.vehicleId), "junta la carga de vehículos distintos");
  const [furgon] = llegan;
  const recibida = conjunta("ha llegado todo", g, (x) => W.receiveAll(x, cfg, { key: furgon.key, by: "Rosa" }, at));
  ok(!W.arrivals(recibida, cfg).some((x) => x.key === furgon.key) && W.arrivals(recibida, cfg).length === llegan.length - 1, "recibe otro vehículo o deja parte del suyo");
  ok(furgon.orders.every(({ order }) => /conjunta/.test(recibida.orders.find((o) => o.id === order.id).history.at(-1).text)), "no consta que fue una confirmación conjunta");
  // Un vehículo que la empresa no asigna por jornada se deduce de quien recogió.
  const sinCoche = copia(g); for (const o of sinCoche.orders) for (const a of o.attempts) if (a.stamp) delete a.stamp.vehicleId;
  ok(W.arrivals(sinCoche, cfg).length === llegan.length, "sin vehículo en la jornada junta a todos los repartidores");
  ok(W.arrivals(W.receiveAll(sinCoche, cfg, { key: W.arrivals(sinCoche, cfg)[0].key, by: "Rosa" }, at), cfg).length === llegan.length - 1, "sin vehículo en la jornada no recibe solo el suyo");
  const doble = copia(cfg); doble.control = "doble";
  const pte = W.receiveAll(g, doble, { key: furgon.key, by: "Rosa" }, at);
  const verificadas = (x) => x.orders.reduce((n, o) => n + P.quantities(o).verified, 0);
  ok(verificadas(pte) === verificadas(g), "«Ha llegado todo» se salta la segunda comprobación");
  ok(W.verifyAll(pte, "Rosa", at) === pte, "quien recibe se verifica a sí misma");
  ok(verificadas(conjunta("segunda comprobación", pte, (x) => W.verifyAll(x, "Julio", at))) > verificadas(g), "otra persona no puede verificar");
  const serie = copia(g), oSerie = serie.orders.find((o) => o.id === furgon.orders[0].order.id); oSerie.lines[0].serial = true;
  const conSerie = copia(cfg); conSerie.verifySerial = true;
  const trasSerie = W.receiveAll(serie, conSerie, { key: furgon.key, by: "Rosa" }, at);
  ok(P.quantities(trasSerie.orders.find((o) => o.id === oSerie.id)).transit === P.quantities(oSerie).transit, "«Ha llegado todo» se salta la lectura de serie");

  /* ---------- Quien suele ir y reparto ---------- */
  const conf = { ...cfg.shared, assignBy: unidad };
  const [g1, g2, g3] = d.groups[unidad].map((x) => x.id);
  const v = (date, groupId, extra = {}) => ({ shopId: "e1", date, assigned: { [unidad]: groupId }, ...extra });
  ok(U.usualGroups(d, conf, [v("2027-01-01", g1), v("2027-01-02", g1), v("2027-01-10", g2)])("e1").groupId === g1, "una sustitución de un día cambia quién suele ir");
  ok(U.usualGroups(d, conf, [v("2027-01-01", g1), v("2027-01-10", g2)])("e1").groupId === g2, "a igualdad no gana la última");
  ok(U.usualGroups(d, conf, [v("2027-01-01", g1, { status: "cancelada" }), v("2027-01-01", "no-existe")])("e1")?.why !== "habitual", "cuenta visitas canceladas o jornadas que ya no existen");
  const reparto = U.spread([1, 2, 3, 4].map((n) => ({ id: "x" + n, zone: "Norte" })), [{ id: g1, load: 5 }, { id: g2, load: 0 }, { id: g3, load: 1 }]);
  ok(reparto.length === 4 && reparto.filter((m) => m.groupId === g2).length === 3 && !reparto.some((m) => m.groupId === g1), "no reparte a quienes menos llevan");
  ok(U.spread([{ id: "x", zone: "Norte" }], [{ id: g1, load: 9, zones: ["Norte"] }, { id: g2, load: 0, zones: ["Sur"] }])[0].groupId === g1, "manda trabajo fuera de la zona habiendo quien la cubra");
  ok(U.spread([{ id: "x", zone: "Norte" }], []).length === 0, "reparte sin nadie a quien dárselo");

  /* ---------- Importación masiva ---------- */
  const lote = DS.sampleImport(d, "masiva").rows;
  ok(lote.length === 1001, "el lote grande no trae 1.000 facturas y una repetida");
  const suele = U.usualGroups(d, cfg.shared, g.visits);
  const tienda = new Map(d.establishments.map((e) => [e.name, e.id]));
  const res = DS.addDeliveries(d, cfg.shared, lote.map((r) => ({ client: r.client, address: r.address, invoiceRef: r.invoiceRef, lines: r.lines, date: manana, groupId: suele(tienda.get(r.client))?.groupId })), at, "Importado");
  ok(res.created === 1000 && res.duplicated === 1, `importa ${res.created} y descarta ${res.duplicated}`);
  const nuevas = res.data.stops.filter((s) => s.date === manana);
  ok(nuevas.length === 500 && nuevas.every((s) => s.docs.length === 2 && s.assigned[unidad]), "no junta las facturas de una tienda en una sola visita asignada");
  const recogidas = PS.sampleImport(g, "masiva").rows;
  ok(recogidas.length === 201 && PS.addOrders(g, cfg, recogidas.filter((r) => !PS.draftProblem(g, r.draft)).map((r) => r.draft), at, "importada").created.length === 200, "no importa 200 recogidas");

  /* ---------- Tiempo: márgenes amplios, solo avisan de un disparate ---------- */
  const tiempo = (nombre, max, f) => { let mejor = Infinity; for (let i = 0; i < 3; i++) { const t = performance.now(); f(); mejor = Math.min(mejor, performance.now() - t); } console.log(`${nombre}: ${mejor.toFixed(0)} ms`); ok(mejor < max, `${nombre} tarda ${mejor.toFixed(0)} ms (máximo ${max})`); };
  tiempo("bandeja con 1.000 facturas y 200 recogidas", 200, () => I.decisions(g, cfg));
  tiempo("asignar 30 visitas", 400, () => PL.reorganizeVisits(g, cfg, habitual, at));
  tiempo("importar 1.000 facturas", 2000, () => DS.addDeliveries(d, cfg.shared, lote.map((r) => ({ ...r, date: manana })), at, "x"));
  tiempo("trabajo de 100 jornadas", 400, () => d.groups[unidad].forEach((x) => PL.openVisits(g, cfg, x.id)));
  fin();
} catch (e) {
  fin(e);
}
