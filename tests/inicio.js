// Página de inicio: menú, avisos, funciones, precios, preguntas, enlaces y accesibilidad.
const { BASE, AXE, abrirNavegador, contador } = require("./apoyo");
const { ok, fin } = contador();
async function dialog(p, trigger, title, label, how = "button") {
  await trigger.click();
  const d = p.locator("dialog");
  ok(await d.evaluate((e) => e.open), label + ": no abre aviso");
  const t = await d.locator("h2").textContent();
  ok(t.includes(title), label + ': título "' + t + '"');
  if (how === "button") await d.getByRole("button", { name: "Entendido" }).click();
  if (how === "x") await d.getByRole("button", { name: "Cerrar aviso" }).click();
  if (how === "esc") await p.keyboard.press("Escape");
  if (how === "backdrop") await p.mouse.click(5, 5);
  await p.waitForTimeout(50);
  ok(!(await d.evaluate((e) => e.open)), label + ": no cierra con " + how);
}
(async () => {
  const b = await abrirNavegador();
  for (const [name, viewport] of [
    ["escritorio", { width: 1536, height: 1024 }],
    ["iPhone 428", { width: 428, height: 926 }],
  ]) {
    const mobile = viewport.width < 500;
    const p = await b.newPage({ viewport, isMobile: mobile, hasTouch: mobile, reducedMotion: "reduce" });
    const errs = [];
    p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
    p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(BASE, { waitUntil: "networkidle" });
    const L = (s) => name + " " + s;
    // navegación
    const links = [
      ["Inicio", "#inicio"],
      ["Funcionalidades", "#funcionalidades"],
      ["Sectores", "#sectores"],
      ["Cómo funciona", "#como-funciona"],
      ["Precios", "#precios"],
    ];
    const burger = p.locator('button[aria-controls="menu-movil"]');
    for (const [label, hash] of links) {
      if (mobile) {
        await burger.click();
        ok(await p.locator("#menu-movil").isVisible(), L("menú no abre"));
      }
      await p
        .locator(mobile ? "#menu-movil" : 'header nav[aria-label="Principal"]')
        .getByRole("link", { name: label, exact: true })
        .click();
      await p.waitForTimeout(250);
      const top = await p.locator(hash).evaluate((e) => e.getBoundingClientRect().top);
      const atEnd = await p.evaluate(() => innerHeight + scrollY >= document.body.scrollHeight - 2);
      ok((top > -5 && top < 110) || atEnd, L("menú " + label + " deja la sección en " + Math.round(top)));
      if (mobile) ok(!(await p.locator("#menu-movil").isVisible()), L("menú no se cierra tras " + label));
      ok((await p.locator("header").evaluate((e) => e.getBoundingClientRect().top)) === 0, L("cabecera no fija"));
    }
    await p.evaluate(() => scrollTo(0, 0));
    if (mobile) {
      await burger.click();
      await p.keyboard.press("Escape");
      ok(!(await p.locator("#menu-movil").isVisible()), L("Escape no cierra menú"));
      await burger.click();
      await burger.click();
      ok(!(await p.locator("#menu-movil").isVisible()), L("botón X no cierra menú"));
      await burger.click();
      await dialog(
        p,
        p.locator("#menu-movil").getByRole("button", { name: "Iniciar sesión" }),
        "Inicio de sesión",
        L("menú Iniciar sesión"),
        "x",
      );
      await burger.click();
      await dialog(
        p,
        p.locator("#menu-movil").getByRole("button", { name: "Probar gratis" }),
        "prueba gratuita",
        L("menú Probar gratis"),
        "esc",
      );
    } else {
      await dialog(
        p,
        p.locator("header").getByRole("button", { name: "Iniciar sesión" }).first(),
        "Inicio de sesión",
        L("Iniciar sesión"),
        "x",
      );
    }
    await dialog(
      p,
      p.locator("header div").getByRole("button", { name: "Probar gratis" }).first(),
      "prueba gratuita",
      L("cabecera Probar gratis"),
      "backdrop",
    );
    ok(
      (await p.locator("#inicio").getByRole("link", { name: "Ver demo" }).getAttribute("href")) === "/funcionalidades/entregas/demo",
      L("Ver demo enlaza"),
    );
    ok(
      (await p.locator("#inicio").getByRole("link", { name: "Configura una empresa de ejemplo" }).getAttribute("href")) ===
        "/primer-acceso",
      L("el primer acceso enlaza"),
    );
    await dialog(p, p.locator("#inicio").getByRole("button", { name: "Probar gratis" }), "prueba gratuita", L("hero Probar gratis"));
    // funciones
    const main = p.locator("#funcionalidades > div > ul button");
    ok((await main.count()) === 4, L("no hay 4 tarjetas de aviso"));
    for (const m of ["entregas", "recogidas"])
      ok((await p.locator(`#funcionalidades > div > ul a[href="/funcionalidades/${m}"]`).count()) === 1, L(`tarjeta ${m} enlaza`));
    for (let i = 0; i < 4; i++) {
      const n = (await main.nth(i).textContent()).trim();
      await dialog(p, main.nth(i), n, L("tarjeta " + n));
    }
    const extra = p.locator("#mas-funciones");
    const toggle = p.locator('button[aria-controls="mas-funciones"]');
    ok(
      (await extra.evaluate((e) => e.inert)) && (await extra.evaluate((e) => e.getBoundingClientRect().height)) < 30,
      L("extra no empieza plegado"),
    );
    await toggle.click();
    await p.waitForTimeout(700);
    ok((await toggle.getAttribute("aria-expanded")) === "true" && !(await extra.evaluate((e) => e.inert)), L("no despliega"));
    const ex = extra.locator("button");
    ok((await ex.count()) === 12, L("no hay 12 extra"));
    for (let i = 0; i < 12; i++) {
      const n = (await ex.nth(i).textContent()).trim();
      await dialog(p, ex.nth(i), n, L("tarjeta " + n));
    }
    await toggle.click();
    await p.waitForTimeout(700);
    ok((await extra.evaluate((e) => e.inert)) && (await toggle.getAttribute("aria-expanded")) === "false", L("no pliega"));
    // precios
    const price = p.locator("#precios li > button");
    ok((await price.count()) === 3, L("3 planes"));
    for (let i = 0; i < 3; i++) await dialog(p, price.nth(i), "Plan", L("plan " + i));
    // preguntas
    const det = p.locator("#preguntas details");
    for (let i = 0; i < (await det.count()); i++) {
      await det.nth(i).locator("summary").click();
      await p.waitForTimeout(400);
      ok((await det.nth(i).getAttribute("open")) !== null && (await det.nth(i).locator("p").isVisible()), L("FAQ " + i + " no abre"));
      await det.nth(i).locator("summary").click();
      await p.waitForTimeout(400);
      ok((await det.nth(i).getAttribute("open")) === null, L("FAQ " + i + " no cierra"));
    }
    // pie
    await p.locator("footer").getByRole("button", { name: "Ayuda" }).click();
    const ayuda = p.getByRole("dialog", { name: "Ayuda de Gestio" });
    await ayuda.waitFor();
    await ayuda.getByRole("button", { name: "Cerrar ayuda" }).click();
    ok((await ayuda.count()) === 0, L("la ayuda del pie se abre y se cierra"));
    const hrefs = await p.$$eval("a[href]", (as) => [...new Set(as.map((a) => a.getAttribute("href")))]);
    for (const h of hrefs) {
      if (h.startsWith("/#")) ok((await p.locator(h.slice(1)).count()) === 1, L("ancla rota " + h));
      else if (h.startsWith("mailto:")) continue;
      else if (h.startsWith("#")) ok((await p.locator(h).count()) === 1, L("ancla rota " + h));
      else {
        const r = await p.request.get(BASE + h);
        ok(r.status() === 200, L(h + " → " + r.status()));
      }
    }
    ok(errs.length === 0, L("errores de consola: " + errs.join(" | ")));
    await p.close();
  }
  // accesibilidad automática
  for (const viewport of [
    { width: 1536, height: 1024 },
    { width: 428, height: 926 },
  ]) {
    const p = await b.newPage({ viewport, reducedMotion: "reduce" });
    await p.goto(BASE, { waitUntil: "networkidle" });
    await p.addScriptTag({ path: AXE });
    const r = await p.evaluate(async () =>
      (await axe.run()).violations.map((v) => [v.id, v.impact, v.nodes.length, v.nodes[0].target.join()]),
    );
    ok(!r.length, "axe " + viewport.width + " " + JSON.stringify(r));
    await p.close();
  }
  // anchos límite
  for (const w of [320, 360, 390, 768, 1024, 1199, 1200, 1280, 1440, 1920]) {
    const p = await b.newPage({ viewport: { width: w, height: 800 } });
    await p.goto(BASE, { waitUntil: "networkidle" });
    const r = await p.evaluate(() => {
      const hdr = document.querySelector("header > div");
      const kids = [...hdr.children].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect());
      return {
        sw: document.documentElement.scrollWidth,
        overlap: kids.some((k, i) => i && k.left < kids[i - 1].right - 1),
        right: Math.round(kids.at(-1).right),
        imgTop: Math.round(document.querySelector("#inicio img").getBoundingClientRect().top),
      };
    });
    ok(r.sw <= w && !r.overlap && r.right <= w, "ancho " + w + " " + JSON.stringify(r));
    await p.close();
  }
  // rutas existentes
  const c = await b.newContext();
  for (const path of [
    "/contacto",
    "/aviso-legal",
    "/privacidad",
    "/cookies",
    "/terminos",
    "/robots.txt",
    "/sitemap.xml",
    "/icon.svg",
    "/funcionalidades/entregas",
    "/funcionalidades/entregas/demo",
  ]) {
    const r = await c.request.get(BASE + path);
    ok(r.status() === 200, path + " → " + r.status());
  }
  await b.close();
})().then(() => fin(), fin);
