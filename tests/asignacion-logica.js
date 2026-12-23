// Asignaciones: configuración permanente, reparto de cada día y móvil de la persona, por separado.
const { contador, cargarLogica } = require("./apoyo");
const cargar = cargarLogica("pickups");
const A = cargar("deliveries/assign"),
  D = cargar("deliveries/config"),
  S = cargar("deliveries/service"),
  L = cargar("deliveries/logic");
const P = cargar("pickups/config"),
  PS = cargar("pickups/seed"),
  PP = cargar("pickups/planning"),
  PV = cargar("pickups/service"),
  PL = cargar("pickups/logic");
const { ok, fin } = contador();
const HOY = "2026-03-10",
  MANANA = "2026-03-11",
  at = `${HOY}T10:00:00`;
const clone = structuredClone;
const json = JSON.stringify;
let semilla = 7;
const azar = (n) => ((semilla = (semilla * 1103515245 + 12345) % 2147483648) >> 8) % n;
const uno = (l) => l[azar(l.length)];
const con = (dims, base = D.defaultConfig) => A.setAssign(clone(base), dims);
const RUTA = ["ruta", "vehiculo", "conductor", "ayudante"];
const cargarDatos = (c) => S.loadData(HOY, c);
const pendientes = (d) => d.stops.filter((s) => s.docs.some((x) => !s.resolutions[x.id]));
const deQuien = (d, c) => Object.fromEntries(pendientes(d).map((s) => [s.id, [...A.crewOf(d, c, s).members].sort().join()]));
const resolver = (d, c, stop, by) =>
  L.applyOperation(
    d,
    c,
    {
      type: "resolve",
      id: `r-${stop.id}-${by}`,
      label: "",
      status: "enviando",
      stopId: stop.id,
      resolutions: stop.docs.map((x) => ({
        docId: x.id,
        batch: x.id,
        outcome: "completa",
        lines: x.lines.map((l) => ({ lineId: l.id, delivered: l.qty, rejected: 0 })),
        by,
        at,
        evidence: { photos: [], serials: {} },
      })),
    },
    true,
    at,
  );

