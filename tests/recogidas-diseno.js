// Recogidas: 14 tamaños de pantalla sin desbordes en cada pantalla, zonas táctiles y accesibilidad (axe).
const { BASE, AXE, abrirNavegador, contador, medirPantalla, repartir, rutaCaptura } = require("./apoyo");
const { ok, fin } = contador();
const PAGE = BASE + "/funcionalidades/recogidas";
const sizes = repartir([
  [320, 568],
  [360, 800],
  [375, 812],
  [390, 844],
  [428, 926],
  [430, 932],
  [600, 960],
  [768, 1024],
  [834, 1194],
  [1024, 768],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
  [926, 428],
]);

(async () => {
  const b = await abrirNavegador();
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce", hasTouch: w < 1024 });
    const p = await ctx.newPage();
    p.setDefaultTimeout(6000);
    const ventana = p.locator("dialog[open]");
    const check = async (name) => {
      const r = await medirPantalla(p);
      ok(!(r.sw > 0 || r.dsw > 0 || r.out.length || r.clipped.length || r.textos.length), `${w}x${h} ${name} ${JSON.stringify(r)}`);
      // Botones cómodos para el dedo: 40 px de alto como mínimo.
      const bajos = await p.evaluate(() =>
        [...(document.querySelector("dialog[open]") || document.querySelector("main")).querySelectorAll("button, summary, select")]
          .filter((e) => e.checkVisibility() && !e.closest(".sr-only") && e.getBoundingClientRect().height < 40)
          .map((e) => e.innerText.slice(0, 30)),
      );
      ok(!bajos.length, `${w} ${name}: botones pequeños ${bajos.slice(0, 3)}`);
      if ([428, 1440].includes(w)) {
        await p.addScriptTag({ path: AXE });
        const v = await p.evaluate(async () =>
          (await window.axe.run(document.querySelector("dialog[open]") || document)).violations.map(
            (x) => `${x.id} ${x.nodes.length} ${x.nodes[0].target}`,
          ),
        );
        ok(!v.length, `${w} axe ${name}: ${v}`);
      }
      const captura = [320, 428, 834, 1440].includes(w) && rutaCaptura(`recogidas-${w}-${name}`);
      if (captura) await p.screenshot({ path: captura, fullPage: !(await ventana.count()) });
    };
    const btn = (name) => p.getByRole("button", { name }).filter({ visible: true });
    const tab = (n) => p.getByRole("navigation", { name: "Perspectivas de la demostración" }).getByRole("button", { name: n }).click();
    const sec = (n) => p.getByRole("group", { name: "Sección de recogidas" }).getByRole("button", { name: n }).click();
    const cerrar = () => ventana.getByRole("button", { name: "Cerrar", exact: true }).click();
    const f = p.locator('[data-device="a"]');
    const completar = async () => {
      for (const s of await f.getByRole("button", { name: "Sí, cumple" }).all()) await s.click();
      const serie = f.getByRole("button", { name: "Escanear serie (simulado)" });
      while ((await serie.count()) && (await serie.first().isEnabled())) await serie.first().click();
      for (const foto of await f.getByRole("button", { name: /^Foto (de la mercancía|del papel)/ }).all()) await foto.click();
      while (await f.getByRole("button", { name: "Usar firma de ejemplo" }).count())
        await f.getByRole("button", { name: "Usar firma de ejemplo" }).first().click();
      const r = f.getByLabel(/Nombre de quien firma/);
      if (await r.count()) await r.fill("Persona de prueba con un nombre bastante largo");
    };
    try {
      await p.goto(PAGE);
      await p.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 500) {
          scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 20));
        }
        scrollTo(0, 0);
      });
      await p.waitForTimeout(300);
      await check("comercial");
      await p.goto(PAGE + "/demo");
      await btn("Empezar la demostración").waitFor();
      await check("plantilla");
      await btn("Configuración avanzada").click();
      for (let i = 1; i <= 8; i++) {
        await p.getByText(`Paso ${i} de 8`).waitFor();
        await check("paso" + i);
        if (i < 8) await btn("Siguiente").click();
      }
      await tab("Trabajador");
      await check("jornada");
      await f
        .locator("ol li")
        .getByRole("button", { name: /^\d+ Electro Nova/ })
        .click();
      await check("visita");
      await f.getByRole("button", { name: "Recoger R-2003", exact: true }).click();
      await check("recoger");
      await completar();
      await f.getByRole("button", { name: "Guardar recogida" }).click();
      await f.getByRole("article").waitFor();
      await check("justificante");
      await f
        .getByRole("button", { name: /^Volver a la visita/ })
        .first()
        .click();
      await f.getByRole("button", { name: "No se ha podido recoger R-2002" }).click();
      await f.getByRole("radio").first().check();
      await completar();
      await check("no-recogida");
      await f.getByRole("button", { name: "Guardar visita" }).click();
      await f.getByRole("article").waitFor();
      await check("constancia");
      await f
        .getByRole("button", { name: /^Volver a la visita/ })
        .first()
        .click();
      await btn("Solicitar otra recogida").first().click();
      await check("solicitar");
      await f.getByLabel("Producto", { exact: true }).fill("Vitrina frigorífica de exposición");
      await f.getByLabel("Por qué hay que recogerlo").fill("La tienda cierra por reforma");
      await f.getByRole("button", { name: "Pedir permiso" }).click();
      await p.waitForTimeout(2500);
      await tab("Empresa");
      for (const s of ["Órdenes", "Pendientes", "Permisos", "Por revisar", "Visitas", "Envíos", "Avisos y reglas"]) {
        await sec(new RegExp("^" + s));
        await check("empresa-" + s.replace(/\W+/g, "-"));
      }
      await sec(/^Órdenes/);
      await p.getByRole("searchbox", { name: "Buscar orden" }).fill("R-2006");
      await p.locator('[data-tour="lista-ordenes"] button').first().click();
      await ventana.getByRole("button", { name: "El cliente pide anularla" }).click();
      await check("ficha");
      await cerrar();
      await btn("Nueva orden").click();
      await ventana.locator("summary").first().click();
      await check("alta");
      await cerrar();
      await btn("Importar").click();
      await ventana.locator('button[aria-pressed="false"]').first().click();
      await p.waitForTimeout(300); // termina la transición de color del botón
      await check("importar");
      await cerrar();
      await btn("Simular próxima visita").click();
      await check("proxima");
      await cerrar();
      await tab("Almacén");
      await check("almacen");
      await btn(/^Escanear papel de/)
        .first()
        .click();
      await check("recepcion");
    } catch (e) {
      ok(false, `${w}x${h} ABORTADO ${e.message.split("\n").slice(0, 4).join(" | ")}`);
    }
    await ctx.close();
  }
  await b.close();
})().then(() => fin(), fin);
