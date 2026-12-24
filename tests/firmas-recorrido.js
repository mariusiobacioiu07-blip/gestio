// Norma de firmas en el navegador: avisa antes de anular, conserva lo interno y nunca reaprovecha una firma.
const { BASE, AXE, abrirNavegador, contador, parte, medirPantalla } = require("./apoyo");
const { ok, fin } = contador();
(async () => {
  const b = await abrirNavegador();
  const abrir = async (ruta) => {
    const p = await (await b.newContext({ viewport: { width: 428, height: 926 }, reducedMotion: "reduce" })).newPage();
    p.setDefaultTimeout(8000);
    p.malos = [];
    p.on("request", (r) => !/^(data|blob):/.test(r.url()) && !r.url().startsWith(BASE) && p.malos.push(r.url()));
    p.on("pageerror", (e) => p.malos.push(e.message));
    p.on("console", (m) => m.type() === "error" && p.malos.push(m.text()));
    p.btn = (name, exact = false, raiz = p) => raiz.getByRole("button", { name, exact }).filter({ visible: true });
    p.tab = (n) => p.getByRole("navigation", { name: "Perspectivas de la demostración" }).getByRole("button", { name: n }).click();
    p.A = p.locator('[data-device="a"]');
    p.aviso = p.getByRole("dialog", { name: "Este cambio anula la firma" });
    p.dejar = async () => { await p.btn("Dejarlo como está", true, p.aviso).click(); await p.aviso.waitFor({ state: "hidden" }); };
    p.cambiar = async () => { await p.btn("Cambiar y firmar otra vez", true, p.aviso).click(); await p.aviso.waitFor({ state: "hidden" }); };
    p.avisa = async (que) => ok(await p.aviso.waitFor({ timeout: 3000 }).then(() => true, () => false), `no avisa antes de anular la firma: ${que}`);
    p.calla = async (que) => { await p.waitForTimeout(150); ok(!(await p.aviso.count()), `avisa sin motivo: ${que}`); };
    p.visita = async (tienda = "Electro Nova · Centro") => { await p.tab("Trabajador"); await p.A.locator("ol li").getByRole("button", { name: new RegExp(`^\\d+ ${tienda}`) }).click(); };
    p.abrirDemo = async () => { await p.goto(BASE + ruta); if (ruta === "/primer-acceso") return; await p.getByRole("navigation", { name: "Perspectivas de la demostración" }).waitFor(); const e = p.btn("Empezar la demostración"); if (await e.count()) await e.first().click(); };
    await p.abrirDemo();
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
  const firmada = async (zona) => (await zona.getByRole("img", { name: "Firma de ejemplo" }).count()) === 1;
  const recogidas = "/funcionalidades/recogidas/demo";
  try {
    if (parte === 0) {
      /* ---------- Entregas: una firma para tres facturas ---------- */
      const p = await abrir(recogidas);
      const A = p.A;
      await p.visita();
      await A.locator('[data-tour="confirmar"]').click();
      const C = A.locator('[data-tour="comprobantes"]'), resultado = A.getByLabel("Resultado de la entrega");
      const lista = await A.locator('[data-tour="que-se-firma"]').innerText();
      ok(["Entrega completa", "F-1001", "F-1002", "F-1003", "×"].every((x) => lista.includes(x)), `la lista no dice documentos y cantidades: ${lista}`);
      // El dibujo a mano también vale, y se borra al anularse.
      const lienzo = C.getByLabel("Zona para firmar con el dedo o el ratón");
      const trazo = async () => { await lienzo.scrollIntoViewIfNeeded(); const q = await lienzo.boundingBox(); await p.mouse.move(q.x + 20, q.y + 30); await p.mouse.down(); await p.mouse.move(q.x + 90, q.y + 60, { steps: 4 }); await p.mouse.up(); };
      const tinta = () => lienzo.evaluate((x) => x.getContext("2d").getImageData(0, 0, 600, 220).data.some((v, i) => i % 4 === 3 && v > 0));
      await trazo(); await trazo();
      ok(await tinta(), "la firma dibujada no se ve");

      // Lo que no se firma no molesta.
      for (const f of await C.getByRole("button", { name: /^(Hacer foto|Foto hecha|Añadir foto)/ }).all()) await f.click();
      await p.calla("fotografías");
      const quien = C.getByLabel("Nombre del receptor");
      if (await quien.count()) { await quien.fill("Ana de prueba"); await p.calla("completar el nombre"); }
      const todos = p.btn("Confirmar todos", true, A);
      if (await todos.count()) { await todos.click(); await p.calla("contar los productos"); }
      ok(await tinta(), "algo interno ha borrado la firma");

      // Cambiar el resultado: avisa antes y, si se deja, no cambia nada.
      await resultado.selectOption("rechazada");
      await p.avisa("cambiar el resultado");
      ok((await p.aviso.innerText()).includes("Todavía no ha cambiado nada"), "el aviso no dice que aún no ha cambiado nada");
      await revisar(p, "aviso de firma 428");
      await p.dejar();
      ok((await resultado.inputValue()) === "completa" && (await tinta()), "cancelar el aviso cambia algo");
      await resultado.selectOption("parcial");
      await p.avisa("entrega parcial");
      await p.cambiar();
      ok((await resultado.inputValue()) === "parcial" && !(await tinta()), "la firma sigue después de cambiar el resultado");
      ok((await C.getByText("Hay que firmar otra vez").count()) === 1 && (await A.locator('[data-tour="guardar"]').isDisabled()), "no pide otra firma");
      ok((await C.getByRole("button", { name: /Foto hecha/ }).count()) > 0, "se han perdido las fotos");
      await resultado.selectOption("completa");
      ok(!(await tinta()) && (await C.getByText("Hay que firmar otra vez").count()) === 1, "al volver atrás reaparece una firma ya anulada");

      // Observaciones: salen en el comprobante, así que se firman.
      await C.getByRole("button", { name: "Usar firma de ejemplo" }).click();
      ok((await C.getByText("Hay que firmar otra vez").count()) === 0, "sigue pidiendo firma después de firmar");
      const notas = C.getByLabel("Observaciones", { exact: true });
      if (await notas.count()) { await notas.pressSequentially("D"); await p.avisa("observaciones"); await p.cambiar(); await p.keyboard.type("ejado"); ok((await notas.inputValue()) === "Dejado", `el aviso descoloca lo que se estaba escribiendo: ${await notas.inputValue()}`); await p.calla("seguir escribiendo"); await C.getByRole("button", { name: "Usar firma de ejemplo" }).click(); }
      if (await quien.count()) { await quien.fill("Luis de prueba"); await p.avisa("otra persona"); await p.dejar(); ok((await quien.inputValue()) === "Ana de prueba", "cancelar cambia el nombre"); }
      if (await todos.count()) await todos.click();
      for (const c of await A.getByRole("checkbox", { name: /^He revisado F-/ }).all()) await c.check();
      await p.calla("revisar documentos");
      await revisar(p, "confirmación firmada 428");
      ok(await A.locator('[data-tour="guardar"]').isEnabled(), `no deja confirmar: ${(await A.innerText()).slice(-500)}`);
      await A.locator('[data-tour="guardar"]').click();
      limpia(p, "entregas");
    }

    if (parte === 1) {
      /* ---------- Una recogida, dos firmas ---------- */
      const p = await abrir(recogidas);
      const A = p.A, abre = (c, boton = /^Recoger/) => A.getByRole("region", { name: "Orden " + c }).getByRole("button", { name: boton }).click();
      const R = A.getByRole("group", { name: "Firma del repartidor" }), T = A.getByRole("group", { name: "Firma del comercio" });
      const firmar = async (g) => { if (await g.count()) await g.getByRole("button", { name: "Usar firma de ejemplo" }).click(); };
      await p.visita();
      await abre("R-2001");
      for (const s of await p.btn("Sí, cumple", true, A).all()) await s.click();
      const serie = p.btn("Escanear serie (simulado)", false, A);
      if (await serie.count()) await serie.first().click();
      await firmar(R);
      await A.getByLabel(/^Nota interna/).fill("Avisar a la oficina");
      await p.calla("nota interna");
      for (const f of await A.getByRole("button", { name: /^Foto de la mercancía/ }).all()) await f.click();
      await p.calla("foto");
      ok(await firmada(R), "una nota interna o una foto anula la firma");
      const danos = A.getByLabel("Tiene daños visibles").first();
      await danos.click();
      await p.avisa("daños");
      await p.dejar();
      ok(!(await danos.isChecked()) && (await firmada(R)), "cancelar deja marcados los daños");
      const obs = A.getByLabel(/^Observaciones de la tienda/);
      if (await obs.count()) { await obs.pressSequentially("X"); await p.avisa("observaciones de la tienda"); await p.dejar(); ok((await obs.inputValue()) === "", "cancelar deja escrito el texto"); }
      const num = A.getByLabel(/^Número de serie 1/).first();
      if (await num.count()) { await num.press("End"); await num.press("Z"); await p.avisa("número de serie"); await p.cambiar(); ok((await num.inputValue()).endsWith("Z"), "la serie no cambia al aceptarlo"); await num.press("Backspace"); ok(!(await firmada(R)), "al corregir la serie reaparece la firma anulada"); }
      ok(await p.btn("Guardar recogida", true, A).isDisabled(), "deja guardar con una firma anulada");
      await firmar(R);
      await revisar(p, "recogida firmada 428");
      await p.btn("Guardar recogida", true, A).click();
      await A.getByRole("article").waitFor();
      await p.btn("Volver a la visita", true, A).click();

      /* La firma propia de la visita: solo con un gesto suyo, y cae igual que las demás. */
      await abre("R-2002");
      ok(!(await firmada(R)), "la firma aparece puesta sin que nadie la ponga");
      const cumplen = await p.btn("Sí, cumple", true, A).all();
      for (const s of cumplen) await s.click();
      if (await serie.count()) await serie.first().click();
      for (const f of await A.getByRole("button", { name: /^Foto de la mercancía/ }).all()) await f.click();
      await p.btn("Usar mi firma de esta visita", true, A).click();
      await p.btn("No cumple", true, A).first().click();
      await p.avisa("una comprobación");
      await p.dejar();
      ok((await cumplen[0].getAttribute("aria-pressed")) === "true", "cancelar cambia la comprobación");
      await A.getByLabel("Tiene daños visibles").first().click();
      await p.avisa("daños con la firma reutilizada");
      await p.cambiar();
      ok(!(await firmada(R)) && (await p.btn("Usar mi firma de esta visita", true, A).count()) === 1, "la firma reutilizada sigue después de cambiar lo firmado");
      await p.btn("Usar mi firma de esta visita", true, A).click();
      await p.btn("Guardar recogida", true, A).click();
      ok((await A.getByRole("article").innerText()).includes("la misma que ya hizo en esta visita"), "el justificante no dice que es la misma firma");
      await p.btn("Volver a la visita", true, A).click();

      /* No se ha podido recoger: el motivo también se firma. */
      await abre("R-2003", /^No se ha podido/);
      await A.getByRole("radio").nth(1).check();
      await A.getByLabel(/^Detalle/).fill("Prueba");
      const nombre = A.getByLabel(/^Nombre de quien firma/);
      if (await nombre.count()) await nombre.fill("Ana de prueba");
      await firmar(R); await firmar(T);
      const hay = [(await R.count()) && (await firmada(R)), (await T.count()) && (await firmada(T))];
      ok(hay.some(Boolean), "no hay ninguna firma que probar");
      await A.getByRole("radio").nth(2).click();
      await p.avisa("otro motivo");
      await p.dejar();
      ok(await A.getByRole("radio").nth(1).isChecked(), "cancelar cambia el motivo");
      if ((await nombre.count()) && hay[1]) {
        await nombre.fill("Luis de prueba");
        await p.avisa("otra persona en la tienda");
        ok(!(await p.aviso.innerText()).includes("repartidor"), "el nombre de la tienda anula la firma del repartidor");
        await p.cambiar();
        ok(!(await firmada(T)) && (!hay[0] || (await firmada(R))), "no se anula solo la firma del comercio");
      }
      limpia(p, "recogidas");
    }

    if (parte === 2) {
      /* ---------- Una firma por documento y vuelta tras recargar ---------- */
      const p = await abrir("/primer-acceso");
      await p.btn("Entrar por primera vez").click();
      await p.btn("Prefiero elegir una plantilla").click();
      await p.btn("Elegir esta configuración Profesional").click();
      await p.btn("Entrar en mi panel").click();
      await p.getByRole("heading", { name: "Tu empresa, hoy" }).waitFor();
      await p.evaluate(() => { const g = JSON.parse(localStorage.getItem("gestio-configuracion")); Object.assign(g.config.values, { "control.firma": false }); localStorage.setItem("gestio-configuracion", JSON.stringify(g)); });
      const entrar = async () => { await p.goto(BASE + "/primer-acceso"); await p.btn("Entrar en mi panel").click(); await p.visita(); await p.A.locator('[data-tour="confirmar"]').click(); };
      await entrar();
      const A = p.A, F = (f) => A.getByRole("group", { name: `Firma de ${f}`, exact: true }), refs = ["F-1001", "F-1002", "F-1003"];
      await A.getByLabel("Resultado de la entrega").selectOption("parcial");
      for (const f of refs) await F(f).getByRole("button", { name: "Usar firma de ejemplo" }).click();
      await p.calla("firmar");
      // Se rechaza un producto de una sola factura.
      await A.getByRole("group", { name: /^Rechazadas de/ }).first().getByRole("button", { name: /^Sumar/ }).click();
      await p.avisa("rechazar un producto");
      ok((await p.aviso.innerText()).includes("F-1001") && !(await p.aviso.innerText()).includes("F-1002"), "el aviso no dice cuál se anula");
      await p.cambiar();
      ok(!(await firmada(F("F-1001"))) && (await firmada(F("F-1002"))) && (await firmada(F("F-1003"))), "no se anula solo la firma de la factura cambiada");
      await revisar(p, "una firma anulada de tres 428");
      // Al recargar vuelven las que valen y sigue faltando la otra.
      await entrar();
      ok((await A.getByText("Sigues donde lo dejaste").count()) === 1, "no recupera lo empezado");
      ok(!(await firmada(F("F-1001"))) && (await firmada(F("F-1002"))) && (await firmada(F("F-1003"))), "al recargar cambian las firmas");
      await A.getByLabel(/^Motivo del rechazo de/).first().selectOption("danado");
      await p.calla("el motivo de una factura sin firmar");
      // Un borrador que ya no coincide con lo firmado no trae su firma.
      await p.evaluate(() => { for (const k of Object.keys(sessionStorage).filter((x) => x.startsWith("gestio-a-medias"))) sessionStorage.setItem(k, sessionStorage.getItem(k).replace(/(F-1002: )\d+ × /, "$199 × ")); });
      await entrar();
      ok(!(await firmada(F("F-1002"))) && (await F("F-1002").getByText("Hay que firmar otra vez").count()) === 1 && (await firmada(F("F-1003"))), "acepta una firma hecha sobre otras cantidades");
      limpia(p, "firma por documento");

      /* Envío rápido, cuando una regla exige firma. */
      const q = await abrir("/funcionalidades/entregas/demo");
      const paso = async (n) => { for (let i = 0; i < 9; i++) { const c = +(await q.getByText(/Paso \d de \d/).first().innerText()).match(/\d/)[0]; if (c === n) return; await q.btn(c < n ? "Siguiente" : "Anterior", true).click(); } };
      await q.goto(BASE + "/funcionalidades/entregas/demo");
      await q.btn("Configuración avanzada").click();
      await paso(1);
      await q.getByRole("checkbox", { name: /^Solo quiero sustituir/ }).check();
      await paso(7);
      await q.locator("li").filter({ hasText: "Impedir la confirmación" }).getByRole("checkbox").first().check();
      await q.tab("Trabajador");
      await q.btn("Nueva entrega", false, q.A).click();
      await q.btn("Fotografiar documento", false, q.A).click();
      await q.A.getByRole("checkbox", { name: /He revisado el número/ }).check();
      await q.btn("Usar firma de ejemplo", true, q.A).click();
      await q.A.getByLabel("Cliente reconocido").press("End");
      await q.A.getByLabel("Cliente reconocido").press("X");
      await q.avisa("otro cliente en un envío rápido");
      await q.dejar();
      ok(await q.btn("Confirmar y enviar", false, q.A).isEnabled(), "cancelar quita la firma del envío rápido");
      await q.btn("Añadir otra página", false, q.A).click();
      await q.avisa("otra página");
      await q.cambiar();
      ok(await q.btn("Confirmar y enviar", false, q.A).isDisabled(), "envía una página que nadie ha firmado");
      limpia(q, "envío rápido");
    }
    await b.close();
    fin();
  } catch (e) {
    fin(e);
  }
})();
