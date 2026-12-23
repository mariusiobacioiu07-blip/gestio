// Ayuda sin navegador: contenidos enlazados, buscador, conversación, progreso y recomendaciones.
const fs = require("node:fs");
const path = require("node:path");
const { RAIZ, contador, cargarLogica } = require("./apoyo");
const { ok, fin } = contador();
const cargar = cargarLogica("help", ["content/help/es/index.ts"]);
const { help, helpIndex } = cargar("content/help/es/index");
const { search, distance, normalize } = cargar("search");
const { startChat, ask, choose, back, contextRoot } = cargar("chat");
const { parseProgress, withTour, withWelcome, emptyProgress } = cargar("progress");
const { propose, applyChoices, unanswered } = cargar("recommend");
const { recommendations } = cargar("recommendations");

const ctx = (module, view = "visitante") => ({ module, view });
const codigo = (dir) =>
  fs
    .readdirSync(path.join(RAIZ, dir), { recursive: true })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => fs.readFileSync(path.join(RAIZ, dir, f), "utf8"))
    .join("\n");

try {
  /* ---------- Contenidos completos y enlazados ---------- */
  const ids = help.articles.map((a) => a.id);
  ok(new Set(ids).size === ids.length, "artículos repetidos");
  const tours = new Set(help.tours.map((t) => t.id));
  const nodos = new Set(help.tree.map((n) => n.id));
  const componentes = codigo("src/components");
  // Un ancla existe si está escrita en un componente, es la opción de un selector o el icono de una explicación.
  const opciones = new Set([...componentes.matchAll(/id: "([\w-]+)"/g)].map((m) => m[1]));
  const usadas = new Set(
    [...componentes.matchAll(/id="([\w.-]+)"/g), ...componentes.matchAll(/"((?:comun|entregas|recogidas)\.[\w-]+)"/g)].map((m) => m[1]),
  );
  const existe = (a) =>
    a.startsWith("opcion-")
      ? opciones.has(a.slice(7))
      : a.startsWith("ayuda-")
        ? usadas.has(a.slice(6))
        : new RegExp(`data-tour=[^>]*"${a}"`).test(componentes);
  const rutas = [
    "/",
    "/cookies",
    "/contacto",
    "/funcionalidades/entregas",
    "/funcionalidades/recogidas",
    "/funcionalidades/entregas/demo",
    "/funcionalidades/recogidas/demo",
  ];
  const sitio = (p, donde) => {
    ok(rutas.includes(p.href.split("#")[0]), `${donde}: ruta ${p.href}`);
    const pagina = path.join(RAIZ, "src/app", p.href.split("#")[0], "page.tsx");
    ok(fs.existsSync(pagina), `${donde}: no existe la página ${p.href}`);
    if (p.href.includes("#")) ok(new RegExp(`id="${p.href.split("#")[1]}"`).test(componentes), `${donde}: no existe la sección ${p.href}`);
    if (p.anchor) ok(existe(p.anchor), `${donde}: no existe el ancla ${p.anchor}`);
    for (const a of p.open ?? []) ok(existe(a), `${donde}: no existe el paso previo ${a}`);
    if (p.tab) ok(p.href.endsWith("/demo"), `${donde}: perspectiva fuera de una demostración`);
  };
  for (const a of help.articles) {
    ok(a.answer.length > 0 && a.answer.every((t) => t.length > 10), `${a.id}: sin respuesta`);
    ok(a.variants.length >= 2, `${a.id}: necesita al menos dos formas de preguntarlo`);
    ok(a.keywords.length > 0, `${a.id}: sin palabras clave`);
    ok(["disponible", "simulado", "futuro"].includes(a.status), `${a.id}: estado`);
    for (const r of a.related ?? []) ok(ids.includes(r), `${a.id}: relacionada ${r}`);
    if (a.tour) ok(tours.has(a.tour), `${a.id}: recorrido ${a.tour}`);
    if (a.place) sitio(a.place, a.id);
  }
  for (const t of help.tours) {
    ok(t.steps.length >= 3, `${t.id}: demasiado corto`);
    for (const [i, s] of t.steps.entries()) {
      sitio({ href: t.href, ...s }, `${t.id} paso ${i + 1}`);
      ok(s.title && s.text, `${t.id} paso ${i + 1}: sin texto`);
      ok(!s.practice || s.anchor, `${t.id} paso ${i + 1}: práctica sin elemento`);
    }
  }
  for (const modulo of ["entregas", "recogidas"]) {
    for (const vista of ["empresa", "trabajador", "almacen"])
      ok(
        help.tours.some((t) => t.module === modulo && t.view === vista),
        `falta el recorrido de ${modulo} para ${vista}`,
      );
    for (const vista of ["config", "empresa", "trabajador", "almacen"])
      ok(help.roots[`${modulo}.${vista}`], `falta el árbol de ${modulo} para ${vista}`);
  }
  for (const n of help.tree) {
    ok(n.options.length >= 2, `${n.id}: sin opciones`);
    for (const o of n.options) {
      ok([o.node, o.article, o.tour].filter(Boolean).length === 1, `${n.id} → ${o.label}: destino único`);
      ok(
        (!o.node || nodos.has(o.node)) && (!o.article || ids.includes(o.article)) && (!o.tour || tours.has(o.tour)),
        `${n.id} → ${o.label}: destino inexistente`,
      );
    }
  }
  for (const r of Object.values(help.roots)) ok(nodos.has(r), `raíz ${r}`);
  for (const t of help.tips) {
    ok(t.what && t.when && t.effects.length >= 2 && t.examples.length >= 1, `${t.id}: explicación incompleta`);
    ok(usadas.has(t.id), `${t.id}: explicación sin usar`);
  }
  // Nada previsto se presenta como disponible.
  for (const id of ["general.integraciones", "general.contratar", "general.precio", "general.pwa", "general.otras", "recogidas.residuos"])
    ok(help.articles.find((a) => a.id === id).status === "futuro", `${id}: debe constar como no disponible`);
  for (const a of help.articles.filter((x) => x.module !== "general"))
    ok(a.status !== "disponible", `${a.id}: es una demostración, no una función disponible`);

  /* ---------- Buscador ---------- */
  ok(normalize("¿Cómo RECOGÍ?") === "como recogi", "normaliza");
  ok(distance("recojida", "recogida", 2) === 1 && distance("frima", "firma", 2) === 1 && distance("hola", "camion", 1) > 1, "distancia");
  // La pregunta literal siempre encuentra su respuesta desde su pantalla.
  for (const a of help.articles) {
    const donde = ctx(a.module, a.views?.[0] ?? (a.module === "general" ? "visitante" : "empresa"));
    const r = search(helpIndex, a.question, donde);
    ok(
      r.kind !== "nada" && r.results.slice(0, 3).some((x) => x.article.id === a.id),
      `«${a.question}» → ${r.kind} ${r.results.map((x) => x.article.id)}`,
    );
    for (const v of a.variants) {
      const s = search(helpIndex, v, donde);
      ok(
        s.kind !== "nada" && s.results.some((x) => x.article.id === a.id),
        `«${v}» no ofrece ${a.id}: ${s.kind} ${s.results.map((x) => x.article.id)}`,
      );
    }
  }
  // Frases que no están en los contenidos: faltas, sinónimos y otras maneras de decirlo.
  const libres = [
    ["recogidas", "trabajador", "como registro una recojida", "recogidas.recoger"],
    ["recogidas", "trabajador", "no me lo an dado q ago", "recogidas.no-recoger"],
    ["recogidas", "trabajador", "la tienda esta serrada", "recogidas.no-recoger"],
    ["recogidas", "trabajador", "le falta el embalage", "recogidas.embalaje"],
    ["recogidas", "trabajador", "viene sin su caja original", "recogidas.embalaje"],
    ["recogidas", "trabajador", "me quieren dar otra maquina", "recogidas.imprevista"],
    ["recogidas", "trabajador", "quieren un resguardo impreso", "recogidas.justificante"],
    ["recogidas", "trabajador", "no tengo covertura", "recogidas.sin-cobertura"],
    ["recogidas", "trabajador", "me he quedado sin internet", "recogidas.sin-cobertura"],
    ["recogidas", "empresa", "reprojramar recogida", "recogidas.reprogramar"],
    ["recogidas", "empresa", "aplazar una retirada", "recogidas.reprogramar"],
    ["recogidas", "empresa", "cancelar orden", "recogidas.anular"],
    ["recogidas", "empresa", "crear horden nueva", "recogidas.crear"],
    ["recogidas", "empresa", "caducan las ordenes?", "recogidas.caduca"],
    ["recogidas", "almacen", "ha llegado una unidad menos, falta mercancia", "recogidas.diferencias"],
    ["recogidas", "almacen", "como doy entrada en la nave", "recogidas.recibir"],
    ["recogidas", "config", "quiero exigir el embalaje", "recogidas.condiciones"],
    ["recogidas", "config", "palets", "recogidas.pales"],
    ["entregas", "trabajador", "como confirmo una entrga", "entregas.confirmar"],
    ["entregas", "trabajador", "el cliente no esta", "entregas.ausente"],
    ["entregas", "trabajador", "me rechazan una parte", "entregas.parcial"],
    ["entregas", "trabajador", "no me deja comfirmar", "entregas.no-confirma"],
    ["entregas", "trabajador", "no tengo señal", "entregas.sin-cobertura"],
    ["entregas", "empresa", "subir exel", "entregas.importar"],
    ["entregas", "empresa", "asignar a otro repartidor", "entregas.asignar"],
    ["entregas", "config", "dejar de usar wasap", "entregas.rapido"],
    ["entregas", "config", "quitar la frima", "entregas.requisitos"],
    ["general", "visitante", "cuanto cuesta", "general.precio"],
    ["general", "visitante", "que tarifas teneis", "general.precio"],
    ["general", "visitante", "eres un robot?", "general.ayuda"],
    ["general", "visitante", "usais coockies", "general.datos"],
    ["general", "visitante", "se conecta con mi erp", "general.integraciones"],
    ["general", "visitante", "controlais el conbustible", "general.otras"],
  ];
  for (const [m, v, q, id] of libres) {
    const r = search(helpIndex, q, ctx(m, v));
    ok(
      r.kind !== "nada" && r.results.slice(0, 3).some((x) => x.article.id === id),
      `«${q}» → ${r.kind} ${r.results.map((x) => x.article.id)}`,
    );
  }
  // La misma pregunta se responde según la pantalla.
  ok(
    search(helpIndex, "no hay cobertura", ctx("entregas", "trabajador")).results[0].article.id === "entregas.sin-cobertura",
    "contexto entregas",
  );
  ok(
    search(helpIndex, "no hay cobertura", ctx("recogidas", "trabajador")).results[0].article.id === "recogidas.sin-cobertura",
    "contexto recogidas",
  );
  // Lo que no sabe, no lo contesta.
  for (const q of [
    "quién ganó el mundial",
    "receta de tortilla de patatas",
    "cuál es la capital de Francia",
    "asdfgh qwerty",
    "¿?",
    "qué tiempo hace en Sevilla",
    "nóminas de los empleados y vacaciones",
    "cuéntame un chiste",
  ])
    for (const m of ["general", "entregas", "recogidas"])
      ok(
        search(helpIndex, q, ctx(m, m === "general" ? "visitante" : "empresa")).kind !== "respuesta",
        `contesta a «${q}» en ${m}: ${search(helpIndex, q, ctx(m)).results[0]?.article.id}`,
      );

  /* ---------- Conversación ---------- */
  for (const clave of Object.keys(help.roots)) {
    const [m, v] = clave.split(".");
    const c = ctx(m, v ?? "visitante");
    ok(startChat(help, c)[0].text[0] === help.tree.find((n) => n.id === contextRoot(help, c)).text, `inicio ${clave}`);
  }
  {
    const c = ctx("recogidas", "trabajador");
    let t = startChat(help, c);
    t = choose(
      help,
      t,
      t[0].choices.find((o) => o.node === "recogidas.fallo"),
    );
    t = choose(
      help,
      t,
      t.at(-1).choices.find((o) => o.article === "recogidas.embalaje"),
    );
    ok(t.length === 3 && t.at(-1).article.id === "recogidas.embalaje" && t.at(-1).said, "árbol hasta la respuesta");
    ok(t.at(-1).choices.length > 0, "ofrece relacionadas");
    t = back(t);
    ok(t.length === 2 && back(back(back(t))).length === 1, "volver atrás no borra el inicio");
    const nada = ask(help, helpIndex, t, "receta de paella", c).at(-1);
    ok(
      nada.unknown && nada.text[0].includes("No tengo una respuesta") && nada.choices.length > 0 && !nada.article,
      "reconoce que no lo sabe y ofrece alternativas",
    );
    ok(ask(help, helpIndex, t, "   ", c) === t, "una pregunta vacía no hace nada");
    const larga = ask(help, helpIndex, t, "x".repeat(900), c).at(-1);
    ok(larga.said.length === 300, "limita el texto");
    const html = ask(help, helpIndex, t, "<img src=x onerror=alert(1)>", c).at(-1);
    ok(html.said.startsWith("<img"), "el texto se trata como texto");
  }
  // Desde cualquier nodo se llega a una respuesta, y todos los nodos son alcanzables.
  const vistos = new Set();
  const visitar = (id) => {
    if (vistos.has(id)) return;
    vistos.add(id);
    help.tree.find((n) => n.id === id).options.forEach((o) => o.node && visitar(o.node));
  };
  visitar("general");
  ok(vistos.size === help.tree.length, "nodos sueltos: " + [...nodos].filter((n) => !vistos.has(n)));

  /* ---------- Progreso guardado ---------- */
  ok(JSON.stringify(parseProgress(null)) === JSON.stringify(emptyProgress()), "sin nada guardado");
  for (const malo of [
    "{",
    "7",
    "[]",
    '"x"',
    '{"tours":{"a":{"step":-1,"state":"hecho"},"b":{"step":1,"state":"raro"},"c":null},"welcomed":[1,{}]}',
  ])
    ok(JSON.stringify(parseProgress(malo)) === JSON.stringify(emptyProgress()), "descarta " + malo);
  const guardado = withWelcome(withTour(emptyProgress(), "recogidas.empresa", { step: 2, state: "pausado" }), "recogidas");
  ok(JSON.stringify(parseProgress(JSON.stringify(guardado))) === JSON.stringify(guardado), "ida y vuelta");
  ok(withWelcome(guardado, "recogidas") === guardado, "bienvenida una vez");

  /* ---------- Recomendaciones deterministas ---------- */
  for (const [nombre, { questions, rules, base }] of Object.entries(recommendations)) {
    // Todas las combinaciones de dos preguntas con el resto fijo, y cada opción por separado.
    const fijas = Object.fromEntries(questions.map((q) => [q.id, [q.options[0].id]]));
    ok(
      unanswered(questions, {}).length === questions.length && unanswered(questions, fijas).length === 0,
      nombre + ": preguntas pendientes",
    );
    const casos = [fijas];
    for (const q1 of questions)
      for (const q2 of questions)
        for (const o1 of q1.options) for (const o2 of q2.options) casos.push({ ...fijas, [q1.id]: [o1.id], [q2.id]: [o2.id] });
    let distintos = new Set();
    for (const respuestas of casos) {
      const config = structuredClone(base);
      const antes = JSON.stringify(config);
      const p = propose(rules, config, respuestas);
      if (JSON.stringify(p) !== JSON.stringify(propose(rules, config, respuestas))) ok(false, nombre + ": no es determinista");
      if (JSON.stringify(config) !== antes) ok(false, nombre + ": proponer cambia la configuración");
      for (const x of p)
        if (!x.options.some((o) => o.id === x.value) || x.reason.length < 15) ok(false, `${nombre}/${x.id}: propuesta sin opción o motivo`);
      const nueva = applyChoices(rules, config, Object.fromEntries(p.map((x) => [x.id, x.value])));
      for (const r of rules) if (r.read(nueva) !== p.find((x) => x.id === r.id).value) ok(false, `${nombre}/${r.id}: no se aplica`);
      if (JSON.stringify(config) !== antes) ok(false, nombre + ": aplicar cambia la original");
      distintos.add(JSON.stringify(p.map((x) => x.value)));
    }
    ok(distintos.size > 10, `${nombre}: las respuestas cambian la propuesta (${distintos.size})`);
    // Elegir lo que ya hay no toca nada; cambiar una sola opción conserva las demás.
    const actuales = Object.fromEntries(rules.map((r) => [r.id, r.read(base)]));
    ok(applyChoices(rules, base, actuales) === base, nombre + ": sin cambios no se reescribe");
    for (const r of rules)
      for (const o of r.options) {
        const una = applyChoices(rules, base, { [r.id]: o.id });
        ok(r.read(una) === o.id, `${nombre}/${r.id}=${o.id}: se aplica`);
        if (r.id !== "perfil")
          ok(
            rules.every((x) => x.id === r.id || x.read(una) === x.read(base)),
            `${nombre}/${r.id}=${o.id}: no toca lo demás`,
          );
        ok(o.id === r.read(base) || una.modified === true, `${nombre}/${r.id}=${o.id}: consta como modificada`);
      }
  }
  // Mismas palabras, mismo resultado.
  ok(
    JSON.stringify(search(helpIndex, "reprogramar", ctx("recogidas", "empresa"))) ===
      JSON.stringify(search(helpIndex, "reprogramar", ctx("recogidas", "empresa"))),
    "buscador determinista",
  );

  /* ---------- Sin inteligencia artificial ni conexiones ---------- */
  const motor = codigo("src/features/help") + codigo("src/components/help") + codigo("src/content/help");
  for (const prohibido of [
    /\bfetch\(/,
    /XMLHttpRequest/,
    /WebSocket/,
    /sendBeacon/,
    /https?:\/\//,
    /openai|anthropic|gemini/i,
    /dangerouslySetInnerHTML/,
  ])
    ok(!prohibido.test(motor), "la ayuda contiene " + prohibido);
  fin();
} catch (e) {
  fin(e);
}
