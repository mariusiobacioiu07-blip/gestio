// En el navegador: recogidas juntas, cierre automático, guardado automático, firma conjunta, resumen del día, listas pegadas, avisos pospuestos y preparar el día.
const { BASE, AXE, abrirNavegador, contador, parte, medirPantalla } = require("./apoyo");
const { ok, fin } = contador();
(async () => {
  const b = await abrirNavegador();
  const abrir = async (ruta, ancho = 428, alto = 926) => {
    const p = await (await b.newContext({ viewport: { width: ancho, height: alto }, reducedMotion: "reduce", acceptDownloads: true })).newPage();
    p.setDefaultTimeout(8000);
    p.malos = [];
    p.on("request", (r) => !/^(data|blob):/.test(r.url()) && !r.url().startsWith(BASE) && p.malos.push(r.url()));
    p.on("pageerror", (e) => p.malos.push(e.message));
    p.on("console", (m) => m.type() === "error" && p.malos.push(m.text()));
    p.btn = (name, exact = false, raiz = p) => raiz.getByRole("button", { name, exact }).filter({ visible: true });
    p.tab = (n) => p.getByRole("navigation", { name: "Perspectivas de la demostración" }).getByRole("button", { name: n }).click();
    p.sec = (grupo, n) => p.getByRole("group", { name: grupo }).getByRole("button", { name: n }).click();
    p.A = p.locator('[data-device="a"]');
    p.abrirDemo = async () => { await p.goto(BASE + ruta); if (ruta === "/primer-acceso") return; const e = p.btn("Empezar la demostración"); await p.getByRole("navigation", { name: "Perspectivas de la demostración" }).waitFor(); if (await e.count()) await e.first().click(); };
    await p.abrirDemo();
    return p;
  };
  const panel = async (ancho, alto) => {
    const p = await abrir("/primer-acceso", ancho, alto);
    await p.btn("Entrar por primera vez").click();
    await p.btn("Prefiero elegir una plantilla").click();
    await p.btn("Elegir esta configuración Profesional").click();
    await p.btn("Entrar en mi panel").click();
    await p.getByRole("heading", { name: "Tu empresa, hoy" }).waitFor();
    return p;
  };
  const revisar = async (p, nombre) => {
    const m = await medirPantalla(p);
    ok(m.sw <= 0 && m.dsw <= 0 && !m.out.length && !m.clipped.length && !m.textos.length, `${nombre}: ${JSON.stringify(m)}`);
    if (!(await p.evaluate(() => Boolean(window.axe)))) await p.addScriptTag({ path: AXE });
    const graves = await p.evaluate(async () => (await window.axe.run(document.querySelector("dialog[open]") || document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] })).violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 160)}`));
    ok(!graves.length, `${nombre}: ${graves}`);
  };
  const limpia = (p, nombre) => ok(!p.malos.length, `${nombre}: ${p.malos.slice(0, 2)}`);
  const recogidas = "/funcionalidades/recogidas/demo";
  const visita = (p, tienda) => p.A.locator("ol li").getByRole("button", { name: new RegExp(`^\\d+ ${tienda}`) }).click();
  try {
    if (parte === 0) {
      /* ---------- Varias recogidas, una firma y un guardado ---------- */
      const p = await abrir(recogidas);
      const A = p.A;
      await p.tab("Trabajador");
      await visita(p, "Electro Nova · Centro");
      await p.btn("Recoger las 3 juntas", true, A).click();
      const ficha = (c) => A.getByRole("region", { name: "Recogida " + c });
      await A.getByRole("checkbox", { name: /^Recoger R-2003/ }).uncheck();
      ok((await A.locator('[data-tour="firma-cubre"]').innerText()).includes("No cubre R-2003"), "no dice qué orden queda fuera de la firma");
      ok(await p.btn("Guardar 2 recogidas", true, A).isDisabled(), "deja guardar sin las comprobaciones");
      for (const c of ["R-2001", "R-2002"]) {
        for (const s of await p.btn("Sí, cumple", true, ficha(c)).all()) await s.click();
        for (const s of await p.btn("Escanear serie (simulado)", false, ficha(c)).all()) await s.click();
        await p.btn(`Foto de ${c}`, true, ficha(c)).click();
      }
      ok(await p.btn("Guardar 2 recogidas", true, A).isDisabled(), "deja guardar sin la firma obligatoria");
      await revisar(p, "recogidas juntas 428");
      // Salir y recargar no pierde nada, y no cuenta como hecho.
      ok((await A.locator('[data-tour="guardado-automatico"]').innerText()).includes("siguen pendientes"), "no aclara que guardado no es hecho");
      await p.btn("Volver y seguir después", true, A).click();
      await p.btn("Mi jornada", true, A).click();
      ok((await A.locator("ol li").filter({ hasText: "Electro Nova · Centro" }).innerText()).includes("A medias"), "la lista no dice que está a medias");
      await p.abrirDemo();
      await p.tab("Trabajador");
      await visita(p, "Electro Nova · Centro");
      await p.btn("Recoger las 3 juntas", true, A).click();
      ok((await A.getByText("Sigues donde lo dejaste").count()) === 1 && !(await A.getByRole("checkbox", { name: /^Recoger R-2003/ }).isChecked()), "al recargar se pierde lo empezado");
      await A.getByRole("group", { name: "Firma del repartidor" }).getByRole("button", { name: "Usar firma de ejemplo" }).click();
      // La firma vale para lo que se veía al firmar: añadir otra orden obliga a firmar de nuevo.
      ok(await p.btn("Guardar 2 recogidas", true, A).isEnabled(), "no deja guardar con todo completo");
      // Avisa antes de anularla. Dejarlo como estaba conserva la firma; cambiarlo, no, aunque después se deshaga.
      const R2003 = A.getByRole("checkbox", { name: /^Recoger R-2003/ }), avisoFirma = p.getByRole("dialog", { name: "Este cambio anula la firma" }), otraVez = A.getByRole("group", { name: "Firma del repartidor" }).getByRole("button", { name: "Usar firma de ejemplo" });
      await R2003.click();
      await p.btn("Dejarlo como está", true, avisoFirma).click();
      ok(!(await R2003.isChecked()) && (await p.btn("Guardar 2 recogidas", true, A).isEnabled()), "rechazar el aviso cambia las órdenes o quita la firma");
      await R2003.click();
      await p.btn("Cambiar y firmar otra vez", true, avisoFirma).click();
      ok((await R2003.isChecked()) && (await A.getByText("Hay que firmar otra vez").count()) === 1 && (await otraVez.count()) === 1, "la firma pasa a cubrir una orden que no se había enseñado");
      await R2003.uncheck();
      ok((await otraVez.count()) === 1 && (await p.btn("Guardar 2 recogidas", true, A).isDisabled()), "al deshacer el cambio reaparece una firma ya anulada");
      await otraVez.click();
      await p.btn("Guardar 2 recogidas", true, A).click();
      const papel = A.getByRole("article", { name: "Justificante conjunto de recogida" });
      await papel.waitFor();
      const texto = await papel.innerText();
      ok(texto.includes("Una sola firma para R-2001 y R-2002") && !texto.includes("R-2003"), "el justificante no dice qué cubre la firma");
      await A.getByText("Justificante de cada orden").click();
      ok((await A.getByRole("article").count()) === 3, "cada orden no conserva su justificante");
      await revisar(p, "justificante conjunto 428");
      // Lo siguiente de la tienda, sin buscarlo.
      ok((await p.btn("Siguiente recogida: R-2003", true, A).count()) === 1, "no propone la recogida que queda");
      await p.btn("Volver a la visita", true, A).click();
      ok((await A.getByRole("region", { name: "Orden R-2003" }).getByRole("button", { name: /^Recoger/ }).count()) === 1, "la que se dejó fuera no sigue pendiente");
      ok((await p.btn(/^Recoger las \d+ juntas/, false, A).count()) === 0, "ofrece juntar una sola");
      limpia(p, "recogidas juntas");
    }

    if (parte === 1) {
      /* ---------- La visita se cierra sola y se puede reabrir ---------- */
      const p = await abrir(recogidas);
      const A = p.A;
      await p.tab("Trabajador");
      await visita(p, "Electro Nova · Centro");
      await A.locator('[data-tour="confirmar"]').click();
      for (let i = 0; i < 6 && !(await A.locator('[data-tour="firma-cubre"]').count()); i++) await A.locator('[data-tour="resultado"]').getByRole("button").first().click();
      const cubre = await A.locator('[data-tour="firma-cubre"]').innerText();
      ok(["F-1001", "F-1002", "F-1003"].every((f) => cubre.includes(f)), `la firma no dice qué facturas cubre: ${cubre}`);
      limpia(p, "firma conjunta");

      const q = await abrir(recogidas);
      await q.tab("Trabajador");
      await visita(q, "Electro Nova · Centro");
      const tres = ["R-2001", "R-2002", "R-2003"];
      for (const c of tres) {
        await q.A.getByRole("region", { name: "Orden " + c }).getByRole("button", { name: /^No se ha podido/ }).click();
        await q.A.getByRole("radio").first().check();
        for (const g of await q.A.getByRole("group", { name: /^Firma del/ }).all()) await g.getByRole("button", { name: "Usar firma de ejemplo" }).click();
        const quien = q.A.getByLabel(/^Nombre de quien firma/);
        if (await quien.count()) await quien.fill("Persona de prueba");
        const falta = q.A.getByLabel("No se puede obtener");
        if (await falta.count()) { await falta.check(); await q.A.getByLabel("Por qué falta").fill("Prueba"); }
        await q.btn("Guardar visita", true, q.A).click();
        await q.A.getByRole("article").waitFor();
        await q.btn("Volver a la visita", true, q.A).click();
      }
      ok((await q.A.getByRole("button", { name: "Terminar visita" }).count()) === 1, "se ha cerrado con facturas sin registrar");
      await q.A.locator('[data-tour="confirmar"]').click();
      const C = q.A.locator('[data-tour="comprobantes"]');
      for (const f of await C.getByRole("button", { name: /^(Foto|Hacer foto|Añadir foto)/ }).all()) await f.click();
      for (const f of await C.getByRole("button", { name: "Usar firma de ejemplo" }).all()) await f.click();
      const recibe = C.getByLabel(/^Nombre/);
      if (await recibe.count()) await recibe.first().fill("Persona de prueba");
      for (const f of await q.A.getByRole("button", { name: /^Confirmar todos|^Está todo/ }).all()) await f.click();
      ok(await q.A.locator('[data-tour="guardar"]').isEnabled(), `falta algo por rellenar: ${(await q.A.innerText()).slice(-600)}`);
      await q.A.locator('[data-tour="guardar"]').click();
      // No quedaba nada más: vuelve a la lista con la visita hecha, sin pulsar «Terminar visita».
      await q.A.getByRole("heading", { name: "Mi jornada" }).waitFor();
      const hecha = q.A.locator("ol li").filter({ hasText: "Electro Nova · Centro" });
      ok((await q.A.getByText(/visita cerrada/).count()) === 1, "no avisa de que la visita se ha cerrado");
      ok((await hecha.innerText()).includes("Hecha"), "la visita no figura como hecha");
      await hecha.getByRole("button").first().click();
      ok((await q.A.getByText("se ha cerrado sola").count()) === 1 && (await q.A.getByRole("button", { name: "Terminar visita" }).count()) === 0, "la ficha no lo explica");
      await revisar(q, "visita cerrada sola 428");
      await q.btn("Sigo aquí: volver a abrirla", true, q.A).click();
      ok((await q.A.getByRole("button", { name: "Terminar visita" }).count()) === 1, "no se puede volver a abrir");
      await q.btn("Mi jornada", true, q.A).click();
      await q.btn("Ver el resumen de hoy", true, q.A).click();
      const parte = await q.A.locator('[data-tour="resumen-jornada"]').innerText();
      ok(/3 sin recoger/.test(parte) && /3 completas/.test(parte), `el resumen no cuenta lo registrado: ${parte.slice(0, 300)}`);
      await revisar(q, "resumen del móvil 428");
      limpia(q, "cierre automático");

      const r = await abrir(recogidas);
      await r.tab("Empresa");
      await r.tab("Trabajador");
      ok((await r.A.getByRole("button", { name: "Ver el resumen de hoy" }).count()) === 0, "ofrece un resumen sin nada hecho");
      limpia(r, "jornada");
    }

    if (parte === 3) {
      /* ---------- Si la empresa pide una firma por documento ---------- */
      const p = await panel();
      await p.evaluate(() => { const g = JSON.parse(localStorage.getItem("gestio-configuracion")); Object.assign(g.config.values, { "control.firma": false, "justificante.juntas": false }); localStorage.setItem("gestio-configuracion", JSON.stringify(g)); });
      await p.goto(BASE + "/primer-acceso");
      await p.btn("Entrar en mi panel").click();
      await p.tab("Trabajador");
      await visita(p, "Electro Nova · Centro");
      ok((await p.btn(/^Recoger las \d+ juntas/, false, p.A).count()) === 0, "ofrece recoger juntas aunque la empresa lo ha quitado");
      await p.A.locator('[data-tour="confirmar"]').click();
      for (const f of ["F-1001", "F-1002", "F-1003"]) ok((await p.A.getByRole("group", { name: `Firma de ${f}`, exact: true }).count()) === 1, `no pide la firma de ${f}`);
      await p.btn("Confirmar todos", true, p.A).click();
      await p.btn("Usar firma de ejemplo", true, p.A).first().click();
      ok(await p.A.locator('[data-tour="guardar"]').isDisabled(), "una firma vale para todas aunque la empresa pide una por documento");
      await revisar(p, "firma por documento 428");
      limpia(p, "firma por documento");
    }

    if (parte === 2) {
      /* ---------- Resumen, avisos pospuestos, listas y preparar el día ---------- */
      const p = await panel();
      await p.sec("Apartado del panel", "Resumen del día");
      const informe = p.locator('[data-tour="resumen-dia"]');
      const total = await informe.innerText();
      ok(["Facturas registradas", "Recogidas registradas", "Sin registrar", "Rechazos", "Mercancía pendiente", "Incidencias", "Justificantes"].every((x) => total.includes(x)), "faltan apartados en el resumen");
      await revisar(p, "resumen del día 428");
      const [bajada] = await Promise.all([p.waitForEvent("download"), p.btn("Descargar PDF").click()]);
      ok(/^resumen_\d{4}-\d\d-\d\d\.pdf$/.test(bajada.suggestedFilename()), "el PDF no se descarga");
      await p.getByLabel("Jornada del resumen").selectOption({ index: 1 });
      ok((await informe.innerText()) !== total, "elegir una jornada no cambia el resumen");

      await p.sec("Apartado del panel", /^Inicio/);
      const pend = await p.btn(/^Por decidir \(/).innerText();
      ok((await p.locator('[data-tour="bandeja"] ul > li').filter({ hasText: "Urgente" }).locator('[data-tour="posponer"]').count()) === 0, "deja posponer algo urgente");
      await p.btn(/^Avisos \(/).click();
      const avisos = Number((await p.btn(/^Avisos \(/).innerText()).match(/\d+/)[0]);
      await p.locator('[data-tour="posponer"]').first().click();
      await revisar(p, "posponer 428");
      await p.btn("Mañana", true).click();
      ok((await p.btn(`Avisos (${avisos - 1})`, true).count()) === 1 && (await p.btn("Pospuestos (1)", true).count()) === 1, "no se aparta el aviso");
      ok((await p.btn(/^Por decidir \(/).innerText()) === pend, "posponer cambia lo que hay que decidir");
      await p.btn("Pospuestos (1)", true).click();
      await revisar(p, "pospuestos 428");
      await p.btn(/^Verlo ya/).click();
      ok((await p.btn(`Avisos (${avisos})`, true).count()) === 1, "no se recupera el aviso");

      await p.sec("Apartado del panel", "Entregas");
      await p.btn("Nueva entrega").click();
      const v = p.locator("dialog[open]");
      await v.getByLabel("Número de factura").fill("F-9001");
      await v.locator('[data-tour="pegar-lista"]').click();
      await v.getByLabel("Lista de productos").fill("3 x Silla tapizada\nTV 55\nMesa de centro, 1");
      ok(await v.getByRole("button", { name: "Añadir 3 productos" }).isDisabled(), "añade líneas dudosas sin mirarlas");
      await revisar(p, "pegar una lista 428");
      // Quién va viene propuesto y a la vista; si la persona elige otra cosa, manda la persona.
      const quien = v.getByLabel(/^Asignar a/);
      ok((await quien.inputValue()) !== "" && (await v.getByText("Propuesto: suele ir a este cliente").count()) === 1, "no propone a quien suele ir");
      await quien.selectOption("");
      ok((await quien.inputValue()) === "" && (await v.getByText(/^Propuesto/).count()) === 0, "no respeta «Sin asignar»");
      await v.getByRole("button", { name: "Es parte del nombre" }).click();
      await v.getByRole("button", { name: "Añadir 3 productos" }).click();
      const linea = async (n) => [await v.getByLabel(`Producto ${n}`, { exact: true }).inputValue(), await v.getByLabel(`Cantidad ${n}`, { exact: true }).inputValue()].join("|");
      ok((await linea(1)) === "Silla tapizada|3" && (await linea(2)) === "TV 55|1" && (await linea(3)) === "Mesa de centro|1", "la lista no queda como se ha revisado");
      // Cerrar por error no obliga a repetirlo.
      await v.getByRole("button", { name: "Cerrar", exact: true }).click();
      await p.btn("Nueva entrega").click();
      ok((await v.getByLabel("Número de factura").inputValue()) === "F-9001" && (await linea(3)) === "Mesa de centro|1", "al cerrar la ficha se pierde lo escrito");
      await v.getByRole("button", { name: "Crear entrega" }).click();
      await p.getByText("1 factura añadida").waitFor();
      await p.btn("Nueva entrega").click();
      ok((await v.getByLabel("Número de factura").inputValue()) === "", "lo ya creado reaparece como borrador");
      await v.getByRole("button", { name: "Cerrar", exact: true }).click();
      limpia(p, "oficina");
    }

    if (parte === 3) {
      const p = await panel();
      await p.btn("Reiniciar").click();
      await p.btn("Probar con una empresa grande", true).click();
      await p.waitForFunction(() => /Por decidir \([1-9]\d\d\)/.test(document.body.innerText));
      await p.sec("Apartado del panel", /^Asignaciones/);
      const caja = p.locator('[data-tour="preparar-dia"]');
      const sin = () => p.locator('[data-tour="sin-asignar"]').count();
      ok((await sin()) === 1, "la empresa grande no tiene visitas sin asignar");
      await caja.getByRole("button", { name: /^Hacerlo como el/ }).click();
      const plan = await caja.innerText();
      ok(/Visitas sin asignar \(30\)/.test(plan) && plan.includes("No se crea ni se borra ninguna visita"), `la propuesta no se explica: ${plan.slice(0, 300)}`);
      ok((await sin()) === 1, "mirar la propuesta ya asigna");
      await revisar(p, "preparar el día 428");
      await caja.getByRole("button", { name: "Preparar así" }).click();
      await p.getByText(/^Día preparado como el/).waitFor();
      ok((await sin()) === 0, "quedan visitas sin asignar");
      ok((await caja.innerText()).includes("Ya está organizado"), "vuelve a proponer lo mismo");
      limpia(p, "preparar el día");
    }
    await b.close();
    fin();
  } catch (e) {
    fin(e);
  }
})();
