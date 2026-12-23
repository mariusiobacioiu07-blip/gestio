// Entregas: 14 tamaños de pantalla sin desbordes en cada pantalla, y accesibilidad (axe).
const { BASE, AXE, abrirNavegador, contador, repartir, rutaCaptura } = require("./apoyo");
const { ok, fin } = contador();
const PAGE = BASE + "/funcionalidades/entregas";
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
    const shot = [428, 834, 1440].includes(w),
      doAxe = [428, 1440].includes(w);
    const check = async (name) => {
      const r = await p.evaluate(() => {
        const W = document.documentElement.clientWidth;
        const root = document.querySelector("dialog[open]") || document.body;
        const out = [...root.querySelectorAll("*")]
          .filter((e) => {
            const c = e.getBoundingClientRect();
            if (!c.width || !c.height) return false;
            if (e.closest(".sr-only")) return false;
            for (let a = e.parentElement; a; a = a.parentElement) {
              const o = getComputedStyle(a).overflowX;
              if (o === "auto" || o === "scroll" || o === "hidden" || o === "clip") {
                if (a !== document.body && a !== document.documentElement && a.tagName !== "DIALOG") return false;
              }
            }
            return c.right > W + 1 || c.left < -1;
          })
          .map((e) => e.tagName + "." + String(e.className).slice(0, 40));
        const clipped = [...root.querySelectorAll("button,a,h1,h2,h3,label,legend,td,th")]
          .filter(
            (e) =>
              e.offsetParent && !e.closest(".sr-only") && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== "inline",
          )
          .map((e) => e.tagName + ":" + e.innerText.slice(0, 25));
        const d = document.querySelector("dialog[open]");
        return {
          sw: document.documentElement.scrollWidth - W,
          dsw: d ? d.scrollWidth - d.clientWidth : 0,
          out: out.slice(0, 3),
          clipped: clipped.slice(0, 3),
        };
      });
      ok(!(r.sw > 0 || r.dsw > 0 || r.out.length || r.clipped.length), `${w}x${h} ${name} ${JSON.stringify(r)}`);
      if (doAxe) {
        await p.addScriptTag({ path: AXE });
        const v = await p.evaluate(async () =>
          (await window.axe.run(document.querySelector("dialog[open]") || document)).violations.map(
            (v) => v.id + " " + v.nodes.length + " " + v.nodes[0].target,
          ),
        );
        ok(!v.length, `${w} axe ${name}: ${v}`);
      }
      const captura = shot && rutaCaptura(`${w}-${name}`);
      if (captura) await p.screenshot({ path: captura, fullPage: !(await p.locator("dialog[open]").count()) });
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
      await p.getByRole("button", { name: "Empezar la demostración" }).waitFor();
      await check("plantilla");
      const tab = (n) => p.getByRole("navigation", { name: "Perspectivas de la demostración" }).getByRole("button", { name: n }).click();
      const btn = (n, x = true) => p.getByRole("button", { name: n, exact: x });
      const close = () => p.locator("dialog[open]").getByRole("button", { name: "Cerrar" }).click();
      await btn("Configuración avanzada").click();
      for (let i = 1; i <= 7; i++) {
        await p.getByText(`Paso ${i} de 7`).waitFor();
        if (i === 6) {
          await check("paso6");
          await p.getByRole("button", { name: "Añadir regla" }).click();
          await check("regla");
          await close();
        } else await check("paso" + i);
        if (i < 7) await btn("Siguiente").click();
      }
      await tab("Empresa");
      await check("empresa");
      const t = p.getByRole("table");
      if (await t.isVisible()) await t.getByRole("button", { name: "Electro Nova · Norte" }).click();
      else await p.locator("li button", { hasText: "Electro Nova · Norte" }).first().click();
      await check("detalle");
      await close();
      await btn("Nueva entrega", false).click();
      await check("alta");
      await close();
      await btn("Importar", false).first().click();
      const d = p.locator("dialog[open]");
      await d.getByRole("button", { name: "Excel", exact: true }).click();
      await d.getByRole("button", { name: "Abrir Excel de ejemplo" }).click();
      await d.getByLabel("¿Qué columna es el número de factura?").selectOption({ index: 1 });
      await d.getByRole("button", { name: "Continuar" }).click();
      await check("importar");
      await close();
      const sec = (n) => p.getByRole("group", { name: "Sección del panel" }).getByRole("button", { name: n }).click();
      await sec("Envíos");
      await p.locator("summary", { hasText: "archivo(s)" }).first().click();
      await p.locator("summary", { hasText: "Historial" }).first().click();
      await check("envios");
      await sec("Archivos");
      await check("archivos");
      await sec("Reglas");
      await check("reglas");
      await tab("Trabajador");
      const f = p.locator('[data-device="a"]');
      await f.getByRole("heading", { name: "Mi jornada" }).waitFor();
      await check("jornada");
      await f.getByRole("button", { name: "Simular sin cobertura" }).click();
      await f
        .locator("ol li")
        .getByRole("button", { name: /^\d+ Electro Nova · Centro/ })
        .click();
      await check("parada");
      await f
        .getByRole("button", { name: /^Confirmar Factura/ })
        .first()
        .click();
      await f.getByLabel("Resultado de la entrega").selectOption("parcial");
      await f
        .getByRole("group", { name: /^Rechazadas de/ })
        .first()
        .getByRole("button", { name: /^Sumar/ })
        .click();
      await check("confirmar");
      {
        const V = () => p.locator('[data-device="' + dv + '"]');
        let dv = "a";
        const fill = async (f) => {
          for (const g of await f.getByRole("group", { name: /^Contadas de/ }).all()) {
            const c = g.getByRole("button", { name: /^Sumar/ });
            while (await c.isEnabled()) await c.click();
          }
          const h = f.getByRole("button", { name: "Hacer foto (simulada)" });
          let n = 0;
          while ((await h.count()) && n++ < 6) await h.first().click();
          const s = f.getByRole("button", { name: "Usar firma de ejemplo" });
          if (await s.count()) await s.click();
          const r = f.getByLabel("Nombre del receptor");
          if (await r.count()) await r.fill("Persona de prueba con nombre largo");
        };
        await V()
          .getByLabel(/^Motivo del rechazo de/)
          .selectOption("danado");
        await fill(V());
        await V().getByRole("button", { name: "Confirmar entrega" }).click();
        await V().getByRole("button", { name: "Mi jornada" }).click();
        await V().getByRole("button", { name: "Recuperar conexión" }).click();
        await p.waitForTimeout(1100);
        dv = "b";
        const sw = p.getByRole("button", { name: "Móvil del ayudante" });
        if (await sw.count()) await sw.click();
        await V()
          .locator("ol li")
          .getByRole("button", { name: /^\d+ Electro Nova · Centro/ })
          .click();
        await V()
          .getByRole("button", { name: /^Añadir mi registro/ })
          .click();
        await check("segundo");
        await fill(V());
        await V().getByRole("button", { name: "Confirmar entrega" }).click();
        await V().getByRole("alert").waitFor();
        await check("segundo-aviso");
        await tab("Empresa");
        await p.getByRole("button", { name: "Comparar y decidir" }).waitFor();
        await check("banner");
        await p.getByRole("button", { name: "Comparar y decidir" }).click();
        await check("discrepancia");
      }
      await tab("Almacén");
      await check("almacen");
      await tab("Empresa");
      await sec("Discrepancias");
      await p.getByRole("radio", { name: /^La de Diego/ }).check();
      await p.getByLabel("Responsable que decide").selectOption({ index: 1 });
      await p.getByLabel("Motivo de la decisión").fill("Confirmado por teléfono");
      await p.getByRole("button", { name: "Validar versión" }).click();
      await check("resuelta");
    } catch (e) {
      ok(false, `${w}x${h} ABORTADO ${e.message.split("\n").slice(0, 4).join(" | ")}`);
    }
    await ctx.close();
  }
  await b.close();
})().then(() => fin(), fin);
