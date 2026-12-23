// Catálogo de opciones: explicaciones, comportamiento, dependencias, recomendaciones, resumen, cambios y guardado.
const { contador, cargarLogica } = require("./apoyo");
const cargar = cargarLogica("catalog");
const C = cargar("catalog"),
  R = cargar("recommend"),
  S = cargar("summary"),
  X = cargar("changes"),
  G = cargar("storage");
const P = cargar("pickups/config"),
  D = cargar("deliveries/config"),
  A = cargar("deliveries/assign");
const { ok, fin } = contador();
/** Muestra solo el punto en el que dos valores empiezan a ser distintos. */
const distinto = (a, b) => {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return `…${a.slice(Math.max(0, i - 60), i + 60)} ≠ …${b.slice(Math.max(0, i - 60), i + 60)}`;
};
const claves = (x) =>
  Array.isArray(x)
    ? x.map(claves)
    : x && typeof x === "object"
      ? Object.fromEntries(
          Object.keys(x)
            .sort()
            .map((k) => [k, claves(x[k])]),
        )
      : x;
const igual = (x, y, m) => {
  const a = claves(x),
    b = claves(y);
  return ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${distinto(JSON.stringify(a) ?? "", JSON.stringify(b) ?? "")}`);
};
const clone = structuredClone;
const plantillas = P.templates.map((t) => t.config);

/* ---------- Ninguna opción sin explicación ---------- */
const palabras = (t) => t.trim().split(/\s+/).length;
const sinTildes = (t) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
igual(new Set(C.options.map((o) => o.id)).size, C.options.length, "Identificadores únicos");
const breves = new Map();
for (const o of C.options) {
  for (const campo of ["short", "long", "benefit", "who", "staff", "example"]) ok(o.text?.[campo]?.trim(), `${o.id}: falta ${campo}`);
  ok(o.text.short.startsWith("Permite "), `${o.id}: la explicación no dice qué capacidad obtiene la empresa`);
  ok(palabras(o.text.short) >= 7 && palabras(o.text.short) <= 26, `${o.id}: explicación de ${palabras(o.text.short)} palabras`);
  ok(
    !/\b(pulsa|haz clic|marca la casilla|API REST|JSON|endpoint)\b/i.test(o.text.short),
    `${o.id}: la explicación es una instrucción o un tecnicismo`,
  );
  ok(!breves.has(o.text.short), `${o.id}: repite la explicación de ${breves.get(o.text.short)}`);
  breves.set(o.text.short, o.id);
  ok(sinTildes(o.text.short) !== sinTildes(o.name), `${o.id}: repite el nombre`);
  ok(o.effect.trim() && o.question.trim() && o.name.trim(), `${o.id}: sin comportamiento descrito`);
  ok(
    C.groups.some((g) => g.id === o.group),
    `${o.id}: apartado inexistente`,
  );
}
for (const p of C.rulePieces) ok(p.text?.short?.startsWith("Permite ") && p.text.example, `${p.module}.${p.kind}.${p.id}: sin explicación`);
for (const p of C.planned) ok(p.short.startsWith("Permitirá "), `${p.name}: debe presentarse como futuro`);
igual(C.planned.length + 2, 18, "Dieciocho funcionalidades");
for (const g of C.groups)
  ok(g.title && g.intro && g.choosing && g.impact.workers && g.impact.active && g.impact.future, `${g.id}: apartado incompleto`);
// Los textos pedidos, al pie de la letra.
const literales = {
  "control.producto": "Permite controlar por separado cada producto incluido en una entrega o recogida.",
  "control.cantidades": "Permite conocer cuántas unidades de cada producto se han entregado, recogido, rechazado o quedado pendientes.",
  "control.serie": "Permite identificar y realizar el seguimiento individual de cada unidad mediante su número de serie.",
  "control.visual": "Permite que los trabajadores verifiquen los productos sin necesidad de introducir códigos manualmente.",
  "control.estado": "Permite registrar y controlar daños, desperfectos y condiciones de los productos durante las operaciones.",
  "control.barras": "Permite identificar y comprobar los productos mediante el escaneo de sus códigos de barras.",
  "control.conjunta":
    "Permite agilizar las operaciones confirmando varios productos o documentos mediante una sola acción cuando corresponda.",
  "entrada.manual": "Permite a la empresa registrar directamente sus operaciones desde el panel de administración.",
  "entrada.pdf": "Permite incorporar información procedente de documentos PDF, como facturas, albaranes y hojas de ruta.",
  "entrada.excel": "Permite incorporar operaciones utilizando las hojas de cálculo que ya utiliza la empresa.",
  "entrada.csv": "Permite importar archivos de datos generados por otros programas de gestión.",
  "entrada.masiva": "Permite procesar múltiples archivos y operaciones simultáneamente.",
  "entrada.foto": "Permite registrar información a partir de fotografías de documentos físicos.",
  "entrada.correo": "Permite incorporar documentación recibida mediante una dirección de correo electrónico configurada.",
  "entrada.erp": "Permite conectar Gestio con el programa de gestión que utiliza actualmente la empresa.",
  "entrada.api": "Permite que otras aplicaciones intercambien información automáticamente con Gestio.",
};
for (const [id, texto] of Object.entries(literales)) igual(C.optionById(id).text.short, texto, id);

/* ---------- Todos los ajustes están en el catálogo ---------- */
const ids = new Set(C.options.map((o) => o.id));
const cubre = (prefijo, lista, omitir = []) =>
  lista.forEach((x) => omitir.includes(x.id) || ok(ids.has(`${prefijo}.${x.id}`), `Falta ${prefijo}.${x.id}`));
cubre("entrada", D.introMethods);
cubre("control", D.confirmLevels);
cubre("control", D.controlDetails);
cubre("prueba", D.requirements);
cubre("destino", D.destinations);
cubre("carpeta", D.fileKeys);
cubre("condicion", P.profiles);
cubre("condicion", P.baseChecks);
cubre("condicion", P.breachModes);
cubre("justificante", P.proofs);
cubre("copia", P.receiptChannels);
cubre("imprevistas", P.unplannedModes);
A.dims.forEach((d) => ok(ids.has(`asignacion.${d}`), `Falta asignacion.${d}`));
for (const [modulo, M] of [
  ["entregas", D],
  ["recogidas", P],
])
  for (const [kind, lista] of [
    ["suceso", M.triggers],
    ["condicion", M.conditions],
    ["accion", M.actions],
  ])
    for (const x of lista) ok(S.pieceText(modulo, kind, x.id), `Falta la explicación de ${modulo}.${kind}.${x.id}`);

/* ---------- Cada opción tiene comportamiento: leer y escribir cambia la configuración ---------- */
for (const base of plantillas) {
  for (const o of C.options) {
    if (o.kind === "lista") {
      ok(typeof o.read(base) === "string", `${o.id}: lista ilegible`);
      continue;
    }
    for (const s of o.scopes ?? [undefined]) {
      const valores =
        o.kind === "nivel" ? o.levels.map((l) => l.id) : o.kind === "numero" ? [0, 7] : o.kind === "una" ? [true] : [true, false];
      for (const v of valores) {
        const antes = JSON.stringify(base);
        const c = o.write(base, v, s?.id);
        igual(o.read(c, s?.id), v, `${o.id} (${base.template}) no conserva ${v}`);
        igual(JSON.stringify(base), antes, `${o.id}: ha modificado la configuración de partida`);
        // Ninguna opción cambia otra en silencio: solo la actividad de recogida, que lo anuncia.
        const otros = X.sideEffects(o, base, c);
        if (
          ![
            "condicion.reparto",
            "condicion.electro",
            "condicion.paqueteria",
            "condicion.muebles",
            "condicion.reparacion",
            "condicion.pales",
            "condicion.lavanderia",
          ].includes(o.id)
        )
          igual(
            otros.map((x) => x.id),
            [],
            `${o.id} cambia otras opciones`,
          );
      }
    }
  }
}
ok(
  X.sideEffects(C.optionById("condicion.paqueteria"), plantillas[1], C.optionById("condicion.paqueteria").write(plantillas[1], true)).some(
    (x) => x.id === "condicion.codigo",
  ),
  "El cambio de actividad se anuncia",
);

/* ---------- Selección múltiple y elección única ---------- */
for (const g of C.groups) {
  const multiples = C.options.filter((o) => o.group === g.id && o.kind === "varias");
  if (g.id === "funciones") continue;
  const todas = multiples.reduce((c, o) => o.write(c, true), clone(plantillas[0]));
  for (const o of multiples) ok(o.read(todas) === true, `${o.id}: no se puede combinar con las demás de ${g.title}`);
}
const unicas = [...new Set(C.options.filter((o) => o.kind === "una").map((o) => `${o.group}|${o.question}`))];
for (const clave of unicas) {
  const lista = C.options.filter((o) => o.kind === "una" && `${o.group}|${o.question}` === clave);
  ok(lista.length > 1, `${clave}: elección única con una sola opción`);
  for (const o of lista)
    igual(
      lista.filter((x) => x.read(o.write(plantillas[1], true))).map((x) => x.id),
      [o.id],
      `${clave}: solo una`,
    );
  for (const base of plantillas) igual(lista.filter((x) => x.read(base)).length, 1, `${clave}: siempre hay una elegida`);
}

/* ---------- Dependencias e incompatibilidades explicadas ---------- */
const opcion = C.optionById;
const poner = (c, id, v = true) => opcion(id).write(c, v);
const vacia = { ...clone(plantillas[0]), shared: A.setAssign(clone(plantillas[0].shared), ["trabajador"]) };
ok(opcion("asignacion.ayudante").blocked(vacia)?.includes("Conductores"), "Ayudante necesita conductor y lo explica");
ok(!opcion("asignacion.ayudante").blocked(poner(vacia, "asignacion.conductor")), "Con conductor se puede añadir ayudante");
const pareja = poner(poner(vacia, "asignacion.conductor"), "asignacion.ayudante");
ok(opcion("asignacion.conductor").blocked(pareja)?.includes("Ayudantes"), "No se quita el conductor si hay ayudante");
ok(opcion("asignacion.trabajador").blocked(vacia)?.includes("al menos"), "Siempre queda alguien que trabaje");
ok(!opcion("asignacion.trabajador").blocked(pareja), "Con conductor se puede quitar trabajador");
ok(
  opcion("control.serie").blocked(poner(vacia, "control.general"))?.includes("confirmación general"),
  "Sin productos no hay comprobaciones",
);
ok(
  opcion("imprevistas.almacen").blocked(poner(vacia, "imprevistas.prohibido")) &&
    !opcion("imprevistas.almacen").blocked(poner(vacia, "imprevistas.autorizacion")),
  "El almacén solo autoriza si hay autorización",
);
const solo = { ...vacia, modules: { entregas: true, recogidas: false } };
ok(opcion("funcion.entregas").blocked(solo) && !opcion("funcion.recogidas").blocked(solo), "Queda al menos una funcionalidad");
for (const o of C.options) for (const r of o.requires ?? []) ok(ids.has(r.id) && r.why, `${o.id}: dependencia ${r.id} sin explicar`);

/* ---------- Preguntas adaptadas ---------- */
const ver = (a) => R.visibleQuestions(a).map((q) => q.id);
ok(
  !ver({ gestionar: ["entregas"] }).includes("embalaje") && ver({ gestionar: ["recogidas"] }).includes("embalaje"),
  "Solo se pregunta por embalajes si hay recogidas",
);
ok(
  !ver({ trabajadores: ["1"] }).includes("dotacion") && ver({ trabajadores: ["2"], vehiculos: ["2"] }).includes("dotacion"),
  "Con una persona no se pregunta por ayudantes",
);
ok(
  !ver({ trabajadores: ["2"] }).includes("equipos") && ["3", "21", "100"].every((n) => ver({ trabajadores: [n] }).includes("equipos")),
  "Equipos solo con plantilla suficiente",
);
ok(
  !ver({ ahora: ["excel"], gestionar: ["entregas"] }).includes("fotosolo") &&
    ver({ ahora: ["whatsapp"], gestionar: ["entregas"] }).includes("fotosolo"),
  "Solo fotos si hay papel o WhatsApp",
);
igual(
  R.relevant({ trabajadores: ["1"], dotacion: ["2"], vehiculos: ["1"] }),
  { trabajadores: ["1"], vehiculos: ["1"] },
  "Las respuestas que ya no proceden no cuentan",
);
for (const q of R.accessQuestions) ok(q.why && q.options.length > 1, `${q.id}: sin motivo`);

/* ---------- Propuesta ---------- */
let azar = 7;
const dado = (n) => ((azar = (azar * 1103515245 + 12345) % 2147483648) >> 8) % n;
const responder = () => {
  const a = {};
  for (let i = 0; i < 3; i++)
    for (const q of R.visibleQuestions(a))
      if (!a[q.id])
        a[q.id] = q.multiple
          ? q.options
              .filter(() => dado(2))
              .map((x) => x.id)
              .concat(q.options[dado(q.options.length)].id)
              .reduce((l, x) => R.answer(q, l, x, true), []) // como en la pantalla: lo contradictorio se quita
          : [q.options[dado(q.options.length)].id];
  return a;
};
for (let i = 0; i < 400; i++) {
  const a = responder();
  const c = R.build(a),
    consejo = R.advise(a),
    activos = C.activeModules(c),
    m = `(caso ${i})`;
  igual(
    activos.length === 2 ? ["entregas", "recogidas"] : activos,
    ["entregas", "recogidas"].filter((x) => a.gestionar.includes(x) || a.gestionar.includes("ninguna")),
    `Funcionalidades ${m}`,
  );
  for (const o of C.options.filter((o) => C.applies(o.modules, activos))) {
    ok(consejo[o.id]?.why && ["recomendado", "general", "opcional", "despues"].includes(consejo[o.id].status), `${o.id}: sin consejo`);
    ok(
      !C.isOn(o, c) || o.kind === "lista" || ["recomendado", "general"].includes(consejo[o.id].status),
      `${o.id} se activa sin explicar por qué: ${m}`,
    );
    ok(!["recomendado", "general"].includes(consejo[o.id].status) || C.isOn(o, c), `${o.id} se recomienda pero no se activa: ${m}`);
  }
  for (const clave of unicas)
    igual(C.options.filter((o) => o.kind === "una" && `${o.group}|${o.question}` === clave && o.read(c)).length, 1, `${clave} ${m}`);
  ok(!c.shared.assign.includes("ayudante") || c.shared.assign.includes("conductor"), `Ayudante sin conductor ${m}`);
  ok(
    c.shared.assign.some((d) => A.peopleDims.includes(d)),
    `Sin personas ${m}`,
  );
  igual(G.parse(G.serialize({ answers: a, config: c, saved: [], done: true })).config, c, `Se pierde configuración al guardar ${m}`);
}
/* Ningún motivo da por hecho algo que la empresa no ha contestado. */
const personal =
  /\b(has (dicho|pedido|marcado)|quieres|necesitas|tienes|trabajas|trabajáis|recibes|preparas|exiges|te (organizas|basta|llegan)|van dos|va una|algunos días|tu equipo|ya trabaj|nadie los)\b/i;
const sinRespuestas = R.wishes({});
for (const [id, w] of Object.entries(sinRespuestas)) ok(!w.by.length && !personal.test(w.why), `${id}: sin respuestas afirma «${w.why}»`);
ok(
  Object.values(R.advise({})).every((x) => x.status !== "recomendado"),
  "sin respuestas no hay recomendaciones, solo sugerencias generales",
);
for (let i = 0; i < 1500; i++) {
  const completas = responder();
  // Se quitan respuestas al azar: así se queda quien pulsa «No lo sé, seguir».
  const a = Object.fromEntries(Object.entries(completas).filter(() => dado(3) > 0));
  const cuentan = R.relevant(a),
    consejo = R.advise(a);
  for (const [id, w] of Object.entries(R.wishes(a))) {
    ok(
      w.by.every((q) => cuentan[q]?.length),
      `${id} se apoya en preguntas sin contestar: ${w.by} (caso ${i})`,
    );
    ok(w.by.length || !personal.test(w.why), `${id}: sugerencia general que afirma «${w.why}»`);
    ok(consejo[id].status === (w.by.length ? "recomendado" : "general"), `${id}: mal señalada`);
    if (w.by.length) {
      // Sin esas respuestas, el motivo desaparece.
      const sin = R.wishes(Object.fromEntries(Object.entries(a).filter(([q]) => !w.by.includes(q))))[id];
      ok(!sin || sin.why !== w.why || !sin.by.length, `${id}: el motivo no depende de ${w.by}`);
    }
  }
  const faltan = R.pendingQuestions(a).map((q) => q.id);
  ok(
    faltan.every((q) => !cuentan[q]?.length) && Object.values(consejo).every((x) => !x.ask || faltan.includes(x.ask)),
    `preguntas pendientes (caso ${i})`,
  );
  // La serie se exige solo si se ha pedido, y el almacén se decide aparte.
  const c = R.build(a),
    pideSerie = Boolean(cuentan.controlar?.includes("series"));
  ok(
    (c.checks.serie !== "no") === pideSerie && c.shared.control.includes("serie") === (pideSerie && c.shared.confirmLevel !== "general"),
    `serie del trabajador (caso ${i})`,
  );
  igual(c.verifySerial, Boolean(cuentan.seriealmacen?.includes("si")), `serie del almacén (caso ${i})`);
}
/* Electrodomésticos: a la vista y con foto. La serie, solo si se pide. */
{
  const base = { mercancias: ["electro"], gestionar: ["entregas", "recogidas"] };
  const c = R.build(base),
    consejo = R.advise(base);
  ok(c.shared.control.includes("visual") && !c.shared.control.includes("serie"), "comprobación visual sin serie");
  igual(c.shared.requirements.completa.foto_mercancia, "obligatorio", "foto al entregar");
  ok(
    c.profile === "electro" && c.checks.foto === "obligatorio" && c.checks.modelo === "obligatorio" && c.checks.serie === "no",
    "al recoger, modelo y foto",
  );
  ok(!c.verifySerial, "el almacén no exige la serie por el sector");
  for (const id of ["control.visual", "prueba.foto_mercancia", "condicion.electro", "condicion.foto"])
    igual(consejo[id].status, "recomendado", id);
  for (const id of ["control.serie", "condicion.serie", "seguimiento.serie"]) ok(["opcional", "despues"].includes(consejo[id].status), id);
  const repartidor = R.build({ ...base, controlar: ["series"] }),
    almacen = R.build({ ...base, seriealmacen: ["si"] });
  ok(
    repartidor.checks.serie === "obligatorio" && repartidor.shared.control.includes("serie") && !repartidor.verifySerial,
    "pedirla al repartidor no la pide al almacén",
  );
  ok(almacen.verifySerial && almacen.checks.serie === "no" && !almacen.shared.control.includes("serie"), "ni al revés");
  for (const p of P.profiles)
    for (const verifySerial of [true, false])
      igual(P.applyProfile({ ...P.defaultConfig, verifySerial }, p.id).verifySerial, verifySerial, `${p.id} no toca el almacén`);
}
/* ---------- Perfiles de transporte ---------- */
const V = cargar("coverage");
const huecos = (a) => V.coverage(a).map((g) => g.id);
const pregunta = (id, a = {}) => R.visibleQuestions(a).find((q) => q.id === id);
{
  // El orden pedido: actividad, mercancía, organización y qué gestionar.
  const orden = ver({});
  const sitio = ["actividad", "mercancias", "tipo", "flota", "gestionar"].map((x) => orden.indexOf(x));
  ok(orden[0] === "actividad" && sitio.every((n, i) => n >= 0 && (!i || n > sitio[i - 1])), "orden de las preguntas: " + orden);
  igual([pregunta("actividad").options.length, pregunta("mercancias").options.length], [9, 12], "nueve actividades y doce mercancías");
  ok(
    ["actividad", "mercancias", "requisitos", "flota", "gestionar"].every((x) => pregunta(x).multiple) && !pregunta("tipo").multiple,
    "selección múltiple",
  );
  ok(
    ["entregas", "recogidas", "ninguna"].every((x) => pregunta("gestionar").options.find((o) => o.id === x)?.hint),
    "se explica qué aporta cada funcionalidad",
  );
  for (const q of R.accessQuestions)
    for (const [id, otros] of Object.entries(q.excludes ?? {}))
      ok(
        [id, ...(otros === "todas" ? [] : otros)].every((x) => q.options.some((o) => o.id === x)),
        `${q.id}: incompatibilidad con una respuesta que no existe`,
      );
}
{
  // Autónomo solo: ni una pregunta sobre otras personas.
  const a = {
    actividad: ["terceros"],
    mercancias: ["general"],
    tipo: ["autonomo"],
    flota: ["propios"],
    gestionar: ["entregas", "recogidas"],
  };
  const c = R.build(a);
  for (const q of [
    "trabajadores",
    "vehiculos",
    "dotacion",
    "equipos",
    "sitios",
    "organiza",
    "almacen",
    "seriealmacen",
    "imprevistas",
    "revision",
    "externos",
  ])
    ok(!ver(a).includes(q), `al autónomo no se le pregunta por ${q}`);
  ok(ver(a).length < ver({ ...a, tipo: ["empresa"], trabajadores: ["3"] }).length - 6, "bastantes menos preguntas");
  ok(!pregunta("automatizar", a).options.some((o) => ["avisar", "repartir"].includes(o.id)), "ni se le ofrece repartir entre nadie");
  ok(c.shared.solo && c.shared.assign.join() === "trabajador" && !c.shared.autoAssign, "trabajo solo");
  ok(c.unplanned === "permitido" && !c.verifySerial, "no espera el permiso de nadie: " + c.unplanned);
  for (const d of ["conductor", "ayudante", "equipo", "vehiculo", "ruta", "zona", "delegacion", "transportista"]) {
    ok(/Trabajo solo/.test(opcion(`asignacion.${d}`).blocked(c)) && opcion(`asignacion.${d}`).later(c), `${d}: aparte y explicado`);
    ok(!opcion(`asignacion.${d}`).later({ ...c, shared: { ...c.shared, solo: false } }), `${d}: vuelve al crecer`);
  }
  ok(!opcion("asignacion.solo").blocked(c), "se puede desactivar");
  ok(/Quita antes/.test(opcion("asignacion.solo").blocked(plantillas[2]) ?? ""), "con equipo no se puede marcar, y se explica");
  ok(
    S.summary(c).some((x) => x.lines.some((l) => /una sola persona/.test(l))),
    "el resumen lo dice",
  );
  // Con subcontratas ya hay a quien coordinar.
  const externos = { ...a, flota: ["propios", "subcontratados"] };
  ok(
    !R.build(externos).shared.solo && R.build(externos).shared.assign.includes("transportista") && ver(externos).includes("trabajadores"),
    "autónomo con subcontratas",
  );
}
{
  // Pequeña flota de distribución de bebidas: pedidos, clientes fijos y envases que vuelven.
  const a = {
    actividad: ["propia"],
    mercancias: ["alimentacion"],
    retornos: ["envases"],
    tipo: ["empresa"],
    flota: ["propios"],
    trabajadores: ["2"],
    vehiculos: ["2"],
    gestionar: ["entregas", "recogidas"],
    fijos: ["si"],
  };
  const c = R.build(a);
  ok(
    /pedidos que repartís/.test(pregunta("documentos", a).text) &&
      !/pedidos que repartís/.test(pregunta("documentos", { actividad: ["terceros"] }).text),
    "la pregunta habla de sus operaciones",
  );
  ok(ver(a).includes("fijos") && !ver({ ...a, actividad: ["terceros"] }).includes("fijos"), "clientes fijos: solo en distribución");
  ok(
    c.profile === "pales" && c.recurring && c.shared.assign.includes("ruta") && c.shared.assign.includes("vehiculo"),
    "envases por cantidad, servicios periódicos y rutas",
  );
  ok(huecos(a).includes("retornos"), "se avisa de que no hay saldo de envases");
  ok(
    !huecos({ ...a, retornos: ["no"] }).includes("retornos") && !R.build({ ...a, retornos: ["no"] }).recurring,
    "sin retornos no se propone",
  );
}
{
  // Palés: cantidades y retornos. Se preguntan solo si procede.
  ok(
    ver({ mercancias: ["pales"] }).includes("retornos") && !ver({ mercancias: ["electro"] }).includes("retornos"),
    "retornos solo con bebidas o palés",
  );
  igual(R.build({ mercancias: ["pales"], gestionar: ["recogidas"] }).profile, "pales", "palés por cantidad");
  igual(
    R.build({ mercancias: ["pales", "electro"], gestionar: ["recogidas"] }).profile,
    "reparto",
    "mercancías distintas: ninguna condición vale para todas",
  );
  igual(R.build({ mercancias: ["alimentacion", "frio"], gestionar: ["recogidas"] }).profile, "pales", "el frío no cambia cómo se recoge");
}
{
  // Gran empresa con flota propia y transporte subcontratado.
  const a = {
    actividad: ["terceros", "operador"],
    mercancias: ["general", "pales"],
    requisitos: ["cita"],
    tipo: ["empresa"],
    flota: ["propios", "alquilados", "subcontratados"],
    externos: ["puntual"],
    trabajadores: ["100"],
    vehiculos: ["100"],
    gestionar: ["entregas", "recogidas"],
    sitios: ["ambos"],
    organiza: ["rutas", "turnos"],
  };
  const c = R.build(a);
  for (const d of ["transportista", "ruta", "turno", "almacen", "delegacion", "vehiculo", "fecha"])
    ok(c.shared.assign.includes(d), `gran empresa: ${d}`);
  ok(!c.shared.freeOrder && c.reprogram === "automatica", "con cita no se propone cambiar el orden, y reprogramar no va caso a caso");
  igual(c.shared.requirements.completa.foto_albaran, "obligatorio", "albarán firmado para quien contrata");
  for (const h of ["subcontratas", "horario", "existencias"]) ok(huecos(a).includes(h), `gran empresa: se avisa de ${h}`);
  // Solo subcontratas: no se pregunta por vehículos propios.
  const ajena = { tipo: ["empresa"], flota: ["subcontratados", "ninguno"] };
  ok(!ver(ajena).includes("vehiculos") && !ver(ajena).includes("dotacion") && ver(ajena).includes("externos"), "sin flota propia");
  ok(
    R.build(ajena).shared.assign.includes("transportista") && !R.build(ajena).shared.assign.includes("vehiculo"),
    "transportistas sin vehículos",
  );
}
{
  // Requisitos aparte de la mercancía: se combinan con cualquiera.
  for (const m of ["muebles", "paqueteria", "construccion"]) {
    const fragil = R.build({ mercancias: [m], requisitos: ["fragil"], gestionar: ["entregas"] });
    ok(
      fragil.shared.requirements.completa.foto_mercancia === "obligatorio" &&
        (m === "paqueteria" || fragil.shared.control.includes("estado")),
      `${m} frágil: foto y estado`,
    );
    const valor = R.build({ mercancias: [m], requisitos: ["valor"], gestionar: ["entregas"] }).shared.requirements.completa;
    ok(valor.firma === "obligatorio" && valor.receptor === "obligatorio", `${m} de valor: firma y receptor`);
  }
  igual(
    huecos({ mercancias: ["frio", "vehiculos"], requisitos: ["peligrosa"], actividad: ["mudanzas", "especializado"] }).sort(),
    ["control", "especial", "mudanza", "peligrosa", "temperatura", "vehiculos"],
    "lo que falta se dice",
  );
  igual(huecos({ actividad: ["propia"], mercancias: ["general"], gestionar: ["entregas"] }), [], "sin huecos no se avisa");
  ok(
    ["terceros", "operador", "especializado"].every((x) => huecos({ actividad: [x] }).includes("control")),
    "a quien transporta para otros se le avisa del documento de control",
  );
  ok(
    huecos({ actividad: ["inversa"], gestionar: ["entregas"] }).includes("recogidas") &&
      !huecos({ actividad: ["inversa"], gestionar: ["recogidas"] }).includes("recogidas"),
    "logística inversa sin Recogidas",
  );
}
{
  // Ninguna funcionalidad le sirve: explora sin que se le recomiende nada.
  const a = { actividad: ["especializado"], gestionar: ["ninguna"] };
  const c = R.build(a),
    consejo = R.advise(a);
  ok(c.modules.entregas && c.modules.recogidas, "puede explorar las dos");
  ok(
    ["funcion.entregas", "funcion.recogidas"].every((x) => consejo[x].status === "general" && /ejemplo/.test(consejo[x].why)),
    "como ejemplo, no como recomendación",
  );
  ok(huecos(a)[0] === "ninguna" && ver(a).at(-1) === "gestionar", "se dice claro y no se sigue preguntando");
  igual(R.answer(pregunta("gestionar"), ["entregas", "recogidas"], "ninguna", true), ["ninguna"], "ninguna va sola");
  igual(R.answer(pregunta("gestionar"), ["ninguna"], "entregas", true), ["entregas"], "y se quita al elegir otra");
  igual(
    R.answer(pregunta("flota"), ["propios", "subcontratados"], "ninguno", true),
    ["subcontratados", "ninguno"],
    "sin vehículos, pero con subcontratas",
  );
  igual(R.answer(pregunta("flota"), ["propios"], "alquilados", true), ["propios", "alquilados"], "combinación de varios");
}
{
  // Respuestas guardadas con las preguntas anteriores.
  igual(
    R.knownAnswers({ sector: ["electro"], trabajadores: ["4"], gestionar: ["entregas"] }),
    { mercancias: ["electro"], gestionar: ["entregas"] },
    "se aprovecha lo que sigue valiendo",
  );
  igual(R.knownAnswers({ sector: ["lavanderia"] }), {}, "lo que ya no existe no se adivina");
  igual(
    R.knownAnswers({ gestionar: ["entregas", "ninguna"], requisitos: ["ninguno", "fragil"] }),
    { requisitos: ["ninguno"], gestionar: ["ninguna"] },
    "sin respuestas contradictorias",
  );
}
const ejemplo = R.build({
  actividad: ["terceros"],
  mercancias: ["general"],
  tipo: ["empresa"],
  flota: ["propios"],
  gestionar: ["entregas", "recogidas"],
  trabajadores: ["3"],
  vehiculos: ["6"],
  dotacion: ["2"],
  equipos: ["no"],
  sitios: ["uno"],
  organiza: ["rutas", "vehiculo"],
  ahora: ["papel", "whatsapp"],
  documentos: ["pdf", "excel", "fotos"],
  fotosolo: ["no"],
  controlar: ["cantidades", "firma", "fotos", "sello"],
  numeros: ["si"],
  embalaje: ["no"],
  imprevistas: ["pedir"],
  almacen: ["si"],
  automatizar: ["archivar"],
  recibir: ["correo"],
  revision: ["no"],
});
igual(ejemplo.shared.assign, ["conductor", "ayudante", "vehiculo", "ruta"], "Ruta con vehículo, conductor y ayudante");
const frases = S.summary(ejemplo)
  .flatMap((x) => x.lines)
  .join(" | ");
for (const t of [
  "Entregas y Recogidas",
  "Asignación por ruta, vehículo, conductor y ayudante",
  "importación PDF",
  "Excel",
  "fotografía",
  "comprobación visual",
  "cantidades",
  "Foto",
  "firma",
  "doble comprobación",
  "correo",
  "Se envía automáticamente",
])
  ok(frases.toLowerCase().includes(t.toLowerCase()), `El resumen no menciona «${t}»: ${frases}`);
const rapido = R.build({
  actividad: ["terceros"],
  gestionar: ["entregas"],
  trabajadores: ["1"],
  vehiculos: ["1"],
  sitios: ["uno"],
  ahora: ["whatsapp"],
  documentos: ["fotos"],
  fotosolo: ["si"],
  controlar: ["sello"],
  numeros: ["no"],
  recibir: ["panel"],
  revision: ["no"],
  organiza: ["nada"],
});
ok(rapido.shared.quickOnly && !rapido.modules.recogidas && rapido.shared.confirmLevel === "general", "Solo fotografías: modalidad rápida");

/* ---------- Resumen fiel ---------- */
for (const base of plantillas)
  for (const modules of [
    { entregas: true, recogidas: true },
    { entregas: true, recogidas: false },
    { entregas: false, recogidas: true },
  ]) {
    const c = { ...clone(base), modules };
    const r = S.summary(c);
    ok(
      r.every((x) => x.group.modules.some((m) => modules[m])),
      "El resumen solo habla de lo activo",
    );
    for (const x of r) ok(x.lines.length || x.group.id.startsWith("reglas"), `${x.group.id}: resumen vacío`);
    for (const l of r.flatMap((x) => x.lines)) ok(!/undefined|null|\[object/.test(l) && l.trim(), `Frase rota: ${l}`);
    const hoja = S.templateSheet(c);
    ok(hoja.functions.length && hoja.controls.length && hoja.workers.length, "Ficha de plantilla completa");
  }

/* ---------- Cambios e impacto ---------- */
igual(X.changes(plantillas[1], clone(plantillas[1])), [], "Sin cambios no hay nada que revisar");
let otra = poner(poner(clone(plantillas[1]), "destino.drive", !opcion("destino.drive").read(plantillas[1])), "asignacion.turno");
otra = { ...otra, rules: otra.rules.slice(1), customChecks: ["Vaciado"], checks: { ...otra.checks, Vaciado: "obligatorio" } };
const lista = X.changes(plantillas[1], otra);
igual(
  lista.map((x) => x.id).sort(),
  ["asignacion.turno", "destino.drive", "propia.Vaciado", "reglas_recogidas.p1"].sort(),
  "Se detecta cada cambio",
);
ok(
  lista.every((x) => x.before !== x.after),
  "Cada cambio dice antes y después",
);
igual(
  X.impact(lista)
    .map((g) => g.id)
    .sort(),
  ["asignacion", "condiciones", "destino", "reglas_recogidas"].sort(),
  "Apartados afectados",
);
for (const [a, b] of [
  [0, 1],
  [1, 2],
  [0, 2],
]) {
  ok(X.changes(plantillas[a], plantillas[b]).length > 3, "Las plantillas son distintas");
}

/* ---------- Guardado ---------- */
for (const base of [...plantillas, otra])
  igual(
    G.unpack(JSON.parse(JSON.stringify(G.pack(base)))),
    { ...base, modified: base.modified, shared: { ...base.shared, modified: base.modified, template: base.template } },
    `Guardar y leer ${base.template}`,
  );
const guardada = {
  answers: { mercancias: ["muebles"] },
  config: otra,
  saved: [{ id: "x", name: "Verano", at: "2027-01-15", config: plantillas[0] }],
  done: true,
};
igual(
  G.parse(G.serialize(guardada)).saved.map((s) => s.name),
  ["Verano"],
  "Configuraciones guardadas",
);
for (const roto of [null, "", "{", "[]", '"x"', "{}", '{"version":2}']) igual(G.parse(roto), undefined, `Contenido ajeno: ${roto}`);
const malo = G.parse(
  JSON.stringify({
    version: 1,
    answers: { sector: ["inventado"], gestionar: "x" },
    config: {
      template: "otra",
      values: {
        "asignacion.conductor": false,
        "asignacion.trabajador": false,
        "asignacion.ayudante": true,
        "funcion.entregas": false,
        "funcion.recogidas": false,
        "prueba.firma": { completa: "raro" },
        "seguimiento.dias": "NaN",
      },
      rules: [{ trigger: "nada" }],
      recipients: [3, { channel: "fax", value: "1" }],
    },
    saved: [1, {}],
  }),
);
ok(
  malo &&
    malo.config.shared.assign.includes("conductor") &&
    malo.config.modules.entregas &&
    !malo.config.shared.rules.length &&
    !malo.config.shared.recipients.length &&
    !malo.saved.length,
  "Un guardado dañado se repara sin fallar",
);
igual(malo.answers, {}, "Respuestas inventadas fuera");

fin();
