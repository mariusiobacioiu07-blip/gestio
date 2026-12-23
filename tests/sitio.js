// Todo el sitio: enlaces, cabecera y pie, privacidad, formulario, 404, tamaños y accesibilidad.
const { BASE, AXE, abrirNavegador, contador, repartir, parte } = require("./apoyo");
const PAGES = [
  "/",
  "/contacto",
  "/aviso-legal",
  "/privacidad",
  "/cookies",
  "/terminos",
  "/funcionalidades/entregas",
  "/funcionalidades/recogidas",
];
const { ok, fin } = contador();
(async () => {
  const b = await abrirNavegador();
  if (parte === 0) {
    // 1. Rastreo de todos los enlaces internos
    const ctx = await b.newContext({ javaScriptEnabled: false });
    const p = await ctx.newPage();
    await p.route(
      (u) => !u.href.startsWith(BASE),
      (r) => r.abort(),
    );
    const seen = new Map(),
      ids = new Map(),
      links = [];
    for (const path of PAGES) {
      const r = await p.goto(BASE + path, { waitUntil: "domcontentloaded" });
      ok(r.status() === 200, "página " + path + " " + r.status());
      const found = await p.$$eval("a[href], link[rel=canonical]", (as) => as.map((a) => [a.tagName, a.getAttribute("href")]));
      for (const [tag, h] of found) links.push([path, tag, h]);
    }
    let count = 0;
    for (const [from, tag, h] of links) {
      if (!h || /^(mailto:|tel:|javascript:|data:)/.test(h)) continue;
      let u = new URL(h, BASE + from);
      if (u.host === "gestio.com.es") u = new URL(u.pathname + u.hash, BASE);
      if (u.origin !== BASE) continue;
      count++;
      if (!seen.has(u.pathname)) {
        const r = await ctx.request.get(BASE + u.pathname);
        seen.set(u.pathname, r.status());
        ids.set(u.pathname, await r.text());
      }
      ok(seen.get(u.pathname) === 200, from + " → " + h + " " + seen.get(u.pathname));
      if (u.hash.length > 1) ok(ids.get(u.pathname).includes('id="' + u.hash.slice(1) + '"'), from + " → ancla " + h);
    }
    ok(count > 100, "solo se han revisado " + count + " enlaces");
    // 2. Cabecera y pie idénticos, sin cookies ni peticiones externas
    let header, footer;
    for (const path of PAGES) {
      const c = await b.newContext();
      const q = await c.newPage();
      const ext = [],
        errs = [];
      q.on("request", (r) => !r.url().startsWith(BASE) && !r.url().startsWith("data:") && ext.push(r.url()));
      q.on("pageerror", (e) => errs.push(e.message));
      q.on("console", (m) => m.type() === "error" && errs.push(m.text()));
      await q.goto(BASE + path, { waitUntil: "networkidle" });
      const h = await q.locator("header").innerText(),
        f = await q.locator("footer").innerText();
      header ??= h;
      footer ??= f;
      ok(h === header, "cabecera distinta en " + path);
      ok(f === footer, "pie distinto en " + path);
      const store = await q.evaluate(() => localStorage.length + sessionStorage.length + document.cookie.length);
      ok((await c.cookies()).length === 0 && store === 0, "cookies/almacenamiento en " + path);
      ok(ext.length === 0, "peticiones externas en " + path + " " + ext);
      ok(errs.length === 0, "errores en " + path + " " + errs);
      const txt = await q.content();
      ok(!/herramientas gratu|herramientas\.html|gmail|adsbygoogle|formspree|stripe/i.test(txt), "resto antiguo en " + path);
      ok(!(await q.locator("body").innerText()).includes("Pendiente de revisión"), "nota interna en " + path);
      await c.close();
    }
    // 3. Navegación entre páginas
    const q = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    for (const [label, hash] of [
      ["Inicio", "inicio"],
      ["Funcionalidades", "funcionalidades"],
      ["Sectores", "sectores"],
      ["Cómo funciona", "como-funciona"],
      ["Precios", "precios"],
    ]) {
      await q.goto(BASE + "/privacidad");
      await q.locator('header nav[aria-label="Principal"]').getByRole("link", { name: label, exact: true }).click();
      await q.waitForTimeout(600);
      const top = await q.locator("#" + hash).evaluate((e) => Math.round(e.getBoundingClientRect().top));
      ok(q.url().endsWith("/#" + hash) && top > -5 && top < 110, "desde privacidad, " + label + " " + top);
    }
    await q.goto(BASE + "/");
    await q.locator('header nav[aria-label="Principal"]').getByRole("link", { name: "Contacto" }).click();
    await q.waitForURL("**/contacto");
    ok((await q.locator('header a[aria-current="page"]').first().innerText()) === "Contacto", "marca de página activa");
    const nf = await q.goto(BASE + "/herramientas.html");
    ok(
      nf.status() === 404 &&
        (await q.getByRole("heading", { name: "Página no encontrada" }).count()) === 1 &&
        (await q.locator("header").count()) === 1,
      "página 404",
    );
    // 4. Formulario de demostración: no debe salir ningún dato
    const sent = [];
    q.on("request", (r) => {
      if (r.method() !== "GET" || r.url().includes("?")) sent.push(r.method() + " " + r.url());
    });
    await q.goto(BASE + "/contacto");
    ok(await q.getByText("El formulario todavía no está operativo: no envía").isVisible(), "sin aviso previo");
    await q.getByLabel("Nombre").fill("Prueba");
    await q.getByLabel("Correo electrónico").fill("prueba@example.com");
    await q.getByLabel("Mensaje").fill("Texto de prueba");
    await q.getByLabel("Nombre").press("Enter");
    await q.getByRole("button", { name: "Enviar mensaje" }).click();
    ok(await q.getByRole("status").filter({ hasText: "No se ha enviado nada" }).isVisible(), "sin mensaje tras pulsar");
    await q.waitForTimeout(500);
    ok(sent.length === 0 && q.url() === BASE + "/contacto", "el formulario envía " + sent);
    ok((await q.evaluate(() => localStorage.length + sessionStorage.length + document.cookie.length)) === 0, "guarda datos");
    const nj = await (await b.newContext({ javaScriptEnabled: false })).newPage();
    await nj.goto(BASE + "/contacto");
    await nj.getByLabel("Nombre").fill("a");
    await nj.getByLabel("Nombre").press("Enter");
    await nj.waitForTimeout(300);
    ok(nj.url() === BASE + "/contacto", "envía sin JavaScript");
  }
  // 5. Adaptación y accesibilidad de todas las páginas
  const sizes = [
    [320, 568],
    [375, 667],
    [428, 926],
    [926, 428],
    [768, 1024],
    [834, 1194],
    [1024, 768],
    [1199, 800],
    [1200, 800],
    [1440, 900],
    [1920, 1080],
  ];
  for (const [path, [w, h]] of repartir(PAGES.flatMap((x) => sizes.map((t) => [x, t])))) {
    const m = w < 1024 || h < 500;
    const s = await b.newPage({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m, reducedMotion: "reduce" });
    await s.goto(BASE + path, { waitUntil: "networkidle" });
    const r = await s.evaluate(() => {
      const vw = document.documentElement.clientWidth,
        o = [];
      if (document.documentElement.scrollWidth > vw) o.push("scroll");
      for (const e of document.querySelectorAll("body *")) {
        if (e.closest("dialog,[hidden],.sr-only,.hidden")) continue;
        const b = e.getBoundingClientRect();
        if (!b.width) continue;
        if (b.right > vw + 1 || b.left < -1) o.push("fuera " + e.tagName + " " + e.textContent.trim().slice(0, 20));
        if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.clientWidth && e.scrollWidth > e.clientWidth + 1)
          o.push("desborda " + e.textContent.trim().slice(0, 20));
      }
      return o.slice(0, 4);
    });
    ok(r.length === 0, path + " " + w + "x" + h + " " + r);
    if (w === 428 || w === 1440) {
      await s.addScriptTag({ path: AXE });
      const v = await s.evaluate(async () => (await axe.run()).violations.map((v) => v.id + ":" + v.nodes[0].target.join()));
      ok(v.length === 0, "axe " + path + " " + w + " " + v);
    }
    await s.close();
  }
  await b.close();
})().then(() => fin(), fin);
