// Entregas: recorrido completo de la demostración en el navegador.
const { BASE, abrirNavegador, contador } = require("./apoyo");
const DEMO = BASE + "/funcionalidades/entregas/demo";
const { ok, fin } = contador();
(async () => {
  const b = await abrirNavegador();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 950 }, reducedMotion: "reduce" });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const ext = [],
    errs = [];
  p.on("request", (r) => !r.url().startsWith(BASE) && !r.url().startsWith("data:") && ext.push(r.url()));
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  const btn = (name, exact = true, root = p) => root.getByRole("button", { name, exact });
  const tab = (n) => p.getByRole("navigation", { name: "Perspectivas de la demostración" }).getByRole("button", { name: n }).click();
  const section = (n) => p.getByRole("group", { name: "Sección del panel" }).getByRole("button", { name: n }).click();
  const A = () => p.locator('[data-device="a"]'),
    B = () => p.locator('[data-device="b"]');
  const dialog = () => p.locator("dialog[open]");
  const stopBtn = (f, n) => f.locator("ol li").getByRole("button", { name: new RegExp("^\\d+ " + n) });
  const home = async (f) => {
    const h = f.getByRole("button", { name: "Mi jornada" });
    if (await h.count()) await h.click();
  };
  const fresh = async () => {
    await p.goto(DEMO);
    await p.getByRole("button", { name: "Empezar la demostración" }).waitFor();
  };
  const start = async () => {
    await fresh();
    await btn("Empezar la demostración", false).click();
    await A().getByRole("heading", { name: "Mi jornada" }).waitFor();
  };
  const submit = (f) => f.getByRole("button", { name: /Confirmar entrega|Registrar resultado/ });
  const fill = async (f) => {
    for (const g of await f.getByRole("group", { name: /^Contadas de/ }).all()) {
      const plus = g.getByRole("button", { name: /^Sumar/ });
      while (await plus.isEnabled()) await plus.click();
    }
    for (const c of await f.getByRole("checkbox", { name: /^He revisado F-/ }).all()) await c.check();
    const h = f.getByRole("button", { name: "Hacer foto (simulada)" });
    let n = 0;
    while ((await h.count()) && n++ < 6) await h.first().click();
    const s = f.getByRole("button", { name: "Usar firma de ejemplo" });
    if (await s.count()) await s.click();
    const r = f.getByLabel("Nombre del receptor");
    if (await r.count()) await r.fill("Persona de prueba");
  };
  // La pantalla de empresa, ordenada por secciones
  const company = async () => {
    await tab("Empresa");
    await p.getByRole("heading", { name: "Panel de empresa" }).waitFor();
  };
  const openDetail = async (n) => {
    await section("Entregas");
    await p.getByRole("table").getByRole("button", { name: n, exact: true }).first().click();
  };

  /* 9. Empezar sin asistente */
  await start();
  ok(true, "inicio directo");
  ok((await A().count()) === 1 && (await B().count()) === 1, "dos móviles");
  ok((await p.getByText("Móvil del conductor").count()) > 0 && (await p.getByText("Móvil del ayudante").count()) > 0, "títulos de móviles");

  /* 4. F-1001: rechazar el frigorífico y fotografiar la mercancía */
  let f = A();
  await stopBtn(f, "Electro Nova · Centro").click();
  await f.getByRole("button", { name: "Confirmar Factura F-1001" }).click();
  await f.getByLabel("Resultado de la entrega").selectOption("parcial");
  await f
    .getByRole("group", { name: /^Rechazadas de Frigorífico/ })
    .getByRole("button", { name: /^Sumar/ })
    .click();
  await f.getByLabel(/^Motivo del rechazo de Frigorífico/).selectOption("danado");
  await btn("Foto del producto (simulada)", false, f).click();
  await fill(f);
  ok(
    await submit(f).isEnabled(),
    "F-1001 confirmable: " +
      (await f
        .getByText("Falta para poder confirmar:")
        .locator("..")
        .innerText()
        .catch(() => "")),
  );
  await submit(f).click();
  await B().locator("ol li").first().waitFor();
  await f
    .getByText("Sincronizado: la empresa ha recibido todo.")
    .or(f.getByText(/registrada por Laura/))
    .first()
    .waitFor();
  await p.waitForTimeout(1200);
  await company();
  await openDetail("Electro Nova · Centro");
  let files = (await dialog().locator("li b").allInnerTexts()).filter((t) => /\.(jpg|png|pdf)$/.test(t));
  console.log("archivos F-1001:", files.join(" · "));
  ok(files.includes("F-1001_mercancia.jpg"), "foto de mercancía");
  ok(files.includes("F-1001_rechazo-frigorifico-combi.jpg"), "foto del rechazo");
  ok(
    !files.includes("albaran.jpg") &&
      files.filter((n) => n.includes("albaran")).length === (files.includes("F-1001_albaran-firmado.jpg") ? 1 : 0),
    "sin nombres genéricos",
  );
  ok(new Set(files).size === files.length, "nombres únicos");
  ok((await dialog().getByText("Pendiente de revisión").count()) > 0, "retenido para revisión");
  await btn("Aprobar y enviar", false, dialog()).first().click();
  await p.waitForTimeout(1200);
  ok((await dialog().getByText("Pendiente de revisión", { exact: true }).count()) === 0, "aprobado");
  await btn("Cerrar").click();

  /* 2. Envíos: destinatario, archivo, estado, historial, error y reintento */
  await section("Envíos");
  ok((await p.getByText("Administración ·", { exact: false }).count()) > 0, "destinatario");
  const card = p.locator("li", { hasText: "Electro Nova · Centro · F-1001" }).first();
  await card.getByText(/\d archivos?$/).click();
  ok((await card.getByText(/F-1001_mercancia\.jpg/).count()) > 0, "archivo del envío");
  await card.getByText("Historial").first().click();
  ok((await card.getByText(/Recibido en el panel|En cola|Pendiente de revisión/).count()) > 0, "historial");
  ok((await card.getByText("Enviado", { exact: true }).count()) >= 3, "estados enviados");
  await p.getByRole("checkbox", { name: "Simular un fallo en el próximo envío" }).check();
  await tab("Trabajador");
  await home(f);
  await stopBtn(f, "Muebles Rivera").click();
  await f.getByRole("button", { name: "Confirmar Factura F-1007" }).click();
  await fill(f);
  await submit(f).click();
  await p.waitForTimeout(2500);
  await company();
  await section("Envíos");
  ok((await p.getByText("Error", { exact: true }).count()) === 0, "retenidos: el fallo espera a la aprobación");
  await btn("Aprobar y enviar", false).first().click();
  await p.getByText("Error", { exact: true }).waitFor();
  ok(true, "envío con error");
  await btn("Reintentar").click();
  await p.waitForTimeout(1300);
  ok((await p.getByText("Error", { exact: true }).count()) === 0, "reintento");
  await p.getByLabel("Filtrar por destino").selectOption("drive");
  ok((await p.getByText("Carpeta compartida «Gestio»", { exact: false }).count()) > 0, "filtro destino");

  /* 8. Reglas con consecuencias */
  await section("Reglas");
  const runs = await p.getByText(/[1-9]\d* ejecuci(ón|ones)/).count();
  ok(runs >= 3, "reglas ejecutadas " + runs);
  ok((await p.getByText("Aviso", { exact: false }).count()) > 0, "avisos");
  await tab("Almacén");
  ok((await p.getByText("Frigorífico", { exact: false }).count()) > 0, "devolución en almacén");

  /* 3. Organización de archivos */
  await company();
  await section("Archivos");
  ok((await p.getByText("Fecha / Cliente / Factura").count()) === 1, "orden inicial");
  ok((await p.getByText("F-1001_mercancia.jpg").count()) === 1, "archivo en árbol");
  await tab("Configurar");
  await btn("Configuración avanzada").click();
  const goto = async (n) => {
    for (let i = 0; i < 9; i++) {
      const t = await p
        .getByText(/Paso \d de 9/)
        .first()
        .innerText();
      const c = +t.match(/\d/)[0];
      if (c === n) return;
      await btn(c < n ? "Siguiente" : "Anterior").click();
    }
  };
  await goto(6);
  for (const k of ["Por fecha", "Por cliente", "Por factura"]) await p.getByRole("checkbox", { name: k, exact: true }).uncheck();
  await p.getByRole("checkbox", { name: "Por trabajador", exact: true }).check();
  await p.getByRole("checkbox", { name: "Por tipo de operación", exact: true }).check();
  await company();
  await section("Archivos");
  ok((await p.getByText("Trabajador / Tipo de operación").count()) === 1, "nuevo orden");
  ok(
    (await p.locator("summary", { hasText: "Laura Vidal" }).count()) === 1 &&
      (await p.locator("summary", { hasText: "entrega parcial" }).count()) > 0,
    "carpetas nuevas",
  );

  /* 5. Métodos de importación */
  await start();
  await company();
  ok(
    (await btn("Nueva entrega", false).count()) === 1 &&
      (await btn("Importar", false).count()) === 1 &&
      (await p.getByRole("button", { name: /Simular correo|Sincronizar ERP|Simular petición API/ }).count()) === 0,
    "opciones de la plantilla",
  );
  await btn("Importar", false).click();
  const methods = await dialog().getByRole("group", { name: "Método de importación" }).getByRole("button").allInnerTexts();
  ok(methods.join() === "PDF,Excel,Foto", "métodos " + methods);
  await btn("Excel", true, dialog()).click();
  await btn("Abrir Excel de ejemplo", false, dialog()).click();
  await dialog().getByLabel("¿Qué columna es el número de factura?").selectOption({ index: 1 });
  await btn("Continuar", true, dialog()).click();
  await btn("Importar 3 facturas", true, dialog()).click();
  ok((await p.getByText("3 facturas añadidas.").count()) === 1, "importar Excel");
  await tab("Configurar");
  await btn("Configuración avanzada").click();
  await goto(1);
  for (const m of [/^Creación manual/, /^Importación PDF/, /^Importación Excel/, /^Fotografía/])
    await p.getByRole("checkbox", { name: m }).uncheck();
  for (const m of [/^Importación CSV/, /^Recepción automática/, /^Integración con ERP/, /^Creación mediante API/])
    await p.getByRole("checkbox", { name: m }).check();
  await company();
  ok((await btn("Nueva entrega", false).count()) === 0, "sin alta manual");
  await btn("Simular correo entrante", false).click();
  await p.getByText("1 factura añadida.").waitFor();
  await btn("Simular correo entrante", false).click();
  ok((await p.getByText("0 facturas añadidas, 1 duplicada descartada.").count()) === 1, "correo duplicado");
  await btn("Sincronizar ERP", false).click();
  ok((await p.getByText("2 facturas añadidas.").count()) === 1, "ERP");
  await p.getByText("Ejemplo de petición API").click();
  ok((await p.getByText("POST /v1/entregas").count()) === 1, "API");
  await btn("Importar", false).click();
  ok(
    (await btn("Abrir CSV de ejemplo", false, dialog()).count()) === 1 &&
      (await dialog()
        .getByRole("button", { name: /PDF|Excel/ })
        .count()) === 0,
    "solo CSV",
  );
  await btn("Cerrar").click();

  /* 6. Asignación */
  const seen = {};
  // Las formas de asignar se combinan: se marca justo lo que se indica y se quita lo demás.
  const formas = ["Rutas", "Zonas geográficas", "Vehículos", "Equipos", "Ayudantes", "Conductores", "Trabajadores individuales"];
  const casilla = (n) => p.getByRole("checkbox", { name: n, exact: true });
  const combinar = async (...quiero) => {
    for (const n of formas.toReversed()) if (quiero.includes(n)) await casilla(n).check();
    for (const n of formas) if (!quiero.includes(n)) await casilla(n).uncheck();
  };
  for (const [unit, ...combinacion] of [
    ["Trabajador", "Trabajadores individuales"],
    ["Pareja", "Conductores", "Ayudantes"],
    ["Equipo", "Equipos"],
    ["Vehículo", "Vehículos", "Conductores", "Ayudantes"],
    ["Ruta", "Rutas", "Vehículos", "Conductores", "Ayudantes"],
    ["Zona", "Zonas geográficas", "Trabajadores individuales"],
  ]) {
    await fresh();
    await btn("Configuración avanzada").click();
    await goto(2);
    await combinar(...combinacion);
    await tab("Trabajador");
    await A().getByRole("heading", { name: "Mi jornada" }).waitFor();
    seen[unit] = (await A().locator("ol li button[type=button] > span:nth-child(2) > span:first-child").allInnerTexts()).join("|");
    ok(seen[unit].length > 0 && (await p.getByLabel("¿De quién es el móvil?").count()) === 1, "jornada " + unit);
    if (unit === "Trabajador") ok((await B().count()) === 0, "un móvil por trabajador");
    else ok((await B().count()) === 1, "dos móviles " + unit);
    if (unit === "Vehículo")
      ok(
        (await A()
          .getByText(/Carga pendiente del vehículo/)
          .count()) === 1,
        "carga",
      );
    if (unit === "Equipo") ok((await p.getByLabel("Quién usa el segundo móvil").count()) === 1, "elegir miembro");
    await company();
    ok((await p.getByRole("table").getByRole("columnheader", { name: unit, exact: true }).count()) === 1, "columna " + unit);
  }
  ok(new Set(Object.values(seen)).size === 6, "recorridos distintos " + JSON.stringify(seen));

  /* 7. Dos móviles sin duplicados */
  await start();
  for (const f of [A(), B()]) {
    await btn("Simular sin cobertura", true, f).click();
    await stopBtn(f, "Muebles Rivera").click();
    await f.getByRole("button", { name: "Confirmar Factura F-1007" }).click();
    await fill(f);
    await submit(f).click();
    await f.getByText(/registrada por/).waitFor();
  }
  ok(
    (await A()
      .getByText(/registrada por Laura Vidal/)
      .count()) === 1 &&
      (await B()
        .getByText(/registrada por Diego Ruiz/)
        .count()) === 1,
    "cada móvil su copia",
  );
  await company();
  ok((await p.getByText("Los móviles tienen 2 operaciones sin sincronizar").count()) === 1, "aviso 2 pendientes");
  await tab("Trabajador");
  await home(A());
  await home(B());
  await btn("Recuperar conexión", true, A()).click();
  await A().getByText("Sincronizado: la empresa ha recibido todo.").waitFor();
  await btn("Recuperar conexión", true, B()).click();
  await B().getByRole("alert").filter({ hasText: "No se ha duplicado" }).waitFor();
  ok(true, "aviso de duplicado");
  await stopBtn(B(), "Muebles Rivera").click();
  ok(
    (await B()
      .getByText(/registrada por Laura Vidal/)
      .count()) === 1,
    "B ve el registro de A",
  );
  ok((await B().getByText("También por Diego Ruiz").count()) === 1, "registro de B conservado");
  await company();
  await openDetail("Muebles Rivera");
  ok(
    (await dialog()
      .getByText(/registra: entrega completa/)
      .count()) === 1,
    "un solo registro",
  );
  ok(
    (await dialog()
      .getByText(/_firma-receptor_diego-ruiz\.png/)
      .count()) > 0,
    "firma del segundo",
  );
  await btn("Cerrar").click();
  // Uno registra, el otro lo ve sin hacer nada
  await tab("Trabajador");
  await home(B());
  await btn("Finalizar jornada", true, A()).click();
  // Con paradas sin registrar, antes de cerrar se enseñan y se pregunta.
  ok(await A().getByRole("button", { name: "Seguir trabajando" }).isVisible(), "finalizar con pendientes pide confirmarlo");
  await btn("Finalizar jornada de todas formas", true, A()).click();
  await p.waitForTimeout(900);
  await btn("Finalizar jornada", true, B()).click();
  await btn("Finalizar jornada de todas formas", true, B()).click();
  await B().getByRole("alert").filter({ hasText: "ya estaba finalizada" }).waitFor();
  ok(true, "fin de jornada una vez");
  // Error de envío en el móvil
  await home(A());
  await A().getByRole("checkbox", { name: "Simular error en el próximo envío" }).check();
  await stopBtn(A(), "Supermercado La Plaza").click();
  await btn("Registrar incidencia", false, A()).click();
  await A().getByRole("button", { name: "Añadir foto (simulada)" }).click();
  await btn("Registrar", true, A()).click();
  await home(A());
  await A().getByText("Error de envío").waitFor();
  await btn("Reintentar", false, A()).click();
  await A().getByText("Error de envío").waitFor({ state: "detached" });
  ok(true, "reintento móvil");

  /* Discrepancias */
  await start();
  await stopBtn(A(), "Electro Nova · Centro").click();
  await A().getByRole("button", { name: "Confirmar Factura F-1001" }).click();
  await A().getByLabel("Resultado de la entrega").selectOption("parcial");
  await A()
    .getByRole("group", { name: /^Rechazadas de Frigorífico/ })
    .getByRole("button", { name: /^Sumar/ })
    .click();
  await A()
    .getByLabel(/^Motivo del rechazo de Frigorífico/)
    .selectOption("danado");
  await fill(A());
  await submit(A()).click();
  await p.waitForTimeout(1200);
  await company();
  const num = async (l) =>
    Number(
      await p
        .locator("button", { has: p.getByText(l, { exact: true }) })
        .locator("span")
        .first()
        .innerText(),
    );
  const r0 = await num("Devoluciones pendientes");
  await tab("Trabajador");
  await stopBtn(B(), "Electro Nova · Centro").click();
  ok(
    (await A()
      .getByRole("button", { name: /^Añadir mi registro/ })
      .count()) === 0,
    "quien registró no repite",
  );
  await B()
    .getByRole("button", { name: /^Añadir mi registro/ })
    .click();
  ok(
    (await B()
      .getByText(/ya lo ha registrado\. Si coincide/)
      .count()) === 1,
    "aviso previo",
  );
  await fill(B());
  await submit(B()).click();
  await B().getByRole("alert").filter({ hasText: "no coincide con el de Laura Vidal" }).waitFor();
  ok((await A().getByText("Hay registros distintos. Lo decidirá administración.").count()) === 1, "A lo ve");
  await company();
  ok((await p.getByRole("alert").filter({ hasText: "1 discrepancia por resolver" }).count()) === 1, "alerta a administración");
  ok((await num("En discrepancia")) === 1 && (await num("Devoluciones pendientes")) === r0 - 1, "estadísticas en espera");
  await tab("Almacén");
  ok((await p.getByText("En espera por discrepancia").count()) === 1, "almacén en espera");
  await company();
  await section("Envíos");
  ok((await p.getByText("Bloqueado por discrepancia").count()) >= 2, "envíos bloqueados");
  ok(
    (await p.locator("li", { hasText: "Electro Nova · Centro · F-1001" }).getByRole("button", { name: "Aprobar y enviar" }).count()) === 0,
    "no se pueden aprobar",
  );
  await btn("Comparar y decidir").click();
  ok(
    (await p.getByRole("region", { name: "Comparación de F-1001" }).getByText("Distinto").filter({ visible: true }).count()) === 2,
    "diferencias marcadas",
  );
  ok(await btn("Validar versión", false).isDisabled(), "exige datos");
  await p.getByRole("radio", { name: /^La de Diego Ruiz/ }).check();
  await p.getByLabel("Responsable que decide").selectOption({ index: 1 });
  await p.getByLabel("Motivo de la decisión").fill("Confirmado con el cliente");
  await btn("Validar versión", false).click();
  ok(
    (await p.getByText(/validó la versión de/).count()) === 1 &&
      (await p.getByText("Validada", { exact: true }).count()) === 1 &&
      (await p.getByText("Descartada", { exact: true }).count()) === 1,
    "resuelta",
  );
  ok((await p.getByText(/valida la versión de Diego Ruiz.*Confirmado con el cliente/).count()) > 0, "historial de resolución");
  await section("Entregas");
  ok((await num("En discrepancia")) === 0 && (await num("Devoluciones pendientes")) === r0 - 1, "mercancía de la validada");
  await section("Envíos");
  ok(
    (await p.getByText("Bloqueado por discrepancia").count()) === 0 && (await p.getByText("Anulado", { exact: true }).count()) >= 2,
    "envíos anulados y nuevos",
  );
  await openDetail("Electro Nova · Centro");
  ok(
    (await dialog()
      .getByText(/F-1001_registro-entrega_version-descartada_laura-vidal\.pdf/)
      .count()) > 0,
    "versión descartada conservada",
  );
  await btn("Cerrar").click();

  /* 1. Otras opciones del asistente */
  await fresh();
  await btn("Configuración avanzada").click();
  await goto(3);
  await p.getByRole("radio", { name: "Por pedido" }).check();
  await tab("Trabajador");
  await stopBtn(A(), "Electro Nova · Centro").click();
  ok(
    (await A()
      .getByRole("button", { name: /^Confirmar Pedido P-/ })
      .count()) === 2,
    "por pedido",
  );
  await tab("Configurar");
  await btn("Configuración avanzada").click();
  await goto(3);
  await p.getByRole("radio", { name: "Por albarán" }).check();
  await tab("Trabajador");
  ok(
    (await A()
      .getByRole("button", { name: /^Confirmar Albarán A-/ })
      .count()) === 2,
    "por albarán",
  );
  await tab("Configurar");
  await btn("Configuración avanzada").click();
  await goto(3);
  await p.getByRole("radio", { name: /establecimiento/i }).check();
  await tab("Trabajador");
  await A().getByRole("button", { name: "Confirmar entrega" }).click();
  ok(
    (await A()
      .getByRole("checkbox", { name: /^He revisado F-/ })
      .count()) === 3 && (await submit(A()).isDisabled()),
    "por establecimiento",
  );
  await fresh();
  await btn("Configuración avanzada").click();
  await goto(2);
  await p.getByRole("checkbox", { name: "Coger trabajo sin asignar", exact: true }).check();
  await p.getByRole("checkbox", { name: "Planificación por fechas", exact: true }).uncheck();
  await p.getByRole("checkbox", { name: "Asignación automática por zona", exact: true }).check();
  await tab("Trabajador");
  ok((await A().getByRole("group", { name: "Día" }).count()) === 0, "sin selector de día");
  await btn("Coger", true, A()).click();
  await p.waitForTimeout(900);
  ok((await A().getByText("No queda ninguna.").count()) === 1, "coger entrega");
  await company();
  ok(
    (await btn("Asignar pendientes por zona", false).count()) === 1 && (await p.getByText("Zona Centro →").count()) === 1,
    "reglas de asignación",
  );

  /* Modalidad rápida */
  await fresh();
  await btn("Configuración avanzada").click();
  await goto(1);
  await p.getByRole("checkbox", { name: /^Solo quiero sustituir/ }).check();
  await tab("Trabajador");
  await btn("Nueva entrega", false, A()).click();
  await btn("Fotografiar documento", false, A()).click();
  await A()
    .getByRole("checkbox", { name: /He revisado el número/ })
    .check();
  const sig = A().getByRole("button", { name: "Usar firma de ejemplo" });
  if (await sig.count()) await sig.click();
  await btn("Confirmar y enviar", false, A()).click();
  await p.waitForTimeout(2500);
  ok(
    (await A()
      .getByLabel("Entregas enviadas")
      .getByText(/F-9001/)
      .count()) === 1,
    "enviada",
  );
  await company();
  ok(
    (await btn("Nueva entrega", false).count()) === 0 &&
      (await btn("Importar", false).count()) === 0 &&
      (await p.getByText(/Modalidad de envío rápido/).count()) === 1,
    "panel rápido",
  );
  await section("Envíos");
  ok((await p.getByText("Tienda Sol · F-9001").filter({ visible: true }).count()) === 1, "envío rápido");
  await section("Archivos");
  ok((await p.getByText("F-9001_documento.jpg").count()) === 1, "documento en archivo");

  /* Reiniciar */
  await btn("Reiniciar demostración", false).click();
  await btn("Sí, reiniciar").click();
  await p.getByRole("button", { name: "Empezar la demostración" }).waitFor();
  await company();
  ok((await p.getByText("F-9001").count()) === 0 && (await btn("Importar", false).count()) === 1, "reiniciado");

  ok(!ext.length, "peticiones externas " + ext.slice(0, 3));
  ok(!errs.length, "errores " + errs.slice(0, 3));
  await b.close();
})().then(() => fin(), fin);