/* ---------- Cambio diario: no toca operaciones ni documentos ---------- */
{
  const c = con([...RUTA, "fecha"]);
  const d = cargarDatos(c);
  const g = d.groups.ruta[0];
  const base = A.storedCrew(c, g);
  const fuera = d.workers.find((w) => !d.groups.ruta.some((r) => r.members.includes(w.id)));
  const [conductor, ayudante] = base.members;
  const nuevo = { ...base, members: [conductor, fuera?.id ?? ""] };
  const x = A.updateCrew(d, c, g.id, nuevo, at, HOY);
  ok(x !== d, "cambia el ayudante de hoy");
  ok(
    json(x.stops.map((s) => [s.id, s.docs, s.resolutions, s.assigned.ruta])) ===
      json(d.stops.map((s) => [s.id, s.docs, s.resolutions, s.assigned.ruta])),
    "operaciones y documentos intactos",
  );
  ok(A.jornada(x, c, g.id, HOY).members[1] !== ayudante && A.jornada(x, c, g.id, MANANA).members[1] === ayudante, "solo cambia hoy");
  ok(json(c) === json(con([...RUTA, "fecha"])), "asignar un día no cambia la configuración");
  const siempre = A.updateCrew(d, c, g.id, nuevo, at);
  ok(
    A.jornada(siempre, c, g.id, MANANA).members[1] === (fuera?.id ?? A.jornada(siempre, c, g.id, MANANA).members[1]),
    "a partir de ahora vale para mañana",
  );
  const otra = d.groups.ruta[1];
  ok(A.crewConflicts(d, c, g.id, { ...base, members: [otra.members[0], ""] }, HOY).length > 0, "una persona no puede estar en dos rutas");
  ok(A.updateCrew(d, c, g.id, { ...base, vehicleId: otra.vehicleId }, at, HOY) === d, "un vehículo no puede estar en dos rutas");
  ok(A.crewConflicts(d, c, g.id, { ...base, members: [] }, HOY).length > 0, "hace falta alguien");
  // Habituales
  const guardada = A.savePreset(d, c, "Sábados", "h1", HOY);
  const cambiada = A.updateCrew(guardada, c, g.id, nuevo, at, HOY);
  const vuelta = A.applyPreset(cambiada, c, "h1", at, HOY);
  ok(
    json(A.jornada(vuelta, c, g.id, HOY).members) === json(A.jornada(d, c, g.id, HOY).members),
    "la asignación habitual recupera el reparto",
  );
  ok(json(vuelta.stops.map((s) => s.docs)) === json(d.stops.map((s) => s.docs)), "aplicarla no toca documentos");
  const v = con(["vehiculo", "conductor"]);
  const otraForma = A.regroup(vuelta, c, v);
  ok(
    otraForma.presets.length === 1 && A.applyPreset(otraForma, v, "h1", at) === otraForma,
    "la habitual se conserva y no se aplica en otra forma",
  );
  ok(A.applyPreset(A.regroup(otraForma, v, c), c, "h1", at, HOY).presets.length === 1, "y sigue al volver");
  // Pasar trabajo
  const n = A.openWork(d, "ruta", g.id).length;
  const m = A.moveWork(d, c, g.id, otra.id, at);
  ok(
    A.openWork(m, "ruta", g.id).length === 0 && A.openWork(m, "ruta", otra.id).length === n + A.openWork(d, "ruta", otra.id).length,
    "se pasa todo lo pendiente",
  );
  ok(m.stops.length === d.stops.length, "sin duplicar");
  const suelta = pendientes(d).find((s) => A.isUnassigned(d, c, s));
  const puesta = A.placeWork(d, c, suelta.id, g.id, at);
  ok(
    A.crewOf(
      puesta,
      c,
      puesta.stops.find((s) => s.id === suelta.id),
    ).members.join() === A.jornada(d, c, g.id).members.join(),
    "la oficina asigna lo que estaba suelto",
  );
  ok(A.placeWork(d, c, suelta.id, "no-existe", at) === d, "y nunca a una jornada inexistente");
  const una = A.openWork(d, "ruta", g.id)[0];
  ok(A.openWork(A.moveWork(d, c, g.id, otra.id, at, undefined, una.id), "ruta", g.id).length === n - 1, "o una sola operación");
}

