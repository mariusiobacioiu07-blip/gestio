// Primer acceso y panel de empresa: 14 tamaños sin desbordes, zonas táctiles y accesibilidad (axe).
const { BASE, AXE, abrirNavegador, contador, medirPantalla, repartir, rutaCaptura } = require("./apoyo");
const { ok, fin } = contador();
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
    const btn = (name, exact = false) => p.getByRole("button", { name, exact }).filter({ visible: true });
    const check = async (name) => {
      const r = await medirPantalla(p);
      ok(!(r.sw > 0 || r.dsw > 0 || r.out.length || r.clipped.length || r.textos.length), `${w}x${h} ${name} ${JSON.stringify(r)}`);
      const bajos = await p.evaluate(() =>
        [...(document.querySelector("dialog[open]") || document.querySelector("main")).querySelectorAll("button, summary, select")]
          .filter((e) => e.checkVisibility() && !e.closest(".sr-only") && e.getBoundingClientRect().height < 40)
          .map((e) => e.innerText.slice(0, 30)),
      );
      ok(!bajos.length, `${w} ${name}: botones pequeños ${bajos.slice(0, 3)}`);
      // Título destacado y explicación algo más pequeña.
      const tipos = await p.evaluate(() =>
        [...document.querySelectorAll("[data-opcion]")]
          .filter((e) => e.checkVisibility())
          .map((e) => {
            const px = (s) => parseFloat(getComputedStyle(e.querySelector(s)).fontSize);
            return px("[id$='-nombre']") > px("[id$='-texto']") && px("[id$='-texto']") >= 14;
          }),
      );
      ok(tipos.every(Boolean), `${w} ${name}: jerarquía de los textos`);
      if ([428, 1440].includes(w)) {
        await p.waitForTimeout(200);
        await p.addScriptTag({ path: AXE });
        const v = await p.evaluate(async () =>
          (await window.axe.run(document.querySelector("dialog[open]") || document)).violations.map(
            (x) => `${x.id} ${x.nodes.length} ${x.nodes[0].target}`,
          ),
        );
        ok(!v.length, `${w} axe ${name}: ${v}`);
      }
      const captura = [320, 428, 834, 1440].includes(w) && rutaCaptura(`acceso-${w}-${name}`);
      if (captura) await p.screenshot({ path: captura, fullPage: !(await ventana.count()) });
    };
    try {
      await p.goto(BASE + "/primer-acceso");
      await btn("Entrar por primera vez").waitFor();
      await check("entrada");
      await btn("Entrar por primera vez").click();
      await check("bienvenida");
      await btn("Empezar", true).click();
      for (let i = 0; await p.locator('[data-tour="pregunta"]').count(); i++) {
        await p.locator('[data-tour="pregunta"] input').first().check();
        // Las respuestas que abren más preguntas y más avisos: así se miden todas las pantallas.
        for (const t of [
          /^Alimentación y bebidas/,
          /^Empresa con empleados/,
          /^Transportistas subcontratados/,
          /^Se entrega con cita/,
          /^De 6 a 20/,
          /^Recogidas y devoluciones/,
          /^Distribución de mercancía propia/,
          /^Papel$/,
        ]) {
          const otra = p.locator('[data-tour="pregunta"]').getByLabel(t);
          if (await otra.count()) await otra.check();
        }
        const previstas = p.locator('[data-tour="previstas"] summary');
        if (await previstas.count()) await previstas.click();
        await check("pregunta" + i);
        await p
          .locator('[data-tour="pregunta"] button')
          .filter({ hasText: /Siguiente|Ver mi propuesta/ })
          .click();
      }
      ok((await p.locator("[data-hueco]").count()) > 2, `${w} avisa de lo que falta`);
      await check("propuesta");
      while (await p.locator("details:not([open]) > summary").count()) await p.locator("details:not([open]) > summary").first().click();
      await check("propuesta-abierta");
      await btn("Comparar configuraciones").click();
      await check("comparar");
      await ventana.getByRole("button", { name: "Cerrar", exact: true }).click();
      await btn("Ver qué incluye Profesional").click();
      await check("plantilla");
      await ventana.getByRole("button", { name: "Cerrar", exact: true }).click();
      await btn("Revisar apartado por apartado").click();
      const lista = p.getByLabel("Ir a otro apartado");
      for (const [i, v] of (await lista.locator("option").evaluateAll((l) => l.map((o) => o.value))).entries()) {
        await lista.selectOption(v);
        if (v === "resumen") break;
        await check(`apartado${i}-${v}`);
        if (i === 0) {
          await p.locator("[data-info]").first().click();
          await check("informacion");
          await ventana.getByRole("button", { name: "Cerrar" }).first().click();
        }
      }
      await check("resumen");
      await btn("Probar la aplicación del trabajador").click();
      await check("vista-previa");
      await btn("Entrar en mi panel").click();
      await check("panel");
      const sec = p.getByRole("group", { name: "Apartado del panel" });
      for (const s of ["Entregas", "Recogidas", /^Asignaciones/]) {
        const boton = sec.getByRole("button", { name: s });
        if (!(await boton.count())) continue;
        await boton.click();
        await check("panel-" + String(s).replace(/\W/g, ""));
      }
      await p.locator('[data-tour="jornadas"] button').first().click();
      await check("asignacion");
      await ventana.getByRole("button", { name: "Cerrar", exact: true }).click();
      const tab = (n) => p.getByRole("navigation", { name: "Perspectivas de la demostración" }).getByRole("button", { name: n }).click();
      await tab("Trabajador");
      await check("trabajador");
      await tab("Almacén");
      await check("almacen");
      await tab("Configuración");
      await p.locator('[data-opcion="funcion.recogidas"] input').filter({ visible: true }).click();
      await check("configuracion");
      await btn("Revisar cambios").click();
      await check("cambios");
      await ventana.getByRole("button", { name: "Cerrar", exact: true }).click();
      await p.getByLabel("Buscar una opción").fill("foto");
      await check("buscador");
      await p.getByLabel("Buscar una opción").fill("");
      await btn("Lo que tengo activado").click();
      await check("activadas");
      await btn(/^Plantillas y guardadas/).click();
      await check("guardadas");
      // Cambiar la organización deja lo asignado como estaba: aviso, panel y vista previa.
      await btn("Descartar").click();
      await btn("Apartados", true).click();
      await p
        .getByRole("navigation", { name: "Apartados de la configuración" })
        .getByRole("button", { name: "Organización y asignación" })
        .click();
      const ruta = p.locator('[data-opcion="asignacion.ruta"] input').filter({ visible: true });
      await ruta.setChecked(!(await ruta.isChecked()));
      await btn("Revisar cambios").click();
      await check("cambios-organizacion");
      await ventana.getByRole("button", { name: /^Aplicar/ }).click();
      await check("siguen-igual");
      await btn("Verlas en Asignaciones").click();
      await p.getByLabel("Nombre de la asignación habitual").fill("Sábados");
      await btn("Guardar", true).click();
      await check("asignaciones-anteriores");
      await btn("Reorganizar lo ya asignado").click();
      await check("reorganizar");
    } catch (e) {
      ok(false, `${w}x${h} ${String(e.message).slice(0, 300)}`);
    }
    await ctx.close();
  }
  await b.close();
  fin();
})();
