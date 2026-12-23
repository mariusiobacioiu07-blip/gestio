// Página de inicio: 25 tamaños de pantalla sin desbordes, menú y avisos dentro de la pantalla.
const { BASE, abrirNavegador, contador, repartir } = require("./apoyo");
const { ok, fin } = contador();
const sizes = repartir([
  [320, 568],
  [360, 780],
  [375, 667],
  [390, 844],
  [414, 896],
  [428, 926],
  [568, 320],
  [667, 375],
  [844, 390],
  [926, 428],
  [600, 960],
  [768, 1024],
  [820, 1180],
  [834, 1194],
  [1024, 768],
  [1024, 1366],
  [1180, 820],
  [1199, 800],
  [1200, 800],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1536, 864],
  [1920, 1080],
  [2560, 1440],
]);
(async () => {
  const b = await abrirNavegador();
  for (const [w, h] of sizes) {
    const mobile = w < 1024 || h < 500;
    const key = w + "x" + h;
    const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: mobile, isMobile: mobile, reducedMotion: "reduce" });
    await p.goto(BASE, { waitUntil: "networkidle" });
    await p.locator('button[aria-controls="mas-funciones"]').click();
    await p.$$eval("details", (ds) => ds.forEach((d) => (d.open = true)));
    await p.waitForTimeout(700);
    const r = await p.evaluate(() => {
      const out = [],
        vw = document.documentElement.clientWidth;
      if (document.documentElement.scrollWidth > vw) out.push("scroll horizontal " + document.documentElement.scrollWidth);
      for (const e of document.querySelectorAll("body *")) {
        if (e.closest("dialog,[hidden],.sr-only")) continue;
        const b = e.getBoundingClientRect();
        if (!b.width) continue;
        if (b.right > vw + 1 || b.left < -1) out.push("fuera: " + e.tagName + " " + e.textContent.trim().slice(0, 25));
        // texto recortado o que se sale de su caja
        if ([...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.clientWidth && e.scrollWidth > e.clientWidth + 1)
          out.push("texto desborda: " + e.tagName + " " + e.textContent.trim().slice(0, 25));
      }
      // textos de tarjetas partidos a mitad de palabra
      for (const e of document.querySelectorAll("#sectores li span:last-child,#funcionalidades li span,#precios h3")) {
        for (const word of e.textContent.split(/\s+/).filter((x) => x.length > 3)) {
          const range = document.createRange(),
            t = e.firstChild;
          if (!t || t.nodeType !== 3) break;
          const i = t.textContent.indexOf(word);
          if (i < 0) continue;
          range.setStart(t, i);
          range.setEnd(t, i + word.length);
          if (range.getClientRects().length > 1) out.push("palabra partida: " + word);
        }
      }
      const hdr = [...document.querySelector("header > div").children].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect());
      hdr.forEach((k, i) => {
        if (i && k.left < hdr[i - 1].right + 4) out.push("cabecera solapada");
      });
      return { out: [...new Set(out)].slice(0, 8) };
    });
    // menú desplegado (tamaños con hamburguesa): todo alcanzable
    if (w < 1200) {
      await p.evaluate(() => scrollTo(0, 0));
      await p.locator('button[aria-controls="menu-movil"]').click();
      const m = await p.evaluate(() => {
        const n = document.querySelector("#menu-movil");
        n.scrollTop = 1e4;
        const last = [...n.querySelectorAll("button")].at(-1).getBoundingClientRect();
        return Math.round(innerHeight - last.bottom);
      });
      if (m < 0) r.out.push("menú: último botón fuera de pantalla " + m);
      await p.keyboard.press("Escape");
    }
    await p.locator("#inicio").getByRole("button", { name: "Probar gratis" }).click();
    const d = await p.locator("dialog").evaluate((e) => {
      const b = e.getBoundingClientRect();
      return b.left >= 0 && b.right <= innerWidth + 1 && b.top >= 0 && b.bottom <= innerHeight + 1;
    });
    if (!d) r.out.push("aviso no cabe en pantalla");
    await p.keyboard.press("Escape");
    // el móvil de ejemplo no recorta su contenido
    const recortado = await p
      .locator("#aplicacion figure > div")
      .first()
      .evaluate((e) => {
        const s = e.lastElementChild,
          col = s.children[1],
          bar = s.lastElementChild.getBoundingClientRect();
        return col.scrollHeight > col.clientHeight + 1 || bar.bottom > s.getBoundingClientRect().bottom + 1;
      });
    if (recortado) r.out.push("móvil de ejemplo recortado");
    ok(!r.out.length, key + " " + r.out.join(" | "));
    await p.close();
  }
  await b.close();
})().then(() => fin(), fin);