/* ---------- El móvil es de la persona ---------- */
const combinaciones = [];
for (let i = 1; i < 2 ** A.dims.length; i++) {
  const dims = A.dims.filter((_, n) => i & (1 << n));
  if (dims.some((x) => A.peopleDims.includes(x))) combinaciones.push(dims);
}
ok(combinaciones.length === 1920, `combinaciones con personas: ${combinaciones.length}`);
{
  const c = con(RUTA);
  let d = cargarDatos(c);
  const stop = pendientes(d).find((s) => s.assigned.ruta && s.date === HOY && !Object.keys(s.resolutions).length);
  const [autor, companero] = A.crewOf(d, c, stop).members;
  d = resolver(d, c, stop, autor);
  ok(
    A.registeredBy(
      d.stops.find((s) => s.id === stop.id),
      autor,
    ),
    "consta quién registró",
  );
  const abiertas = pendientes(d)
    .map((s) => s.id)
    .sort()
    .join();
  for (const dims of combinaciones) {
    const n = con(dims);
    const x = A.regroup(d, c, n);
    const hecha = x.stops.find((s) => s.id === stop.id);
    const falla = (m) => `[${dims}] ${m}`;
    ok(A.worksOn(x, n, hecha, autor) && A.worksOn(x, n, hecha, companero), falla("quien la hizo la sigue viendo"));
    ok(
      x.stops.length === d.stops.length &&
        json(x.stops.map((s) => [s.id, s.docs, s.resolutions])) === json(d.stops.map((s) => [s.id, s.docs, s.resolutions])),
      falla("ni se pierden ni se duplican"),
    );
    ok(
      pendientes(x)
        .map((s) => s.id)
        .sort()
        .join() === abiertas,
      falla("mismas pendientes"),
    );
    // Cada operación pendiente la ve alguien en su móvil, o la oficina la ve sin asignar.
    const ocultas = pendientes(x).filter((s) => !A.isUnassigned(x, n, s) && !x.workers.some((w) => A.worksOn(x, n, s, w.id)));
    ok(!ocultas.length, falla(`operaciones que nadie ve: ${ocultas.map((s) => s.id)}`));
    const sin = pendientes(x).filter((s) => A.isUnassigned(x, n, s)).length;
    ok(sin === pendientes(d).filter((s) => A.isUnassigned(d, c, s)).length, falla(`${sin} sin asignar`));
    const vuelta = A.regroup(x, n, c);
    ok(json(deQuien(vuelta, c)) === json(deQuien(d, c)), falla("al volver, las mismas personas"));
    ok(
      json(vuelta.groups.ruta.map((g) => A.storedCrew(c, g))) === json(d.groups.ruta.map((g) => A.storedCrew(c, g))),
      falla("al volver, las mismas rutas"),
    );
  }
}
/* Las mismas personas entre formas que comparten conductor y ayudante, con cambios a mitad de camino. */
{
  const formas = [RUTA, ["vehiculo", "conductor", "ayudante"], ["conductor", "ayudante"]].map((x) => con(x));
  for (let vez = 0; vez < 150; vez++) {
    let c = uno(formas),
      d = cargarDatos(c);
    for (let paso = 0; paso < 8; paso++) {
      const u = c.assignBy;
      const antes = deQuien(d, c);
      if (azar(2)) {
        const n = uno(formas);
        d = A.regroup(d, c, n);
        c = n;
        ok(json(deQuien(d, c)) === json(antes), `vez ${vez}.${paso}: ${u}→${c.assignBy} mantiene a las personas`);
      } else {
        const g = uno(d.groups[u]);
        const otro = uno(d.workers).id;
        d = A.updateCrew(d, c, g.id, { ...A.storedCrew(c, g), members: [g.members[0], otro === g.members[0] ? "" : otro] }, at);
        if (azar(3) === 0) d = A.moveWork(d, c, g.id, uno(d.groups[u]).id, at);
      }
      ok(
        d.stops.every((s) => Object.keys(s.assigned).length >= 0) && new Set(d.stops.map((s) => s.id)).size === d.stops.length,
        "sin duplicados",
      );
    }
  }
}
/* Lo guardado sin cobertura llega aunque la oficina haya cambiado de forma de organizarse. */
{
  const c = con(RUTA);
  let d = cargarDatos({ ...c, allowUnassigned: true });
  const stop = pendientes(d)[0];
  const persona = d.groups.ruta[0].members[0];
  d = S.updateStop(d, c, stop.id, { date: stop.date, groupId: undefined, phone: "", address: "x", notes: "" }, at);
  ok(
    A.isUnassigned(
      d,
      c,
      d.stops.find((s) => s.id === stop.id),
    ),
    "queda sin asignar y a la vista",
  );
  const n = con(["vehiculo", "conductor"]);
  const x = L.applyOperation(
    A.regroup(d, c, n),
    n,
    { type: "claim", id: "o1", label: "", status: "enviando", stopId: stop.id, unit: "ruta", groupId: d.groups.ruta[0].id, by: persona },
    true,
    at,
  );
  ok(
    A.worksOn(
      x,
      n,
      x.stops.find((s) => s.id === stop.id),
      persona,
    ),
    "quien la cogió sin cobertura la recibe con la nueva organización",
  );
  const alta = S.mobileStop(
    d,
    c,
    { client: "Nuevo", invoiceRef: "F-X1", groupId: d.groups.ruta[0].id, by: persona, lines: [{ name: "Caja", qty: 1, price: 0 }] },
    at,
  );
  const y = L.applyOperation(A.regroup(d, c, n), n, { type: "add", id: "o2", label: "", status: "enviando", ...alta }, true, at);
  ok(
    A.worksOn(
      y,
      n,
      y.stops.find((s) => s.docs[0].invoiceRef === "F-X1"),
      persona,
    ),
    "y lo que creó también",
  );
  const suelta = S.mobileStop(d, c, { client: "Sin jornada", invoiceRef: "F-X2", by: persona, lines: [] }, at);
  ok(A.isUnassigned(d, c, suelta.stop), "quien no tiene jornada crea trabajo pendiente de asignar");
}
/* Trabajo atrasado y de otros días. */
ok(
  A.isDue(HOY, HOY, "2026-03-08", true) && !A.isDue(HOY, HOY, "2026-03-08", false) && !A.isDue(HOY, MANANA, HOY, true),
  "lo atrasado sigue hoy",
);
ok(
  A.dayOptions(HOY, MANANA, ["2026-03-20", HOY])
    .map((x) => x.id)
    .join() === [HOY, MANANA, "2026-03-20"].join(),
  "días con trabajo",
);

