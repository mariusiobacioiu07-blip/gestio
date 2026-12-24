// Mercancía y documentos en el navegador: Entregas, permisos y Recogidas con el panel de primer acceso.
const fs = require("node:fs");
const { BASE, AXE, abrirNavegador, contador, parte, medirPantalla, rutaCaptura } = require("./apoyo");
const { ok, fin } = contador();
const F = BASE + "/funcionalidades";
(async () => {
  const b = await abrirNavegador();
  const abiertas = [];
  const abrir = async (url, ancho = 428, alto = 926) => {
    const ctx = await b.newContext({
      viewport: { width: ancho, height: alto },
      reducedMotion: "reduce",
      hasTouch: true,
      acceptDownloads: true,
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    p.malos = [];
    p.on("request", (r) => !/^(data|blob):/.test(r.url()) && !r.url().startsWith(BASE) && p.malos.push(r.url()));
    p.on("pageerror", (e) => p.malos.push(e.message));
    p.on("console", (m) => m.type() === "error" && p.malos.push(m.text()));
    abiertas.push(p);
    await p.goto(url);
    p.btn = (name, exact = false, raiz = p) => raiz.getByRole("button", { name, exact }).filter({ visible: true });
    p.tab = (n) => p.getByRole("navigation", { name: "Perspectivas de la demostración" }).getByRole("button", { name: n }).click();
    p.A = p.locator('[data-device="a"]');
    p.B = p.locator('[data-device="b"]');
    p.visor = p.locator("dialog[data-viewer][open]");
    p.mercancia = (raiz = p.A) => raiz.locator('[data-tour="mercancia"]').filter({ visible: true }).first();
    p.visita = async (tienda, f = p.A) => {
      const volver = f.getByRole("button", { name: "Mi jornada" });
      if (await volver.count()) await volver.click();
      await f
        .locator("ol li")
        .getByRole("button", { name: new RegExp("^\\d+ " + tienda) })
        .click();
    };
    p.vista = (n, raiz = p.mercancia()) =>
      raiz
        .getByRole("group", { name: /^Ver la mercancía/ })
        .getByRole("button", { name: n, exact: true })
        .click();
    /** Abre la visita en el móvil de quien la tenga. */
    p.buscar = async (tienda) => {
      const quien = p.getByLabel("¿De quién es el móvil?");
      for (const o of await quien.locator("option").evaluateAll((l) => l.map((x) => x.value))) {
        await quien.selectOption(o);
        const parada = p.A.locator("ol li").getByRole("button", { name: new RegExp("^\\d+ " + tienda) });
        if (!(await parada.count())) continue;
        await parada.first().click();
        return true;
      }
      return false;
    };
    p.empezar = () => p.btn("Empezar la demostración").click();
    return p;
  };
  const plano = async (l) => (await l.innerText()).replace(/\s+/g, " ");
  const revisar = async (p, nombre) => {
    const m = await medirPantalla(p);
    ok(m.sw <= 0 && m.dsw <= 0 && !m.out.length && !m.clipped.length && !m.textos.length, `${nombre}: ${JSON.stringify(m)}`);
    const bajos = await p.evaluate(() =>
      [
        ...(document.querySelector("dialog[open]") || document.body).querySelectorAll(
          '[data-tour="mercancia"] button, [data-viewer] button, [data-tour="mercancia"] summary',
        ),
      ]
        .filter((x) => x.offsetParent && x.getBoundingClientRect().height < 40)
        .map((x) => x.textContent.slice(0, 30)),
    );
    ok(!bajos.length, `${nombre}: botones pequeños ${bajos}`);
    if (!(await p.evaluate(() => Boolean(window.axe)))) await p.addScriptTag({ path: AXE });
    const graves = await p.evaluate(async () =>
      (
        await window.axe.run(document.querySelector("dialog[open]") || document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa"] })
      ).violations.map((v) => `${v.id}: ${v.nodes[0].html.slice(0, 90)}`),
    );
    ok(!graves.length, `${nombre}: accesibilidad ${graves}`);
    const ruta = rutaCaptura(nombre);
    if (ruta) await p.screenshot({ path: ruta, fullPage: !(await p.locator("dialog[open]").count()) });
  };
  /** Dos dedos que se separan sobre el documento. */
  const pellizco = (p, factor) =>
    p.evaluate((f) => {
      const el = document.querySelector("dialog[data-viewer][open] [data-zoom]"),
        c = el.getBoundingClientRect();
      const x = c.left + c.width / 2,
        y = c.top + c.height / 3;
      const dedos = (d) => [-1, 1].map((s, i) => new Touch({ identifier: i, target: el, clientX: x + s * d, clientY: y }));
      const suceso = (tipo, lista) =>
        el.dispatchEvent(
          new TouchEvent(tipo, { touches: lista, targetTouches: lista, changedTouches: lista, bubbles: true, cancelable: true }),
        );
      suceso("touchstart", dedos(40));
      suceso("touchmove", dedos(40 * f));
      suceso("touchend", []);
    }, factor);
  const zoom = (p) => p.visor.locator("[data-zoom]").getAttribute("data-zoom").then(Number);
  const pestanas = ["F-1009", "F-1010", "F-1011"];

  try {
    if (parte === 0) {
      /* ---------- La Plaza en Entregas ---------- */
      const p = await abrir(F + "/entregas/demo");
      await p.empezar();
      await p.tab("Trabajador");
      ok(
        (await plano(p.A.locator("ol li").filter({ hasText: "La Plaza" }))).includes("3 facturas · 32 unidades"),
        "la jornada dice cuánto se descarga",
      );
      await p.visita("Supermercado La Plaza");
      const m = p.mercancia();
      const antes = (await m.boundingBox()).y,
        confirmar = (await p.A.locator('[data-tour="confirmar"]').first().boundingBox()).y;
      ok(antes < confirmar, "la mercancía se ve antes que el botón de confirmar");
      let t = await plano(m);
      ok(
        ["facturas 3", "pedidos 2", "albaranes 2", "productos distintos 6", "unidades 32", "32 pendientes"].every((x) => t.includes(x)),
        "resumen de La Plaza: " + t.slice(0, 160),
      );
      ok(
        [
          ...pestanas,
          "Caja de pasta",
          "Caja de galletas",
          "Caja de conservas",
          "Saco de arroz",
          "Caja de aceite",
          "Palé de harina",
          "ALI-005",
          "Instrucciones",
        ].every((x) => t.includes(x)),
        "productos sin tener que confirmar",
      );
      await revisar(p, "plaza-428");
      await m.getByText("Caja de galletas").first().click();
      t = await plano(m);
      ok(
        ["8430000000206", "Dulce Demo", "Frágil", "31,00 €"].every((x) => t.includes(x)),
        "ficha del producto",
      );
      await p.vista("Pedidos");
      ok((await m.locator("[data-block]").count()) === 2, "vista por pedido");
      await p.vista("Albaranes");
      ok((await m.locator("[data-block]").count()) === 2, "vista por albarán");
      await p.vista("Todo");
      t = await plano(m);
      ok(
        (await m.locator("[data-block]").count()) === 1 && /11 × Caja de pasta/.test(t) && t.includes("F-1009 (6) + F-1011 (5)"),
        "vista conjunta con desglose",
      );
      await revisar(p, "plaza-todo-428");

      /* Visor */
      await p.vista("Facturas");
      await p.btn("Ver factura F-1009", false, m).click();
      t = await plano(p.visor);
      ok(
        t.includes("Original importado") &&
          t.includes("Página 1 de 2") &&
          (await p.visor.locator("svg text", { hasText: "278,00 €" }).count()) === 1,
        "factura original",
      );
      await revisar(p, "visor-428");
      await p.btn("Página siguiente").click();
      ok((await p.visor.locator("svg text", { hasText: "Instrucciones de entrega" }).count()) === 1, "segunda página");
      await pellizco(p, 2);
      ok(Math.abs((await zoom(p)) - 200) < 3, "ampliar con dos dedos: " + (await zoom(p)));
      await pellizco(p, 0.2);
      ok((await zoom(p)) === 100, "reducir con dos dedos no baja del tamaño de la página");
      const c = await p.visor.locator("[data-zoom]").boundingBox();
      await p.touchscreen.tap(c.x + 100, c.y + 100);
      await p.touchscreen.tap(c.x + 100, c.y + 100);
      ok((await zoom(p)) === 250, "doble toque: " + (await zoom(p)));
      await p.btn("Alejar").click();
      ok((await zoom(p)) === 200, "botón de alejar");
      const alto = async () => (await p.visor.locator("[data-zoom]").boundingBox()).height;
      const normal = await alto();
      await p.btn("Pantalla completa").click();
      ok((await alto()) > normal + 50, "pantalla completa");
      await p.btn("Pantalla completa").click();
      const [baja] = await Promise.all([p.waitForEvent("download"), p.btn("Descargar").click()]);
      const datos = fs.readFileSync(await baja.path());
      ok(
        baja.suggestedFilename() === "factura_F-1009.pdf" && datos.subarray(0, 5).toString() === "%PDF-" && datos.includes("278,00"),
        "PDF descargado",
      );
      await p.btn("Documento siguiente").click();
      ok(
        (await plano(p.visor)).includes("Fotografía") && (await p.visor.locator("svg text", { hasText: "Caja de aceite" }).count()) === 1,
        "factura en foto",
      );
      const [foto] = await Promise.all([p.waitForEvent("download"), p.btn("Descargar").click()]);
      const imagen = fs.readFileSync(await foto.path());
      ok(foto.suggestedFilename() === "factura_F-1010.jpg" && imagen[0] === 0xff && imagen[1] === 0xd8, "foto descargada");
      await p.visor.getByLabel("Documento", { exact: true }).selectOption({ label: "Albarán A-3010" });
      ok(
        (await p.visor.getByRole("heading").innerText()) === "Albarán A-3010" &&
          !(await p.visor.locator("svg text", { hasText: "€" }).count()),
        "albarán sin precios",
      );
      await p.keyboard.press("Escape");
      ok((await p.visor.count()) === 0, "se cierra con Escape");
      // Nada de lo anterior ha registrado, contado ni cambiado nada.
      ok((await plano(p.mercancia())).includes("32 pendientes"), "consultar no cambia cantidades");
      await p.A.getByRole("button", { name: "Mi jornada" }).click();
      ok((await plano(p.A)).includes("5 pendientes · 0 completadas"), "consultar no completa visitas");

      /* Consultar a mitad de una confirmación, sin perder lo escrito, y sin cobertura */
      await p.A.getByRole("button", { name: "Simular sin cobertura" }).click();
      await p.visita("Supermercado La Plaza");
      ok((await p.mercancia().getByText("Palé de harina").count()) > 0, "sin cobertura se ve la mercancía");
      await p.A.locator('[data-tour="confirmar"]').first().click();
      const receptor = p.A.getByLabel("Nombre del receptor");
      await receptor.fill("Persona de prueba");
      await p.btn("Ver productos y documentos").first().click();
      const hoja = p.locator("dialog[open]").first();
      ok((await hoja.getByText("Caja de pasta 20 u").count()) > 0, "la mercancía se consulta desde la confirmación");
      await p.btn("Ver factura F-1009", false, hoja).click();
      await p.visor.getByText("Original importado").first().waitFor();
      await p.btn("Cerrar documento").click();
      ok((await hoja.isVisible()) && (await p.visor.count()) === 0, "al cerrar el documento se vuelve a la mercancía");
      await p.keyboard.press("Escape");
      ok((await receptor.inputValue()) === "Persona de prueba", "no se pierde lo escrito");
    }

    if (parte === 1) {
      /* ---------- Permisos y configuraciones ---------- */
      const p = await abrir(F + "/entregas/demo");
      await p.empezar();
      const apartado = async () => {
        await p.tab("Configurar");
        if (await p.btn("Configuración avanzada").count()) await p.btn("Configuración avanzada").click();
        for (let i = 0; i < 9; i++) {
          const paso = Number(
            (
              await p
                .getByText(/Paso \d de 9/)
                .first()
                .innerText()
            ).match(/\d/)[0],
          );
          if (paso === 5) return;
          await p.btn(paso < 5 ? "Siguiente" : "Anterior", true).click();
        }
      };
      const casilla = (n) => p.getByRole("checkbox", { name: n, exact: true });
      await apartado();
      await revisar(p, "consulta-config-428");
      const ejemplo = p.locator('[data-tour="mercancia"]').filter({ visible: true }).first();
      await ejemplo.locator("[data-block] details summary").first().click();
      ok((await plano(ejemplo)).includes("22,00 €"), "la vista previa enseña el precio");
      await casilla("Precios e importes").uncheck();
      ok(!(await ejemplo.innerHTML()).includes("€"), "la vista previa cambia al momento");
      ok(await casilla("Detalle de los productos").isDisabled(), "no se pueden quitar los productos si hay que revisarlos");
      await p.tab("Trabajador");
      await p.visita("Supermercado La Plaza");
      for (const d of await p.mercancia().locator("details details summary").all()) await d.click();
      ok(!(await p.A.innerHTML()).includes("€"), "ningún precio en la pantalla del trabajador");
      await p.btn("Ver factura F-1009", false, p.mercancia()).click();
      ok(
        !(await p.visor.innerHTML()).includes("€") &&
          (await plano(p.visor)).includes("Generado por Gestio") &&
          (await plano(p.visor)).includes("precios e importes"),
        "versión sin precios, y se dice",
      );
      const [baja] = await Promise.all([p.waitForEvent("download"), p.btn("Descargar").click()]);
      const pdf = fs.readFileSync(await baja.path(), "latin1");
      ok(
        baja.suggestedFilename() === "factura_F-1009_version-trabajador.pdf" &&
          !pdf.includes("\x80") &&
          !pdf.includes("278,00") &&
          pdf.includes("Caja de pasta"),
        "la descarga tampoco lleva precios",
      );
      await revisar(p, "visor-sin-precios-428");
      await p.btn("Cerrar documento").click();
      // La oficina y el almacén siguen viendo el original.
      await p.tab("Almacén");
      const almacen = p.locator('[data-tour="mercancia-almacen"]');
      await almacen.locator("summary").filter({ hasText: "La Plaza" }).click();
      await almacen.getByText("productos distintos").waitFor();
      let t = await plano(almacen);
      ok(
        ["3 facturas, 32 unidades", "productos distintos 6", "Caja de pasta"].every((x) => t.includes(x)),
        "el almacén ve la misma mercancía",
      );
      await revisar(p, "almacen-mercancia-428");
      await p.btn("Ver factura F-1009", false, almacen).click();
      ok((await p.visor.innerHTML()).includes("278,00 €"), "el almacén conserva el original");
      await p.btn("Cerrar documento").click();
      // Sin documentos originales ni descarga
      await apartado();
      for (const n of ["Documentos originales", "Descargar documentos"]) await casilla(n).uncheck();
      await p.tab("Trabajador");
      // El ayudante ve lo mismo que el conductor.
      await p.btn("Móvil del ayudante").click();
      await p.visita("Supermercado La Plaza", p.B);
      await p.btn("Ver ficha F-1009", false, p.mercancia(p.B)).click();
      ok(
        (await plano(p.visor)).includes("Ficha digital") && !(await p.btn("Descargar").count()),
        "ficha en lugar del original y sin descarga",
      );
      await p.btn("Cerrar documento").click();

      /* Confirmación rápida: también se puede mirar, y no obliga a marcar productos */
      const q = await abrir(F + "/entregas/demo");
      await q.btn("Elegir esta configuración Esencial").click();
      await q.tab("Trabajador");
      await q.buscar("Supermercado La Plaza");
      ok((await q.mercancia().getByText("Palé de harina").count()) > 0, "con confirmación rápida también se ve la mercancía");
      ok((await q.mercancia().getByRole("checkbox").count()) === 0, "mirar no pide marcar nada");

      /* Resultado parcial: empresa, trabajador y almacén dicen lo mismo */
      const r = await abrir(F + "/entregas/demo");
      await r.empezar();
      await r.tab("Trabajador");
      await r.visita("Supermercado La Plaza");
      await r.A.locator('[data-tour="confirmar"]').first().click();
      await r.A.getByLabel("Resultado de la entrega").selectOption("parcial");
      const mas = r.A.getByRole("group", { name: /^Rechazadas de Caja de pasta/ }).getByRole("button", { name: /^Sumar/ });
      await mas.click();
      await mas.click();
      await r.A.getByLabel(/^Motivo del rechazo de Caja de pasta/).selectOption("danado");
      // Salir sin guardar no cambia nada; después se registra de verdad.
      await r.A.locator('[data-tour="volver-movil"]').first().click();
      ok((await plano(r.mercancia())).includes("32 pendientes"), "salir sin guardar no cambia nada");
      await r.A.locator('[data-tour="confirmar"]').first().click();
      // Lo escrito a medias sigue ahí: nadie tiene que repetirlo.
      await r.A.getByText("Sigues donde lo dejaste").waitFor();
      ok((await r.A.getByLabel("Resultado de la entrega").inputValue()) === "parcial", "al volver se pierde el resultado elegido");
      ok((await r.A.getByRole("group", { name: /^Rechazadas de Caja de pasta/ }).innerText()).includes("2"), "al volver se pierden las unidades rechazadas");
      ok((await r.A.getByLabel(/^Motivo del rechazo de Caja de pasta/).inputValue()) === "danado", "al volver se pierde el motivo");
      for (const g of await r.A.getByRole("group", { name: /^Contadas de/ }).all()) {
        const uno = g.getByRole("button", { name: /^Sumar/ });
        while (await uno.isEnabled()) await uno.click();
      }
      for (const c of await r.A.getByRole("checkbox", { name: /^He revisado F-/ }).all()) await c.check();
      const camara = r.A.getByRole("button", { name: /Hacer foto \(simulada\)|Foto del producto \(simulada\)/ });
      for (let i = 0; i < 7 && (await camara.count()); i++) await camara.first().click();
      await r.btn("Usar firma de ejemplo", true, r.A).click();
      await r.A.getByLabel("Nombre del receptor").fill("Persona de prueba");
      await r.A.getByRole("button", { name: /Confirmar entrega|Registrar resultado/ }).click();
      await r.A.getByRole("button", { name: "Mi jornada" }).or(r.A.locator("ol li").first()).first().waitFor();
      await r.visita("Supermercado La Plaza");
      const cuenta = "21 pendientes · 9 entregadas · 2 rechazadas";
      await r.mercancia().getByText(cuenta).waitFor();
      ok((await r.mercancia().getByText("Pendiente", { exact: true }).count()) >= 2, "las otras dos facturas siguen pendientes");
      await r.vista("Todo");
      ok(
        /11 × Caja de pasta.*En parte 5 pendientes · 4 entregadas · 2 rechazadas/.test(await plano(r.mercancia())),
        "estado del producto repartido en dos facturas",
      );
      await r.btn("Ver los 8 documentos", false, r.mercancia()).click();
      await r.visor.getByLabel("Documento", { exact: true }).selectOption({ label: "Comprobante F-1009" });
      ok(
        (await plano(r.visor)).includes("Generado por Gestio") &&
          (await r.visor.locator("svg text", { hasText: "Rechazadas: 2" }).count()) === 1,
        "comprobante generado por Gestio",
      );
      await r.btn("Cerrar documento").click();
      await r.tab("Almacén");
      await r.locator('[data-tour="mercancia-almacen"] summary').filter({ hasText: "La Plaza" }).click();
      await r.locator('[data-tour="mercancia-almacen"]').getByText(cuenta).waitFor();
      await r.tab("Empresa");
      await r.getByRole("group", { name: "Sección del panel" }).getByRole("button", { name: "Entregas" }).click();
      await r.btn("Supermercado La Plaza").first().click();
      await r.locator("dialog[open]").getByText(cuenta).waitFor();
      ok(true, "empresa y almacén coinciden");
      await revisar(r, "empresa-detalle-428");
      // Otros tamaños
      for (const [w, h] of [
        [320, 640],
        [1440, 900],
      ]) {
        const s = await abrir(F + "/entregas/demo", w, h);
        await s.empezar();
        await s.tab("Trabajador");
        await s.visita("Supermercado La Plaza");
        await revisar(s, `plaza-${w}`);
        await s.btn("Ver factura F-1009", false, s.mercancia()).click();
        await revisar(s, `visor-${w}`);
      }
    }

    if (parte === 2) {
      /* ---------- Recogidas ---------- */
      const p = await abrir(F + "/recogidas/demo");
      await p.empezar();
      await p.tab("Trabajador");
      await p.visita("Supermercado La Plaza");
      ok((await p.mercancia().getByText("Caja de pasta 20 u").count()) > 0, "La Plaza en Recogidas enseña sus productos");
      ok(
        (await p.mercancia().boundingBox()).y < (await p.A.locator('[data-tour="confirmar"]').first().boundingBox()).y,
        "antes del botón de confirmar",
      );
      await revisar(p, "recogidas-plaza-428");
      await p.visita("Electro Nova");
      const orden = p.A.locator('[data-tour="orden-movil"]').first();
      const t = await plano(orden);
      ok(
        /R-20\d\d/.test(t) && t.includes("Ver orden") && t.includes("Mirar la mercancía o un documento no confirma ni cambia nada."),
        "la orden se consulta antes de recoger",
      );
      const hechas = await p.A.locator('[data-tour="recoger"]').count();
      await p.btn("Ver orden", false, orden).first().click();
      ok(
        (await p.visor.locator("svg text", { hasText: /^Motivo$/ }).count()) === 1 &&
          (await p.visor.locator("svg text", { hasText: "Orden de recogida" }).count()) === 1,
        "motivo en la orden original",
      );
      await revisar(p, "orden-visor-428");
      await p.btn("Cerrar documento").click();
      ok((await p.A.locator('[data-tour="recoger"]').count()) === hechas, "consultar no registra la recogida");
      await p.A.locator('[data-tour="recoger"]').first().click();
      await p.btn("Ver productos y documentos").first().click();
      ok((await p.locator("dialog[open]").first().getByText("Ver orden").count()) > 0, "la orden se consulta mientras se recoge");
      await p.keyboard.press("Escape");
      await p.A.locator('[data-tour="volver-movil"]').first().click();

      /* ---------- Panel de primer acceso, con distintos equipos ---------- */
      for (const plantilla of ["Profesional", "Esencial"]) {
        const q = await abrir(BASE + "/primer-acceso");
        await q.btn("Entrar por primera vez").click();
        await q.btn("Prefiero elegir una plantilla").click();
        await q.btn(`Elegir esta configuración ${plantilla}`).click();
        await q.btn("Entrar en mi panel").click();
        await q.tab("Trabajador");
        const vista = await q.buscar("Supermercado La Plaza");
        ok(
          vista && (await q.mercancia().getByText("Palé de harina").count()) > 0 && (await plano(q.mercancia())).includes("unidades 32"),
          `${plantilla}: La Plaza en el panel integrado`,
        );
        ok(vista, `${plantilla}: nadie tiene la visita de La Plaza`);
        await revisar(q, `acceso-${plantilla}-428`);
      }
    }
    for (const p of abiertas) ok(!p.malos.length, "errores o conexiones externas: " + p.malos.slice(0, 2));
    await b.close();
    fin();
  } catch (e) {
    fin(e);
  }
})();
