// En el navegador: «Necesita tu decisión», empresa grande, asignación e importación masivas, almacén y consulta antes de confirmar.
const { BASE, AXE, abrirNavegador, contador, parte, medirPantalla } = require("./apoyo");
const { ok, fin } = contador();
(async () => {
  const b = await abrirNavegador();
  const abrir = async (ruta, ancho = 428, alto = 926) => {
    const p = await (await b.newContext({ viewport: { width: ancho, height: alto }, reducedMotion: "reduce" })).newPage();
    p.setDefaultTimeout(8000);
    p.malos = [];
    p.on("request", (r) => !/^(data|blob):/.test(r.url()) && !r.url().startsWith(BASE) && p.malos.push(r.url()));
    p.on("pageerror", (e) => p.malos.push(e.message));
    p.on("console", (m) => m.type() === "error" && p.malos.push(m.text()));
    await p.goto(BASE + ruta);
    p.btn = (name, exact = false, raiz = p) => raiz.getByRole("button", { name, exact }).filter({ visible: true });
    p.tab = (n) => p.getByRole("navigation", { name: "Perspectivas de la demostración" }).getByRole("button", { name: n }).click();
    p.sec = (grupo, n) => p.getByRole("group", { name: grupo }).getByRole("button", { name: n }).click();
    p.ventana = p.locator("dialog[open]");
    p.bandeja = p.locator('[data-tour="bandeja"]');
    p.fichas = p.bandeja.locator("ul > li").filter({ has: p.locator("h3") });
    p.pendientes = async () => Number((await p.btn(/^Por decidir \(/).innerText()).match(/\d+/)[0]);
    return p;
  };
  const panel = async (plantilla = "Profesional", ancho, alto) => {
    const p = await abrir("/primer-acceso", ancho, alto);
    await p.btn("Entrar por primera vez").click();
    await p.btn("Prefiero elegir una plantilla").click();
    await p.btn(`Elegir esta configuración ${plantilla}`).click();
    await p.btn("Entrar en mi panel").click();
    await p.getByRole("heading", { name: "Tu empresa, hoy" }).waitFor();
    return p;
  };
  const grande = async (p) => {
    await p.btn("Reiniciar").click();
    await p.btn("Probar con una empresa grande", true).click();
    await p.waitForFunction(() => /Por decidir \([1-9]\d\d\)/.test(document.body.innerText));
  };
  const revisar = async (p, nombre) => {
    const m = await medirPantalla(p);
    ok(m.sw <= 0 && m.dsw <= 0 && !m.out.length && !m.clipped.length && !m.textos.length, `${nombre}: ${JSON.stringify(m)}`);
    if (!(await p.evaluate(() => Boolean(window.axe)))) await p.addScriptTag({ path: AXE });
    const graves = await p.evaluate(async () => (await window.axe.run(document.querySelector("dialog[open]") || document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] })).violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 120)}`));
    ok(!graves.length, `${nombre}: ${graves}`);
  };
  /** Una pantalla no puede pintar miles de fichas: en un móvil dejaría de responder. */
  const ligera = async (p, nombre, max = 4500) => { const n = await p.evaluate(() => document.querySelectorAll("*").length); ok(n < max, `${nombre}: ${n} elementos en pantalla`); };
  const limpia = (p, nombre) => ok(!p.malos.length, `${nombre}: ${p.malos.slice(0, 2)}`);
  try {
    if (parte === 0) {
      /* ---------- La bandeja, con pocos asuntos ---------- */
      const p = await panel();
      await revisar(p, "bandeja 428");
      const antes = await p.pendientes();
      ok(antes > 0 && (await p.fichas.count()) === antes, "el contador no coincide con las fichas");
      ok((await p.getByRole("group", { name: "Apartado del panel" }).innerText()).includes(`Inicio (${antes} por decidir)`), "el apartado Inicio no dice cuántas hay");
      // Un tipo no se puede mezclar con otro.
      await p.fichas.filter({ hasText: "Mercancía no entregada" }).first().getByRole("checkbox").check();
      ok(await p.fichas.filter({ hasText: "Visita sin asignar" }).first().getByRole("checkbox").isDisabled(), "deja juntar decisiones distintas");
      const juntos = p.locator('[data-tour="resolver-juntos"]');
      const iguales = await p.fichas.filter({ hasText: "Mercancía no entregada" }).count();
      await p.btn(`Elegir los ${iguales} iguales`).click();
      ok((await juntos.innerText()).includes(`${iguales} elegidos`), "no elige los iguales");
      await revisar(p, "resolver juntos 428");
      await p.btn(/^Programar \d+ entregas/).click();
      await p.waitForFunction((n) => document.body.innerText.includes(`Por decidir (${n})`), antes - iguales);
      ok(true, "");
      // Resolver uno, abriendo su ficha.
      await p.fichas.filter({ hasText: "Visita sin asignar" }).first().getByRole("button", { name: /^Resolver/ }).click();
      ok((await p.locator('[data-tour="asignar-varias"]').innerText()).includes("Trabajador") || (await p.locator('[data-tour="asignar-varias"] select').count()) > 0, "no ofrece a quién asignarla");
      await p.locator('[data-tour="asignar-varias"] select').first().selectOption({ index: 2 });
      await p.btn(/^Confirmar: asignar 1 visita/).click();
      await p.waitForFunction((n) => document.body.innerText.includes(`Por decidir (${n})`), antes - iguales - 1);
      ok((await p.getByRole("group", { name: "Apartado del panel" }).innerText()).includes("sin asignar") === false, "la visita sigue sin asignar en su apartado");
      // Los avisos no suman.
      await p.btn(/^Avisos \(/).click();
      const avisos = await p.fichas.count();
      await p.fichas.filter({ hasText: "Incidencia abierta" }).first().getByRole("checkbox").check();
      await p.btn(/^Elegir los \d+ iguales/).click();
      await juntos.getByLabel(/^Cómo se/).fill("Hablado con las tiendas");
      await p.btn(/^Cerrar \d+ con esta explicación/).click();
      await p.waitForFunction((n) => { const m = document.body.innerText.match(/Avisos \((\d+)\)/); return m && Number(m[1]) < n; }, avisos);
      // Filtros.
      await p.btn(/^Por decidir \(/).click();
      await p.getByLabel("Buscar en la bandeja").fill("no existe nada así");
      ok((await p.bandeja.innerText()).includes("Nada coincide con estos filtros"), "la búsqueda vacía no lo dice");
      await p.getByLabel("Buscar en la bandeja").fill("");
      limpia(p, "bandeja");
      const o = await panel("Personalizada", 1440, 900);
      await revisar(o, "bandeja 1440");
      limpia(o, "bandeja 1440");
    }

    if (parte === 1) {
      /* ---------- Empresa grande: asignar, importar y consultar ---------- */
      const p = await panel();
      await grande(p);
      await revisar(p, "bandeja grande");
      await ligera(p, "bandeja grande");
      ok((await p.fichas.count()) === 20, "pinta todas las fichas de golpe");
      const antes = await p.pendientes();
      await p.getByLabel("Tipo de asunto").selectOption({ label: "Visita sin asignar (30)" });
      await p.fichas.first().getByRole("checkbox").check();
      await p.btn("Elegir los 30 iguales").click();
      const resumen = await p.locator('[data-tour="asignar-varias"]').innerText();
      ok(resumen.includes("Quien suele ir a cada cliente") && resumen.includes("Quedaría así"), "no propone a quien suele ir ni enseña cómo quedaría");
      await revisar(p, "asignar 30");
      await p.btn("Confirmar: asignar 30 visitas").click();
      await p.waitForFunction((n) => document.body.innerText.includes(`Por decidir (${n})`), antes - 30);
      ok((await p.getByText(/^30 visitas asignadas a \d+ jornadas\./).count()) === 1, "no confirma a cuántas jornadas van");
      // Ochenta recogidas con fecha y con quien suele ir: bajan ochenta, no se convierten en otras decisiones.
      await p.getByLabel("Tipo de asunto").selectOption({ label: "Recogida sin visita (80)" });
      await p.fichas.first().getByRole("checkbox").check();
      await p.btn("Elegir los 80 iguales").click();
      ok((await p.getByLabel(/^Quién va/).locator("option:checked").innerText()) === "Quien suele ir a cada tienda", "no propone a quien suele ir");
      await revisar(p, "programar 80");
      await p.btn("Programar 80 recogidas").click();
      await p.waitForFunction((n) => document.body.innerText.includes(`Por decidir (${n})`), antes - 110);
      // Importar un lote de 1.000 facturas para mañana, ya asignadas.
      await p.sec("Apartado del panel", /^Entregas/);
      await ligera(p, "entregas grande");
      await p.btn("Importar").click();
      await p.sec("Método de importación", "Excel");
      await p.btn("Abrir Excel de ejemplo").click();
      await p.getByLabel("¿Qué columna es el número de factura?").selectOption("Columna A · Nº factura");
      await p.btn("Continuar").click();
      await p.getByText("1001 registros leídos, 1000 listos, 1 duplicado.").waitFor();
      ok((await p.ventana.locator("li").first().innerText()).includes("Duplicada"), "lo que hay que mirar no va primero");
      const manana = await p.ventana.getByLabel("Para el día").evaluate((x) => { const d = new Date(x.value + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); });
      await p.ventana.getByLabel("Para el día").fill(manana);
      await p.ventana.getByLabel(/^Asignar a quien suele ir a cada cliente \(\d+ de 1000\)/).check();
      await revisar(p, "importar 1.000");
      await p.btn("Importar 1000 facturas").click();
      await p.getByText("1000 facturas añadidas.").waitFor();
      await p.getByLabel("Filtrar por fecha").fill(manana);
      ok((await p.getByRole("status").allInnerTexts()).some((t) => /^\d+ resultados$/.test(t) && parseInt(t) >= 400), "las importadas no están en su fecha");
      await p.btn("Quitar filtros").click();
      await p.getByPlaceholder("Buscar cliente o factura").fill("F-20500");
      ok((await p.getByRole("status").allInnerTexts()).includes("1 resultado"), "no encuentra una factura entre dos mil");
      await p.sec("Sección del panel", "Archivos");
      await p.getByLabel("Buscar en el archivo").fill("F-20004");
      ok((await p.getByText(/^\d+ archivos?\./).innerText()).length > 0, "el archivo no se puede buscar");
      await ligera(p, "archivos grande");
      for (const s of ["Pendientes", "Visitas", "Envíos", /^Por revisar/, "Órdenes"]) {
        if (s === "Pendientes") await p.sec("Apartado del panel", /^Recogidas/);
        await p.sec("Sección de recogidas", s);
        await ligera(p, `recogidas, ${s}`);
      }
      // El mismo tipo de archivo no vuelve a preguntar la columna.
      await p.sec("Apartado del panel", /^Entregas/);
      await p.btn("Importar").click();
      await p.sec("Método de importación", "Excel");
      await p.btn("Abrir Excel de ejemplo").click();
      await p.getByText("Leído con «Columna A · Nº factura», como la última vez.").waitFor();
      ok(await p.btn(/^Importar 0 facturas/).isDisabled(), "importar dos veces el mismo archivo duplica facturas");
      await p.ventana.getByRole("button", { name: "Cerrar", exact: true }).click();
      limpia(p, "empresa grande");
      /* ---------- Repartir el trabajo de una baja ---------- */
      await p.sec("Apartado del panel", /^Asignaciones/);
      await ligera(p, "asignaciones grande", 6000);
      await p.locator('[data-tour="jornadas"] button').first().click();
      await p.ventana.getByText("Repartir su trabajo entre varias jornadas").click();
      await p.ventana.getByLabel(/^Quién se encarga de las/).selectOption("repartir");
      const texto = await p.ventana.locator('[data-tour="asignar-varias"]').innerText();
      ok(texto.includes("Quedaría así"), "no enseña cómo quedaría el reparto");
      await revisar(p, "repartir una baja");
      await p.btn(/^Confirmar: pasar \d+ visitas/, false, p.ventana).click();
      await p.getByText(/visitas asignadas a \d+ jornadas\./).first().waitFor();
      await p.keyboard.press("Escape");
      /* ---------- Pasar solo tres visitas ---------- */
      await p.locator('[data-tour="jornadas"] button').nth(1).click();
      await p.ventana.getByLabel("Qué trabajo se pasa").selectOption("varias");
      ok(await p.btn("Pasar trabajo", true, p.ventana).isDisabled(), "deja pasar sin elegir ninguna");
      const lista = p.ventana.getByRole("group", { name: "Cuáles se pasan" }).getByRole("checkbox");
      const total = await lista.count();
      for (let i = 0; i < 3; i++) await lista.nth(i).check();
      await revisar(p, "pasar tres visitas");
      await p.btn("Pasar 3 visitas", true, p.ventana).click();
      await p.keyboard.press("Escape");
      await p.locator('[data-tour="jornadas"] button').nth(1).click();
      ok((await p.ventana.getByLabel("Qué trabajo se pasa").locator("option").first().innerText()).includes(`Todo: ${total - 3} `), "no se han pasado exactamente tres");
      await p.keyboard.press("Escape");
      /* ---------- Almacén ---------- */
      await p.tab("Almacén");
      await ligera(p, "almacén grande");
      await revisar(p, "almacén grande");
      await p.btn("Llega de recogidas").click();
      const todo = p.locator('[data-tour="todo-llegado-recogidas"]');
      ok((await todo.count()) > 1, "la carga de vehículos distintos sale junta");
      const transito = p.locator("dl div").filter({ hasText: "Uds. en tránsito" }).locator("dd");
      const uds = Number(await transito.innerText());
      const lleva = Number((await todo.first().innerText()).match(/\((\d+)/)[1]);
      await todo.first().click();
      await p.waitForFunction((n) => [...document.querySelectorAll("dl div")].some((x) => x.innerText.includes("Uds. en tránsito") && parseInt(x.querySelector("dd").innerText) === n), uds - lleva);
      await revisar(p, "almacén de recogidas grande");
      limpia(p, "empresa grande, final");
    }

    if (parte === 2) {
      /* ---------- Todo a la vista antes de «Confirmar entrega», en las tres plantillas ---------- */
      for (const plantilla of ["Esencial", "Profesional", "Personalizada"]) {
        const p = await panel(plantilla);
        await p.tab("Trabajador");
        const A = p.locator('[data-device="a"]');
        const quien = p.getByLabel("¿De quién es el móvil?");
        for (const o of await quien.locator("option").evaluateAll((l) => l.map((x) => x.value))) {
          await quien.selectOption(o);
          const parada = A.locator("ol li").getByRole("button", { name: /^\d+ Supermercado La Plaza/ });
          if (await parada.count()) { await parada.first().click(); break; }
        }
        const nombre = `consultar, ${plantilla}`;
        await A.locator('button[data-tour="confirmar"]').first().click();
        const boton = p.btn("Confirmar entrega", true, A);
        ok((await boton.count()) === 1, `${nombre}: no está «Confirmar entrega»`);
        const resumen = await A.locator('[data-tour="vas-a-confirmar"]').innerText();
        ok(/Vas a confirmar: \d+ unidades de \d+ productos?, F-\d+/.test(resumen.replace(/\s+/g, " ")), `${nombre}: el resumen no dice cuánto ni de qué factura (${resumen})`);
        const estado = await A.locator('[data-tour="resultado"] select').inputValue();
        await p.btn("Ver productos y documentos", true, A).first().click();
        const m = p.locator('[data-tour="mercancia"]').filter({ visible: true }).first();
        const t = (await m.innerText()).replace(/\s+/g, " ");
        ok(/\d+ × /.test(t) || /unidades/.test(t), `${nombre}: no se ven productos y cantidades`);
        ok(/factura/i.test(t) || (await p.btn(/factura|documentos/i).count()) > 0, `${nombre}: no se llega a la factura`);
        await p.btn(/^Ver (los \d+ documentos|la factura|factura)/).first().click();
        const visor = p.locator("dialog[data-viewer][open]");
        await visor.waitFor();
        const docs = (await visor.innerText()).replace(/\s+/g, " ");
        ok(/Factura/i.test(docs), `${nombre}: el visor no enseña la factura`);
        const albaran = await visor.evaluate((d) => /albar[aá]n/i.test(d.innerText) || [...d.querySelectorAll("option,button")].some((x) => /albar[aá]n/i.test(x.textContent + (x.getAttribute("aria-label") ?? ""))));
        ok(albaran, `${nombre}: desde el visor no se llega al albarán`);
        await visor.getByRole("button", { name: /^Cerrar/ }).first().click();
        while (await p.ventana.count()) await p.ventana.last().getByRole("button", { name: /^Cerrar/ }).first().click();
        ok((await A.locator('[data-tour="resultado"] select').inputValue()) === estado && (await boton.count()) === 1, `${nombre}: consultar cambia o confirma algo`);
        await revisar(p, nombre);
        if (plantilla === "Profesional") {
          // El motivo ya se ha elegido: la observación obligatoria no se teclea.
          await A.locator('[data-tour="resultado"] select').selectOption("ausente");
          const frase = A.getByRole("group", { name: "Frases frecuentes" }).getByRole("button").first();
          const escrito = await frase.innerText();
          ok((await A.getByLabel("Observaciones").inputValue()) === "" && (await p.btn("Registrar resultado", true, A).isDisabled()), "la observación se rellena sola");
          await frase.click();
          ok((await A.getByLabel("Observaciones").inputValue()) === escrito && (await p.btn("Registrar resultado", true, A).isEnabled()), "la frase elegida no queda escrita");
        }
        limpia(p, nombre);
        await p.context().close();
      }
      /* ---------- No escribir dos veces lo que ya se sabe ---------- */
      const p = await abrir("/funcionalidades/recogidas/demo");
      const empezar = p.btn("Empezar la demostración");
      if (await empezar.count()) await empezar.first().click();
      await p.tab("Trabajador");
      const A = p.locator('[data-device="a"]');
      await A.locator("ol li").getByRole("button", { name: /^\d+ Electro Nova · Centro/ }).click();
      const orden = (c) => A.getByRole("region", { name: "Orden " + c });
      // Sin recogida: quién firmó otras veces, a una pulsación.
      await orden("R-2002").getByRole("button", { name: /^No se ha podido/ }).click();
      await A.getByRole("radio", { name: /^Falta el embalaje/ }).check();
      await A.getByRole("group", { name: "Personas de esta tienda" }).getByRole("button").first().click();
      const receptor = A.getByLabel(/^Nombre de quien firma/);
      const puesto = await receptor.inputValue();
      ok(puesto.length > 0, "la sugerencia no rellena el nombre");
      await A.getByRole("button", { name: "Volver y seguir después" }).click();
      await orden("R-2002").getByRole("button", { name: /^No se ha podido/ }).click();
      ok((await receptor.inputValue()) === puesto && (await A.getByRole("radio", { name: /^Falta el embalaje/ }).isChecked()) && (await A.getByText("Sigues donde lo dejaste").count()) === 1, "al volver se pierde lo escrito");
      await A.getByRole("button", { name: "Volver y seguir después" }).click();
      await orden("R-2003").getByRole("button", { name: /^Recoger/ }).click();
      const firma = A.getByRole("group", { name: "Firma del repartidor" });
      ok((await A.getByRole("button", { name: "Usar mi firma de esta visita" }).count()) === 0, "ofrece una firma que todavía no existe");
      for (const s of await p.btn("Sí, cumple", true, A).all()) await s.click();
      const serie = p.btn("Escanear serie (simulado)", false, A);
      if (await serie.count()) await serie.first().click();
      for (const f of await A.getByRole("button", { name: /^Foto de la mercancía/ }).all()) await f.click();
      await firma.getByRole("button", { name: "Usar firma de ejemplo" }).click();
      await p.btn("Guardar recogida", true, A).click();
      await p.btn("Volver a la visita", false, A).click();
      await orden("R-2001").getByRole("button", { name: /^Recoger/ }).click();
      await A.getByRole("button", { name: "Usar mi firma de esta visita" }).click();
      ok((await A.getByRole("button", { name: "Usar mi firma de esta visita" }).count()) === 0, "la firma propia no queda puesta");
      ok((await A.getByRole("button", { name: /firma .*comercio.* de esta visita/i }).count()) === 0, "reutiliza la firma del comercio");
      await revisar(p, "recogida con sugerencias");
      limpia(p, "recogida con sugerencias");
    }
    await b.close();
    fin();
  } catch (e) {
    fin(e);
  }
})();