/* ---------- Recogidas ---------- */
{
  const base = { ...clone(P.defaultConfig), shared: con(RUTA, P.defaultConfig.shared) };
  const d = PS.createPickupSeed(HOY, base);
  const vistas = (x, c) =>
    x.visits
      .filter((v) => v.status === "prevista" && PL.visitGroup(x, c, v))
      .map((v) => [v.id, x.deliveries.workers.filter((w) => PL.worksOnVisit(x, c, v, w.id)).length]);
  for (const dims of combinaciones.filter((_, i) => i % 9 === 0)) {
    const c = { ...base, shared: con(dims, base.shared) };
    const x = PP.reconfigure(d, base, c);
    ok(x.visits.length === d.visits.length && json(x.orders) === json(d.orders), `[${dims}] recogidas: nada se pierde`);
    const nadie = vistas(x, c).filter(([, n]) => !n);
    ok(!nadie.length, `[${dims}] visitas que nadie ve: ${nadie.map(([v]) => v)}`);
    const autores = d.orders.flatMap((o) => PL.allRecords(o));
    ok(
      autores.every((a) => PL.worksOnVisit(x, c, PL.visitById(x, a.visitId), a.by)),
      `[${dims}] el historial sigue en el móvil de quien lo hizo`,
    );
    const y = PP.reconfigure(x, c, base);
    ok(
      json(y.visits.map((v) => PL.visitMembers(y, base, v))) === json(d.visits.map((v) => PL.visitMembers(d, base, v))),
      `[${dims}] recogidas: al volver, las mismas personas`,
    );
  }
  // Cambio diario y después otra forma de organizarse: entrega y visita siguen juntas, con las mismas personas.
  for (let vez = 0; vez < 60; vez++) {
    const formas = [RUTA, ["vehiculo", "conductor", "ayudante"], ["conductor", "ayudante"]].map((x) => ({
      ...base,
      shared: con(x, base.shared),
    }));
    let c = base,
      x = d;
    for (let paso = 0; paso < 6; paso++) {
      const u = c.shared.assignBy;
      if (azar(2)) {
        const n = uno(formas),
          quien = json(x.visits.map((v) => PL.visitMembers(x, c, v)));
        x = PP.reconfigure(x, c, n);
        c = n;
        ok(
          json(x.visits.map((v) => PL.visitMembers(x, c, v))) === quien,
          `recogidas ${vez}.${paso}: ${u}→${c.shared.assignBy} mantiene a las personas`,
        );
      } else {
        const g = uno(x.deliveries.groups[u]),
          otro = uno(x.deliveries.workers).id;
        x = PP.changeCrews(x, c, (y) =>
          A.updateCrew(y, c.shared, g.id, { ...A.storedCrew(c.shared, g), members: [g.members[0], otro === g.members[0] ? "" : otro] }, at),
        );
        const v = uno(x.visits.filter((w) => w.status === "prevista"));
        if (azar(2)) x = PP.moveVisits(x, c, v.assigned[u], uno(x.deliveries.groups[u]).id, at, undefined, v.id);
      }
      ok(
        x.visits.every(
          (v) =>
            v.status !== "prevista" ||
            !v.stopId ||
            x.deliveries.stops.find((s) => s.id === v.stopId).assigned[c.shared.assignBy] === v.assigned[c.shared.assignBy],
        ),
        `recogidas ${vez}.${paso}: visita y entrega con la misma jornada`,
      );
    }
  }
  // Lo ya hecho no cuenta como pendiente ni cambia de manos al pasar el trabajo.
  {
    const today = d.today,
      u = base.shared.assignBy,
      y = structuredClone(d),
      g = y.deliveries.groups[u];
    const v = PP.openVisits(y, base, g[0].id, today).find((w) => w.stopId);
    const s = y.deliveries.stops.find((w) => w.id === v.stopId);
    y.orders.forEach((o) => o.task?.visitId === v.id && (o.task = undefined));
    s.docs.forEach((doc) => (s.resolutions[doc.id] = { outcome: "completa", lines: [] }));
    ok(!PP.openVisits(y, base, g[0].id, today).some((w) => w.id === v.id), "una visita con todo registrado no está por hacer");
    const z = PP.moveVisits(y, base, g[0].id, g[1].id, at, today);
    ok(
      z.visits.find((w) => w.id === v.id).assigned[u] === g[0].id && PP.openVisits(z, base, g[0].id, today).length === 0,
      "se pasa lo pendiente y no lo hecho",
    );
  }
  // Al juntar jornadas de una persona en rutas con ayudante, nadie queda en dos sitios a la vez.
  for (const t of P.templates) {
    const c = { ...structuredClone(t.config), shared: con(["trabajador"], t.config.shared) };
    const n = { ...c, shared: con(["ruta", "vehiculo", "conductor", "ayudante"], c.shared) };
    const x = PP.reconfigure(PS.createPickupSeed(d.today, c), c, n);
    const enRuta = x.deliveries.groups.ruta.flatMap((g) => A.storedCrew(n.shared, g).members.filter(Boolean));
    ok(new Set(enRuta).size === enRuta.length, `${t.id}: personas repetidas al reorganizar ${enRuta}`);
  }
  // Funcionalidades: lo que existe se conserva; solo empieza vacío lo que nunca se eligió.
  for (const modules of [
    { entregas: true, recogidas: false },
    { entregas: false, recogidas: true },
  ]) {
    const c = { ...base, modules };
    ok(json(PP.reconfigure(d, base, c)) === json(d), "desactivar una funcionalidad no toca los datos");
    const x = PS.createPickupSeed(HOY, c);
    ok(
      modules.recogidas
        ? !x.deliveries.stops.length && x.orders.length > 0 && x.visits.every((v) => PP.visitOrders(x, v.id).length)
        : !x.orders.length && x.deliveries.stops.length > 0,
      "la empresa empieza con lo elegido",
    );
    ok(
      x.visits.every((v) => !v.stopId || x.deliveries.stops.some((s) => s.id === v.stopId)),
      "sin visitas huérfanas",
    );
  }
  // Una entrega que nadie atendió vuelve a tener visita al cambiarle la fecha.
  const luego = PP.skipDays(d, base, 1, at);
  const perdida = luego.deliveries.stops.find((s) => s.date === HOY && !Object.keys(s.resolutions).length);
  const shop = luego.deliveries.establishments.find((e) => e.id === perdida.establishmentId);
  const nueva = PP.withDeliveries(
    luego,
    base,
    S.updateStop(luego.deliveries, base.shared, perdida.id, { ...shop, date: MANANA, groupId: perdida.assigned.ruta }, at),
    at,
  );
  ok(
    nueva.visits.filter((v) => v.stopId === perdida.id && v.status === "prevista" && v.date === MANANA).length === 1,
    "la entrega reprogramada vuelve al móvil una sola vez",
  );
  ok(json(PP.withDeliveries(nueva, base, nueva.deliveries, at).visits) === json(nueva.visits), "y no se repite");
  // Una factura repetida desde el móvil no crea una visita fantasma.
  const ref = d.deliveries.stops[0].docs[0].invoiceRef;
  const op = {
    type: "add",
    id: "x",
    label: "",
    status: "enviando",
    ...S.mobileStop(d.deliveries, base.shared, { client: "Otro", invoiceRef: ref, by: "w1", lines: [] }, at),
  };
  const z = PV.applyPickup(d, base, { type: "entrega", id: "y", label: "", status: "enviando", op }, true, at);
  ok(z.visits.length === d.visits.length, "factura repetida sin visita fantasma");
}
fin();
