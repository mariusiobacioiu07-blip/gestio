// Asignaciones: configuración permanente, reparto de cada día y móvil de la persona, por separado.
const { contador, cargarLogica } = require("./apoyo");
const cargar = cargarLogica("pickups", ["features/deliveries/presets.ts"]);
const A = cargar("deliveries/assign"),
  D = cargar("deliveries/config"),
  S = cargar("deliveries/service"),
  L = cargar("deliveries/logic"),
  H = cargar("deliveries/presets");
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
/** Todo lo que no puede cambiar solo: jornada, personas en su orden, vehículo, turno y punto de salida. */
const como = (d, c, x) => {
  const g = A.itemJornada(d, c, x);
  return g ? [g.name, g.members, g.vehicleId, g.shift, g.warehouseId, g.branchId, g.carrierId] : "sin asignar";
};
const reparto = (d, c) => json(d.stops.map((s) => [s.id, s.date, s.order, como(d, c, s)]));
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
  // Habituales: se guardan aparte de los datos.
  const guardada = A.makePreset(d, c, " Sábados ", "h1", HOY);
  const cambiada = A.updateCrew(d, c, g.id, nuevo, at, HOY);
  const vuelta = A.applyPreset(cambiada, c, guardada, at, HOY);
  ok(
    json(A.jornada(vuelta, c, g.id, HOY).members) === json(A.jornada(d, c, g.id, HOY).members),
    "la asignación habitual recupera el reparto",
  );
  const sinNotas = (x) => json(x.stops.map(({ history: _, ...o }) => o));
  ok(sinNotas(vuelta) === sinNotas(d), "aplicarla no toca operaciones ni documentos");
  const v = con(["vehiculo", "conductor"]);
  ok(A.applyPreset(vuelta, v, guardada, at) === vuelta, "la habitual no se aplica en otra forma de organizarse");
  const lista = A.addPreset([], guardada);
  ok(lista.length === 1 && A.addPreset(lista, A.makePreset(d, c, "sábados", "h2")).length === 1, "el mismo nombre sustituye a la anterior");
  ok(A.addPreset(lista, A.makePreset(d, v, "Sábados", "h3")).length === 2, "salvo que sea de otra forma de organizarse");
  ok(A.addPreset(lista, A.makePreset(d, c, "  ", "h4")) === lista, "sin nombre no se guarda");
  // Sobreviven a la recarga: se escriben, se leen y sirven sobre datos recién creados.
  const leida = H.parsePresets(H.serializePresets(lista));
  ok(require("node:util").isDeepStrictEqual(leida, lista), "guardar y leer devuelve lo mismo");
  ok(
    json(A.jornada(A.applyPreset(A.updateCrew(cargarDatos(c), c, g.id, nuevo, at, HOY), c, leida[0], at, HOY), c, g.id, HOY).members) ===
      json(base.members),
    "una habitual leída se puede usar tras recargar",
  );
  const mala = clone(guardada);
  mala.groups[g.id] = { ...mala.groups[g.id], members: ["borrado", ayudante], vehicleId: "no-existe" };
  const usada = A.applyPreset(d, c, mala, at, HOY);
  ok(!json(A.jornada(usada, c, g.id, HOY)).match(/borrado|no-existe/), "no recupera personas ni vehículos que ya no existen");
  for (const raro of [
    null,
    "",
    "{",
    "[]",
    "null",
    '{"version":2,"list":[]}',
    '{"version":1,"list":[null,3,{"id":"a"},{"id":"a","name":"b","unit":"otra"}]}',
  ])
    ok(json(H.parsePresets(raro)) === "[]", `dato guardado estropeado: ${raro}`);
  ok(
    json(
      H.parsePresets('{"version":1,"list":[{"id":"a","name":"b","unit":"ruta","groups":{"rt1":{"members":"x","shift":"noche"}}}]}')[0]
        .groups.rt1,
    ) === '{"members":[]}',
    "lo que no se reconoce de una jornada se ignora",
  );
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
ok(combinaciones.length === 3840, `combinaciones con personas: ${combinaciones.length}`);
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
  const antes = reparto(d, c);
  for (const dims of combinaciones) {
    const n = con(dims);
    const x = A.reconfigure(d, c, n);
    const hecha = x.stops.find((s) => s.id === stop.id);
    const falla = (m) => `[${dims}] ${m}`;
    ok(reparto(x, n) === antes, falla("cada operación conserva persona, vehículo, ruta, día y orden"));
    ok(
      json(x.stops.map(({ org: _, ...s }) => s)) === json(d.stops) && json(x.groups) === json(d.groups) && json(x.sends) === json(d.sends),
      falla("no se toca nada más: ni documentos, ni historial, ni jornadas"),
    );
    ok(A.worksOn(x, n, hecha, autor) && A.worksOn(x, n, hecha, companero), falla("quien la hizo la sigue viendo"));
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
    const vuelta = A.reconfigure(x, n, c);
    ok(json(vuelta) === json(d), falla("al volver, todo exactamente igual"));
    // Lo nuevo sigue la organización nueva.
    const grupo = x.groups[n.assignBy][0];
    const alta = S.addDeliveries(
      x,
      n,
      [
        {
          client: x.establishments[5].name,
          address: x.establishments[5].address,
          invoiceRef: "F-NUEVA",
          date: HOY,
          groupId: grupo.id,
          lines: [{ name: "Caja", qty: 1, price: 0 }],
        },
      ],
      at,
      "Alta",
    );
    const nueva = alta.data.stops.find((s) => s.docs.some((k) => k.invoiceRef === "F-NUEVA"));
    ok(
      nueva && (d.stops.some((s) => s.id === nueva.id) || (!nueva.org && nueva.assigned[n.assignBy] === grupo.id)),
      falla("lo nuevo usa la organización nueva"),
    );
    ok(
      reparto({ ...alta.data, stops: alta.data.stops.filter((s) => d.stops.some((k) => k.id === s.id)) }, n) === antes,
      falla("y crear algo no mueve lo anterior"),
    );
  }
}
/* Quitar los ayudantes y cambiar después el vehículo de una ruta no hace desaparecer al ayudante de lo que ya lo tenía. */
{
  const c = con(RUTA),
    n = con(["ruta", "vehiculo", "conductor"]),
    d = A.reconfigure(cargarDatos(c), c, n);
  const s = pendientes(d).find((k) => k.org && A.itemJornada(d, n, k).members.length === 2);
  const [conductor, ayudante] = A.itemJornada(d, n, s).members;
  const g = d.groups.ruta.find((k) => k.id === s.assigned.ruta);
  const x = A.updateCrew(d, n, g.id, { ...A.storedCrew(n, g), zones: ["Centro"] }, at);
  ok(json(A.itemJornada(x, n, s).members) === json([conductor, ayudante]), "el ayudante sigue en lo que ya tenía");
}
/* Activar zonas y la asignación automática son cosas distintas, y ninguna mueve lo asignado. */
for (const partida of [RUTA, ["conductor", "vehiculo"], ["trabajador"], ["equipo"]]) {
  const c = con(partida),
    d = cargarDatos(c),
    z = con([...partida, "zona"]);
  const x = A.reconfigure(d, c, z);
  ok(reparto(x, z) === reparto(d, c), `[${partida}] activar zonas no reasigna`);
  const auto = { ...z, autoAssign: true };
  const y = A.reconfigure(x, z, auto);
  ok(json(y) === json(x), `[${partida}] activar la asignación automática no toca lo que hay`);
  const res = S.autoAssign(y, z.assignBy, at, z);
  const yaTenia = d.stops.filter((s) => !A.isUnassigned(d, c, s)).map((s) => s.id);
  ok(
    yaTenia.every(
      (id) =>
        json(
          como(
            res.data,
            z,
            res.data.stops.find((s) => s.id === id),
          ),
        ) ===
        json(
          como(
            d,
            c,
            d.stops.find((s) => s.id === id),
          ),
        ),
    ),
    `[${partida}] asignar pendientes por zona solo afecta a lo que no tenía a nadie`,
  );
}
/* Reorganizar lo existente: solo con una acción aparte, solo lo elegido y tal como se ha enseñado. */
{
  const zonaDe = (d, s) => d.establishments.find((e) => e.id === s.establishmentId).zone;
  for (const [de, a] of [
    [RUTA, ["vehiculo", "conductor", "ayudante"]],
    [RUTA, ["zona", "conductor"]],
    [["conductor", "vehiculo"], RUTA],
    [["trabajador"], RUTA],
    [RUTA, [...RUTA, "zona"]],
    [["equipo"], ["trabajador"]],
  ])
    for (const by of ["personas", "zona"]) {
      const c = con(de),
        n = con(a),
        d = cargarDatos(c),
        x = A.reconfigure(d, c, n),
        copia = json(x);
      const items = pendientes(x).filter((s) => !A.isUnassigned(x, n, s));
      const plan = items
        .map((s) => ({ id: s.id, groupId: A.suggestGroup(x, n, s, zonaDe(x, s), by) }))
        .filter((m) =>
          A.wouldMove(
            n,
            x.stops.find((s) => s.id === m.id),
            m.groupId,
          ),
        );
      const t = `[${de}→${a}, ${by}]`;
      ok(json(x) === copia, `${t} la vista previa no cambia nada`);
      ok(A.reorganize(x, n, [], at) === x, `${t} sin elegir nada no cambia nada`);
      if (by === "zona" && a.includes("zona"))
        ok(
          plan.every((m) =>
            x.groups[n.assignBy]
              .find((g) => g.id === m.groupId)
              .zones?.includes(
                zonaDe(
                  x,
                  x.stops.find((s) => s.id === m.id),
                ),
              ),
          ),
          `${t} propone a quien cubre la zona`,
        );
      const mitad = plan.filter((_, i) => i % 2 === 0);
      const y = A.reorganize(x, n, mitad, at);
      for (const s of x.stops) {
        const m = mitad.find((k) => k.id === s.id),
          despues = y.stops.find((k) => k.id === s.id);
        if (!m) ok(json(despues) === json(s), `${t} ${s.id} no elegida, no cambia`);
        else {
          ok(
            json(como(y, n, despues)) === json(como(x, n, { ...s, org: undefined, assigned: { [n.assignBy]: m.groupId } })),
            `${t} ${s.id} queda como se enseñó`,
          );
          ok(
            json(despues.docs) === json(s.docs) && despues.history.length === s.history.length + 1,
            `${t} ${s.id} conserva documentos y deja constancia`,
          );
        }
      }
      ok(!mitad.length || y.log.length === x.log.length + 1, `${t} queda en el registro`);
    }
  // Lo terminado y lo inexistente no se reorganizan.
  const c = con(RUTA),
    n = con(["trabajador"]),
    s = pendientes(cargarDatos(c)).find((k) => k.assigned.ruta && !Object.keys(k.resolutions).length),
    d = A.reconfigure(resolver(cargarDatos(c), c, s, "w1"), c, n);
  ok(
    A.reorganize(
      d,
      n,
      [
        { id: s.id, groupId: d.groups.trabajador[0].id },
        { id: "nada", groupId: "nada" },
      ],
      at,
    ) === d,
    "lo terminado no se reorganiza",
  );
}
/* El trabajo que sigue con la organización anterior se puede cambiar a mano, uno a uno. */
{
  const c = con(RUTA),
    n = con(["trabajador"]),
    d = A.reconfigure(cargarDatos(c), c, n),
    s = pendientes(d).find((k) => k.org);
  const e = d.establishments.find((k) => k.id === s.establishmentId);
  const igual = S.updateStop(d, n, s.id, { date: MANANA, groupId: S.keepGroup, phone: "600", address: e.address, notes: "" }, at);
  const mismo = igual.stops.find((k) => k.id === s.id);
  ok(
    json(como(igual, n, mismo)) === json(como(d, n, { ...s, date: MANANA })) && mismo.date === MANANA,
    "cambiar la fecha o el teléfono no reasigna",
  );
  const otro = S.updateStop(
    d,
    n,
    s.id,
    { date: s.date, groupId: d.groups.trabajador[2].id, phone: "", address: e.address, notes: "" },
    at,
  ).stops.find((k) => k.id === s.id);
  ok(!otro.org && otro.assigned.trabajador === d.groups.trabajador[2].id, "elegir a otra persona sí la reasigna");
}
/* Encadenando cambios de configuración y del día, un cambio de configuración nunca mueve a nadie. */
{
  const formas = [
    RUTA,
    ["ruta", "conductor"],
    ["vehiculo", "conductor", "ayudante"],
    ["trabajador"],
    ["zona", "equipo"],
    [...RUTA, "zona", "fecha", "turno"],
  ].map((x) => con(x));
  for (let vez = 0; vez < 150; vez++) {
    let c = uno(formas),
      d = cargarDatos(c);
    for (let paso = 0; paso < 8; paso++) {
      const u = c.assignBy;
      const antes = reparto(d, c);
      if (azar(2)) {
        const n = uno(formas);
        d = A.reconfigure(d, c, n);
        c = n;
        ok(reparto(d, c) === antes, `vez ${vez}.${paso}: ${u}→${c.assignBy} mantiene personas, vehículo y ruta`);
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
    A.reconfigure(d, c, n),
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
  const y = L.applyOperation(A.reconfigure(d, c, n), n, { type: "add", id: "o2", label: "", status: "enviando", ...alta }, true, at);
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
  const visitas = (x, c) => json(x.visits.map((v) => [v.id, v.date, v.status, como(x.deliveries, c.shared, v)]));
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
    ok(visitas(x, c) === visitas(d, base), `[${dims}] recogidas: personas, vehículo y ruta intactos`);
    ok(reparto(x.deliveries, c.shared) === reparto(d.deliveries, base.shared), `[${dims}] y sus entregas también`);
    ok(json(PP.reconfigure(x, c, base)) === json(d), `[${dims}] recogidas: al volver, todo igual`);
  }
  // Cambio diario y después otra forma de organizarse: entrega y visita siguen juntas, con las mismas personas.
  for (let vez = 0; vez < 60; vez++) {
    const formas = [RUTA, ["ruta", "conductor"], ["vehiculo", "conductor", "ayudante"], ["trabajador"], [...RUTA, "zona"]].map((x) => ({
      ...base,
      shared: con(x, base.shared),
    }));
    let c = base,
      x = d;
    for (let paso = 0; paso < 6; paso++) {
      const u = c.shared.assignBy;
      if (azar(2)) {
        const n = uno(formas),
          quien = visitas(x, c);
        x = PP.reconfigure(x, c, n);
        c = n;
        ok(visitas(x, c) === quien, `recogidas ${vez}.${paso}: ${u}→${c.shared.assignBy} mantiene personas, vehículo y ruta`);
      } else {
        const g = uno(x.deliveries.groups[u]),
          otro = uno(x.deliveries.workers).id;
        x = PP.changeCrews(x, (y) =>
          A.updateCrew(y, c.shared, g.id, { ...A.storedCrew(c.shared, g), members: [g.members[0], otro === g.members[0] ? "" : otro] }, at),
        );
        const v = uno(x.visits.filter((w) => w.status === "prevista"));
        if (azar(4) === 0) {
          const plan = PP.assignedVisits(x, c)
            .map((w) => ({ id: w.id, groupId: uno(x.deliveries.groups[u]).id }))
            .filter(() => azar(2));
          const resto = (y) => json(y.visits.filter((w) => !plan.some((m) => m.id === w.id)));
          const y = PP.reorganizeVisits(x, c, plan, at);
          ok(resto(y) === resto(x), `recogidas ${vez}.${paso}: reorganizar no toca lo no elegido`);
          ok(
            plan.every((m) => {
              const w = PL.visitById(y, m.id);
              return !w.org && w.assigned[u] === m.groupId;
            }),
            `recogidas ${vez}.${paso}: y deja lo elegido donde se dijo`,
          );
          x = y;
        } else if (azar(2)) x = PP.moveVisits(x, c, v.assigned[u], uno(x.deliveries.groups[u]).id, at, undefined, v.id);
      }
      ok(
        x.visits.every(
          (v) =>
            v.status !== "prevista" ||
            !v.stopId ||
            json(
              como(
                x.deliveries,
                c.shared,
                x.deliveries.stops.find((s) => s.id === v.stopId),
              ),
            ) === json(como(x.deliveries, c.shared, v)),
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
  // Reorganizar visitas lleva también su entrega, y una factura nueva no cambia de manos la visita que ya estaba.
  {
    const n = { ...base, shared: con(["trabajador"], base.shared) },
      x = PP.reconfigure(d, base, n);
    const v = PP.assignedVisits(x, n).find((w) => w.stopId),
      destino = x.deliveries.groups.trabajador[3].id;
    const y = PP.reorganizeVisits(x, n, [{ id: v.id, groupId: destino }], at);
    const s = y.deliveries.stops.find((w) => w.id === v.stopId);
    ok(
      !s.org && s.assigned.trabajador === destino && PL.visitById(y, v.id).assigned.trabajador === destino,
      "visita y entrega se reorganizan juntas",
    );
    const tienda = x.deliveries.establishments.find((e) => e.id === v.shopId);
    const alta = S.addDeliveries(
      x.deliveries,
      n.shared,
      [
        {
          client: tienda.name,
          address: tienda.address,
          invoiceRef: "F-MAS",
          date: v.date,
          groupId: destino,
          lines: [{ name: "Caja", qty: 1, price: 0 }],
        },
      ],
      at,
      "Alta",
    );
    const z = PP.withDeliveries(x, n, alta.data, at);
    ok(
      json(como(z.deliveries, n.shared, PL.visitById(z, v.id))) === json(como(d.deliveries, base.shared, PL.visitById(d, v.id))),
      "añadir una factura no cambia de manos la visita",
    );
    ok(PP.reorganizeVisits(x, n, [], at) === x, "cancelar no cambia nada");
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
/* ---------- Transportistas subcontratados ---------- */
{
  const base = con(["ruta", "conductor", "transportista", "fecha"]);
  const d = cargarDatos(base);
  ok(
    d.carriers.length > 1 && d.groups.ruta.some((g) => g.carrierId) && d.groups.ruta.some((g) => !g.carrierId),
    "conviven equipo propio y externo",
  );
  const ajena = d.groups.ruta.find((g) => g.carrierId),
    propia = d.groups.ruta.find((g) => !g.carrierId);
  const nombre = d.carriers.find((c) => c.id === ajena.carrierId).name;
  ok(
    A.details(d, A.jornada(d, base, ajena.id)).some((x) => x.dim === "transportista" && x.value === nombre),
    "la jornada dice quién la hace",
  );
  // Desactivar la opción no cambia lo ya asignado; volver a activarla lo conserva.
  const sin = A.setAssign(clone(base), ["ruta", "conductor", "fecha"]);
  const x = A.reconfigure(d, base, sin);
  ok(reparto(x, base) === reparto(d, base), "desactivar transportistas no cambia de manos nada");
  // Un cambio en la jornada queda en el historial y no mueve entregas.
  const cambiado = A.updateCrew(d, base, propia.id, { ...A.storedCrew(base, propia, HOY), carrierId: "tr2" }, at, HOY);
  ok(
    cambiado.stops.every((s, n) => s.assigned.ruta === d.stops[n].assigned.ruta),
    "cambiar de transportista no mueve entregas",
  );
  ok(
    A.jornada(cambiado, base, propia.id, HOY).carrierId === "tr2" && !A.jornada(cambiado, base, propia.id, MANANA).carrierId,
    "solo por un día",
  );
  ok(json(cambiado).includes("equipo propio") && json(cambiado).includes("Autónomo de ejemplo"), "queda en el historial");
}
/* ---------- Trabajo solo ---------- */
{
  const solo = { ...con(["trabajador"]), solo: true };
  const d = cargarDatos(solo);
  const [yo] = d.groups.trabajador;
  ok(d.stops.length > 5 && d.stops.every((s) => s.assigned.trabajador === yo.id), "todo es suyo");
  ok(
    A.shownGroups(d, solo, () => false).length === 1 && A.shownWorkers(d, solo, d.stops, () => false).length === 1,
    "una jornada y un móvil",
  );
  const conRecogidas = PS.createPickupSeed(HOY, { ...clone(P.defaultConfig), shared: solo });
  ok(
    conRecogidas.orders.some((o) => o.attempts.length) && conRecogidas.orders.every((o) => o.attempts.every((x) => x.by === yo.members[0])),
    "sin historial de otras personas en los ejemplos",
  );
  const alta = {
    client: "Bar Sol",
    invoiceRef: "Z-1",
    lines: [{ name: "Caja", qty: 1, price: 0 }],
    address: "",
    phone: "",
    notes: "",
    date: HOY,
  };
  const nueva = S.addDeliveries(d, solo, [alta], at, "Alta").data;
  ok(
    nueva.stops.length === d.stops.length + 1 && nueva.stops.every((s) => s.assigned.trabajador === yo.id),
    "lo nuevo también, sin elegir",
  );
  // Marcarlo cuando ya hay trabajo de otras personas ni lo mueve ni lo esconde.
  const equipo = con(["trabajador"]);
  const antes = cargarDatos(equipo);
  const luego = A.reconfigure(antes, equipo, solo);
  ok(reparto(luego, solo) === reparto(antes, equipo), "marcar «Trabajo solo» no reasigna nada");
  const ocupados = new Set(luego.stops.map((s) => s.assigned.trabajador).filter(Boolean));
  const visibles = A.shownGroups(luego, solo, (id) => ocupados.has(id)).map((g) => g.id);
  ok(ocupados.size > 1 && [...ocupados].every((id) => visibles.includes(id)), "lo que tiene trabajo se sigue viendo");
  ok(A.shownWorkers(luego, solo, luego.stops, () => false).length > 1, "y su móvil también");
  // Crecer: cualquier forma de organizarse que pida equipo lo desactiva; el resto no.
  ok(
    !A.setAssign(clone(solo), ["trabajador", "vehiculo"]).solo && A.setAssign(clone(solo), ["trabajador", "turno"]).solo,
    "deja de estar solo al sumar vehículos",
  );
  const crece = A.setAssign(clone(solo), ["ruta", "conductor"]);
  ok(reparto(A.reconfigure(d, solo, crece), crece) === reparto(d, solo), "contratar a alguien no cambia de manos lo pendiente");
}
fin();
