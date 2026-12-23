// Ayuda en el navegador: recorridos guiados completos, conversación, explicaciones y configuración recomendada.
const { AXE, BASE, abrirNavegador, contador, cargarLogica, repartir, rutaCaptura } = require("./apoyo");
const { ok, fin } = contador();
const { help } = cargarLogica("help", ["content/help/es/index.ts"])("content/help/es/index");
const TAMANOS = [
  [428, 926],
  [320, 640],
  [820, 1180],
  [1440, 900],
];

(async () => {
  const b = await abrirNavegador();
  const errs = [];
  const ext = [];
  const abrir = async (ruta, [width, height], conservar) => {
    const ctx = conservar ?? (await b.newContext({ viewport: { width, height }, reducedMotion: "reduce", hasTouch: width < 900 }));
    const p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    p.on("pageerror", (e) => errs.push(e.message));
    p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
    p.on("request", (r) => !r.url().startsWith(BASE) && !/^(data|blob):/.test(r.url()) && ext.push(r.url()));
    await p.goto(BASE + ruta, { waitUntil: "networkidle" });
    return p;
  };
  const panel = (p) => p.locator('dialog[data-help="panel"]');
  const tarjeta = (p) => p.locator('[data-help="recorrido"]');
  const pedirAyuda = (p) => p.locator('[data-help="boton"] button').click();
  const guardado = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("gestio-ayuda") ?? "null"));
  const accesible = async (p, donde) => {
    if (!(await p.evaluate(() => Boolean(window.axe)))) await p.addScriptTag({ path: AXE });
    const { violations } = await p.evaluate(() => axe.run(document, { resultTypes: ["violations"] }));
    ok(violations.length === 0, `${donde}: ${violations.map((v) => v.id + " " + v.nodes[0].target)}`);
  };
  const sinDesborde = async (p, donde) =>
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), donde + ": desborda");
  const pregunta = async (p, texto) => {
    await panel(p).getByLabel("Escribe tu pregunta").fill(texto);
    await panel(p).getByRole("button", { name: "Preguntar", exact: true }).last().click();
  };

  /** Recorre un tutorial entero solo con «Siguiente» y comprueba cada paso. */
  const recorrer = async (tour, tamano) => {
    const donde = (i) => `${tour.id} ${tamano[0]} paso ${i + 1}`;
    const p = await abrir(tour.href, tamano);
    await pedirAyuda(p);
    await panel(p).getByRole("button", { name: "Recorridos guiados" }).click();
    await panel(p)
      .getByRole("button", { name: `Empezar ${tour.title}`, exact: true })
      .click();
    for (const [i, paso] of tour.steps.entries()) {
      await tarjeta(p).getByRole("heading", { name: paso.title, exact: true }).waitFor();
      if (paso.anchor) {
        // El marco rodea justo el elemento de este paso, no el del anterior.
        const rodea = await p
          .waitForFunction(
            (ancla) => {
              const f = document.querySelector('[data-help="foco"]')?.getBoundingClientRect();
              const e = [...document.querySelectorAll(`[data-tour="${ancla}"]`)].map((x) => x.getBoundingClientRect()).find((r) => r.width);
              return f && e && f.left <= e.left && f.right >= e.right && f.top <= e.top && f.bottom >= e.bottom;
            },
            paso.anchor,
            { timeout: 6000 },
          )
          .catch(() => null);
        ok(rodea, donde(i) + ": no resalta «" + paso.anchor + "»");
        if (!rodea) {
          await tarjeta(p)
            .getByRole("button", { name: i === tour.steps.length - 1 ? "Finalizar" : "Siguiente" })
            .click();
          continue;
        }
        await p.waitForTimeout(80);
        // Lo resaltado se ve y la tarjeta no lo tapa por arriba.
        const v = await p.evaluate(() => {
          const f = document.querySelector('[data-help="foco"]').getBoundingClientRect();
          const t = document.querySelector('[data-help="recorrido"]').getBoundingClientRect();
          const lado = f.right <= t.left + 8;
          return {
            visible: f.width > 20 && f.bottom > 0 && f.top < innerHeight,
            libre: lado || Math.min(f.bottom, t.top) - Math.max(f.top, 0) >= Math.min(f.height, 40) - 8,
            t: t.top,
          };
        });
        ok(v.visible && v.libre, donde(i) + ": tapado o fuera de la pantalla " + JSON.stringify(v));
      }
      ok((await tarjeta(p).getByRole("progressbar").getAttribute("aria-valuenow")) === String(i + 1), donde(i) + ": progreso");
      const caja = await tarjeta(p).boundingBox();
      ok(
        caja.x >= 0 && caja.x + caja.width <= tamano[0] && caja.y >= 0 && caja.y + caja.height <= tamano[1],
        donde(i) + ": la tarjeta no cabe",
      );
      await sinDesborde(p, donde(i));
      const ultimo = i === tour.steps.length - 1;
      ok((await tarjeta(p).getByRole("button", { name: "Pausar" }).count()) === 1, donde(i) + ": pausar");
      ok((await tarjeta(p).getByRole("button", { name: "Saltar recorrido" }).count()) === (ultimo ? 0 : 1), donde(i) + ": saltar");
      if (i === 1) await accesible(p, donde(i));
      if (i === 1 && tamano[0] === 428) await p.screenshot({ path: rutaCaptura("ayuda-" + tour.id) }).catch(() => {});
      await tarjeta(p)
        .getByRole("button", { name: ultimo ? "Finalizar" : "Siguiente" })
        .click();
    }
    ok((await tarjeta(p).count()) === 0, tour.id + ": termina");
    ok((await guardado(p)).tours[tour.id].state === "hecho", tour.id + ": queda como hecho");
    ok(await p.locator('[data-help="boton"]').isVisible(), tour.id + ": vuelve el botón de ayuda");
    ok((await p.evaluate(() => document.body.style.paddingBottom)) === "", tour.id + ": deja la página como estaba");
    await p.context().close();
  };

  const llevame = (a) => new RegExp("^Llévame allí ?: " + a.place.label + "$");
  const casos = {};
  for (const tour of help.tours) for (const t of TAMANOS) casos[`recorrido ${tour.id} ${t[0]}`] = () => recorrer(tour, t);

  for (const t of TAMANOS)
    casos["conversación " + t[0]] = async () => {
      const p = await abrir("/funcionalidades/recogidas/demo", t);
      ok((await guardado(p)) === null, "sin usar la ayuda no se guarda nada");
      await p.getByRole("navigation", { name: "Perspectivas de la demostración" }).getByRole("button", { name: "Trabajador" }).click();
      await pedirAyuda(p);
      ok(/Trabajador/.test(await panel(p).innerText()), "indica la pantalla");
      ok(/No contesta una persona ni una inteligencia artificial/.test(await panel(p).innerText()), "no finge ser nadie");
      await accesible(p, "chat " + t[0]);
      const caja = await panel(p).boundingBox();
      ok(caja.x >= 0 && caja.x + caja.width <= t[0] && caja.y >= 0 && caja.y + caja.height <= t[1] + 1, "el panel cabe en " + t[0]);
      // Árbol.
      await panel(p).getByRole("button", { name: "No me lo pueden dar" }).click();
      await panel(p).getByRole("button", { name: "Falta el embalaje u otra condición" }).click();
      ok(/Depende de lo que haya decidido la empresa/.test(await panel(p).innerText()), "llega a la respuesta");
      if (t[0] === 428) await p.screenshot({ path: rutaCaptura("ayuda-chat") }).catch(() => {});
      await panel(p).getByRole("button", { name: "Volver atrás" }).click();
      ok(!/Depende de lo que haya decidido/.test(await panel(p).innerText()), "vuelve atrás");
      // Texto libre con faltas y una pregunta que no conoce.
      await pregunta(p, "no tengo covertura");
      ok(/Se guarda en el móvil y se envía al recuperar la conexión/.test(await panel(p).innerText()), "entiende una falta de ortografía");
      ok(/Simulado en la demostración/.test(await panel(p).innerText()), "distingue lo simulado");
      await pregunta(p, "receta de paella");
      ok(/No tengo una respuesta preparada/.test(await panel(p).innerText()), "reconoce lo que no sabe");
      ok((await panel(p).getByRole("list", { name: "Respuestas rápidas" }).getByRole("button").count()) > 0, "ofrece alternativas");
      // La conversación sigue al cerrar y se puede empezar de nuevo.
      await p.keyboard.press("Escape");
      ok((await panel(p).count()) === 0, "se cierra con Escape");
      await pedirAyuda(p);
      ok(/receta de paella/.test(await panel(p).innerText()), "conserva la conversación");
      await panel(p).getByRole("button", { name: "Empezar de nuevo" }).click();
      ok(!/receta de paella/.test(await panel(p).innerText()), "empieza de nuevo");
      // Llévame allí y Enséñame paso a paso.
      await pregunta(p, "como recibo una recogida en el almacen");
      await panel(p)
        .getByRole("button", { name: /^Llévame allí/ })
        .last()
        .click();
      await p.locator('[data-help="foco"]').waitFor();
      ok(await p.locator('[data-tour="recepcion"]').isVisible(), "llévame allí abre Almacén");
      await p.locator('[data-help="foco"]').waitFor({ state: "detached" });
      await pedirAyuda(p);
      await panel(p).getByRole("button", { name: "Enséñame paso a paso" }).last().click();
      ok(/Recibir en el almacén/.test(await tarjeta(p).innerText()), "enséñame inicia el recorrido");
      ok((await guardado(p)) === null, "empezar no guarda hasta avanzar");
      await p.keyboard.press("Escape");
      ok((await tarjeta(p).count()) === 0 && (await guardado(p)).tours["recogidas.almacen"].state === "pausado", "Escape pausa");
      await p.context().close();
    };

  casos["enlaces «Llévame allí»"] = async () => {
    const p = await abrir("/funcionalidades/recogidas/demo", [1440, 900]);
    // Todos los destinos de Recogidas, sin recargar.
    for (const a of help.articles.filter((x) => x.module === "recogidas" && x.place)) {
      await pedirAyuda(p);
      const nuevo = panel(p).getByRole("button", { name: "Empezar de nuevo" });
      if (await nuevo.count()) await nuevo.click();
      await pregunta(p, a.question);
      const enlace = panel(p).getByRole("button", { name: llevame(a) });
      if (!(await enlace.count()))
        await panel(p).getByRole("list", { name: "Respuestas rápidas" }).getByRole("button", { name: a.question, exact: true }).click();
      await enlace.last().click();
      if (a.place.anchor) {
        await p
          .locator('[data-help="foco"]')
          .waitFor({ timeout: 6000 })
          .catch(() => {});
        ok((await p.locator('[data-help="foco"]').count()) === 1, `${a.id}: no llega a ${a.place.label}`);
      } else {
        await p.waitForURL("**" + a.place.href);
        await p.goto(BASE + "/funcionalidades/recogidas/demo", { waitUntil: "networkidle" });
      }
    }
    await p.context().close();
  };
  // Los de configuración funcionan recién entrado, con el panel abierto y desde cualquier otra página.
  for (const desde of ["primer acceso", "panel", "la web"])
    casos["enlaces de configuración desde " + desde] = async () => {
      const p = await abrir(desde === "la web" ? "/contacto" : "/primer-acceso", [428, 926]);
      const entrar = async () => {
        await p.getByRole("button", { name: "Entrar por primera vez" }).click();
        await p.getByRole("button", { name: "Prefiero elegir una plantilla" }).click();
        await p.getByRole("button", { name: "Elegir esta configuración Profesional" }).click();
        await p.getByRole("button", { name: "Entrar en mi panel" }).click();
      };
      if (desde === "panel") await entrar();
      const suyos = help.articles.filter((x) => x.module === "configuracion" && x.place);
      // En el panel también se atienden los de Entregas y Recogidas, sin salir de la empresa.
      const otros =
        desde === "panel"
          ? help.articles.filter((x) => /^(entregas|recogidas)$/.test(x.module) && x.place?.tab && !x.place.open?.length)
          : [];
      for (const a of [...(desde === "la web" ? suyos.slice(0, 4) : suyos), ...otros]) {
        if (desde === "la web") await p.goto(BASE + "/contacto", { waitUntil: "networkidle" });
        await pedirAyuda(p);
        const nuevo = panel(p).getByRole("button", { name: "Empezar de nuevo" });
        if (await nuevo.count()) await nuevo.click();
        await pregunta(p, a.question);
        const enlace = panel(p).getByRole("button", { name: llevame(a) });
        if (!(await enlace.count())) {
          const rapida = panel(p).getByRole("list", { name: "Respuestas rápidas" }).getByRole("button", { name: a.question, exact: true });
          if (!(await rapida.count())) {
            // Si la pregunta nombra una opción, configurando se explica la opción y cómo está ahora.
            ok((await panel(p).getByRole("button", { name: "Explicación completa" }).count()) > 0, `${a.id} desde ${desde}: no se ofrece`);
            await p.keyboard.press("Escape");
            continue;
          }
          await rapida.click();
        }
        await enlace.last().click();
        await p
          .locator('[data-help="foco"]')
          .waitFor({ timeout: 5000 })
          .catch(() => {});
        ok((await p.locator('[data-help="foco"]').count()) === 1, `${a.id} desde ${desde}: no llega a ${a.place.label}`);
        ok(new URL(p.url()).pathname === "/primer-acceso", `${a.id} desde ${desde}: sale de la empresa`);
      }
      await p.context().close();
    };
  casos["enlaces de Entregas y de la web"] = async () => {
    const p = await abrir("/funcionalidades/entregas/demo", [1440, 900]);
    for (const a of help.articles.filter((x) => x.module === "entregas" && x.place?.anchor)) {
      await pedirAyuda(p);
      const nuevo = panel(p).getByRole("button", { name: "Empezar de nuevo" });
      if (await nuevo.count()) await nuevo.click();
      await pregunta(p, a.question);
      const enlace = panel(p).getByRole("button", { name: llevame(a) });
      if (!(await enlace.count()))
        await panel(p).getByRole("list", { name: "Respuestas rápidas" }).getByRole("button", { name: a.question, exact: true }).click();
      await enlace.last().click();
      await p
        .locator('[data-help="foco"]')
        .waitFor({ timeout: 6000 })
        .catch(() => {});
      ok((await p.locator('[data-help="foco"]').count()) === 1, `${a.id}: no llega a ${a.place.label}`);
    }
    for (const a of help.articles.filter((x) => x.module === "general" && x.place)) {
      await p.goto(BASE + "/contacto", { waitUntil: "networkidle" });
      await pedirAyuda(p);
      await pregunta(p, a.question);
      const enlace = panel(p).getByRole("button", { name: llevame(a) });
      if (!(await enlace.count()))
        await panel(p).getByRole("list", { name: "Respuestas rápidas" }).getByRole("button", { name: a.question, exact: true }).click();
      await enlace.last().click();
      const [ruta, seccion] = a.place.href.split("#");
      await p.waitForURL((u) => u.pathname === ruta);
      if (seccion) {
        await p
          .waitForFunction((id) => document.getElementById(id)?.getBoundingClientRect().top < innerHeight, seccion, { timeout: 5000 })
          .catch(() => {});
        ok(
          await p.evaluate((id) => Math.abs(document.getElementById(id).getBoundingClientRect().top) < innerHeight, seccion),
          `${a.id}: no baja a #${seccion}`,
        );
      } else ok(true, a.id);
    }
    await p.context().close();
  };

  casos["practicar, pausar, continuar y repetir"] = async () => {
    const p = await abrir("/funcionalidades/recogidas/demo", [428, 926]);
    const bienvenida = p.getByRole("region", { name: "¿Es tu primera vez aquí?" });
    await bienvenida.getByRole("button", { name: /^Trabajador/ }).click();
    await tarjeta(p).getByRole("button", { name: "Siguiente" }).click();
    await p.locator('[data-help="foco"]').waitFor();
    // Pulsar lo resaltado avanza solo.
    await p.locator('[data-tour="visita-pendiente"]').filter({ visible: true }).first().click();
    await tarjeta(p).getByRole("heading", { name: "Qué hay que recoger" }).waitFor();
    ok(true, "practicar avanza");
    await tarjeta(p).getByRole("button", { name: "Anterior" }).click();
    ok(/2 de 10/.test(await tarjeta(p).innerText()), "anterior");
    await tarjeta(p).getByRole("button", { name: "Siguiente" }).click();
    await tarjeta(p).getByRole("button", { name: "Pausar" }).click();
    const g = await guardado(p);
    ok(
      JSON.stringify(g) === JSON.stringify({ tours: { "recogidas.trabajador": { step: 2, state: "pausado" } }, welcomed: ["recogidas"] }),
      "solo guarda el progreso: " + JSON.stringify(g),
    );
    // En otra visita, la bienvenida no vuelve y el recorrido sigue donde estaba.
    const q = await abrir("/funcionalidades/recogidas/demo", [428, 926], p.context());
    ok((await q.getByText("¿Es tu primera vez aquí?").count()) === 0, "la bienvenida no se repite");
    await pedirAyuda(q);
    await panel(q).getByRole("button", { name: "Recorridos guiados" }).click();
    ok(/Paso 3 de 10/.test(await panel(q).innerText()), "muestra dónde quedó");
    await panel(q).getByRole("button", { name: "Continuar Una recogida en el móvil" }).click();
    await tarjeta(q).getByRole("heading", { name: "Qué hay que recoger" }).waitFor();
    await tarjeta(q).getByRole("button", { name: "Saltar recorrido" }).click();
    ok((await guardado(q)).tours["recogidas.trabajador"].state === "saltado", "saltar");
    await pedirAyuda(q);
    await panel(q).getByRole("button", { name: "Recorridos guiados" }).click();
    await panel(q).getByRole("button", { name: "Repetir Una recogida en el móvil" }).click();
    ok(/1 de 10/.test(await tarjeta(q).innerText()), "repetir empieza por el principio");
    // Si lo que se explica ya no está, se avisa y se puede seguir.
    await p.context().close();
    const r = await abrir("/funcionalidades/recogidas/demo", [428, 926]);
    await r.evaluate(() => localStorage.setItem("gestio-ayuda", "{estropeado"));
    await r.reload({ waitUntil: "networkidle" });
    await r.getByRole("button", { name: "Configuración avanzada" }).click();
    for (let i = 0; i < 3; i++) await r.getByRole("button", { name: "Siguiente" }).click();
    await r.getByRole("radio", { name: /^Prohibidas/ }).check();
    await pedirAyuda(r);
    await panel(r).getByRole("button", { name: "Recorridos guiados" }).click();
    await panel(r).getByRole("button", { name: "Empezar Una recogida en el móvil" }).click();
    for (let i = 0; i < 9; i++) await tarjeta(r).getByRole("button", { name: "Siguiente" }).click();
    await tarjeta(r)
      .getByText(/Ahora mismo no está en pantalla/)
      .waitFor();
    await tarjeta(r).getByRole("button", { name: "Finalizar" }).click();
    ok((await tarjeta(r).count()) === 0, "un paso sin elemento no bloquea");
    await r.context().close();
  };

  casos["explicaciones junto a las opciones"] = async () => {
    for (const [ruta, pasos] of [
      ["/funcionalidades/entregas/demo", 7],
      ["/funcionalidades/recogidas/demo", 8],
    ]) {
      const p = await abrir(ruta, [428, 926]);
      await p.getByRole("button", { name: "Configuración avanzada" }).click();
      const vistas = new Set();
      for (let i = 1; i < pasos; i++) {
        const iconos = p.locator('[data-tour^="ayuda-"]').filter({ visible: true });
        ok((await iconos.count()) > 0, `${ruta} paso ${i}: sin explicación`);
        for (const icono of await iconos.all()) {
          const id = (await icono.getAttribute("data-tour")).slice(6);
          await icono.click();
          const tip = help.tips.find((t) => t.id === id);
          const texto = await panel(p).innerText();
          ok(
            texto.includes(tip.what) &&
              texto.includes(tip.when) &&
              tip.effects.every((e) => texto.includes(e.option)) &&
              tip.examples.every((e) => texto.includes(e.sector)),
            id + ": explicación completa",
          );
          if (!vistas.size) await accesible(p, "explicación");
          vistas.add(id);
          await panel(p).getByRole("button", { name: "Cerrar ayuda" }).click();
          ok(await icono.evaluate((e) => e === document.activeElement), id + ": devuelve el foco");
        }
        await p.getByRole("button", { name: "Siguiente" }).click();
      }
      await p.context().close();
    }
  };

  casos["configuración recomendada"] = async () => {
    for (const modulo of ["entregas", "recogidas"])
      for (const t of [
        [428, 926],
        [1440, 900],
      ]) {
        const p = await abrir(`/funcionalidades/${modulo}/demo`, t);
        const abrirAsistente = () => p.getByRole("button", { name: "Configuración recomendada" }).click();
        const responder = async (n) => {
          const total = Number(
            (
              await panel(p)
                .getByText(/^Pregunta 1 de/)
                .innerText()
            )
              .split(" ")
              .at(-1),
          );
          for (let i = 0; i < total; i++) {
            const sigue = panel(p).getByRole("button", { name: i === total - 1 ? "Ver propuesta" : "Siguiente" });
            if (n === 0 && i === 0) ok(await sigue.isDisabled(), "no avanza sin responder");
            await panel(p)
              .getByRole("radio")
              .nth(n % (await panel(p).getByRole("radio").count()))
              .check();
            await sigue.click();
          }
        };
        await abrirAsistente();
        await responder(0);
        await accesible(p, `propuesta ${modulo} ${t[0]}`);
        await sinDesborde(p, `propuesta ${modulo} ${t[0]}`);
        if (t[0] === 428) await p.screenshot({ path: rutaCaptura("ayuda-propuesta-" + modulo) }).catch(() => {});
        const elegir = panel(p).getByLabel("Asignación automática por zona");
        await elegir.selectOption((await elegir.inputValue()) === "si" ? "no" : "si");
        const aplicar = panel(p).getByRole("button", { name: /^Aplicar \d+ cambio/ });
        const n = Number((await aplicar.innerText()).match(/\d+/)[0]);
        ok(n > 0 && (await panel(p).getByText("Cambia", { exact: true }).count()) === n, "cuenta los cambios");
        // Salir sin aplicar no toca nada.
        await panel(p).getByRole("button", { name: "Dejarlo como está" }).click();
        ok((await p.getByText("· modificada").count()) === 0, "salir no cambia nada");
        await abrirAsistente();
        await responder(0);
        await aplicar.click();
        ok(/ajuste\(s\) cambiado\(s\)/.test(await panel(p).innerText()), "aplica");
        await panel(p).getByRole("button", { name: "Cerrar", exact: true }).click();
        ok((await p.getByText("· modificada").count()) === 1, "queda como modificada");
        // Con una configuración propia, pide confirmación.
        await abrirAsistente();
        await responder(1);
        ok(await aplicar.isDisabled(), "no sobrescribe sin confirmación");
        await panel(p)
          .getByRole("checkbox", { name: /^Entiendo/ })
          .check();
        await aplicar.click();
        await panel(p).getByRole("button", { name: "Probarla" }).click();
        ok(await p.locator('[data-tour="jornada"]').isVisible(), "se prueba en el móvil");
        await p.context().close();
      }
  };

  casos["el botón no tapa lo importante"] = async () => {
    for (const t of [
      [428, 926],
      [320, 640],
      [820, 1180],
    ])
      for (const ruta of [
        "/",
        "/contacto",
        "/funcionalidades/recogidas",
        "/funcionalidades/entregas/demo",
        "/funcionalidades/recogidas/demo",
      ]) {
        const p = await abrir(ruta, t);
        const vistas = ruta.endsWith("/demo") ? ["Configurar", "Empresa", "Trabajador", "Almacén"] : [""];
        for (const v of vistas) {
          if (v) await p.getByRole("navigation", { name: "Perspectivas de la demostración" }).getByRole("button", { name: v }).click();
          const caja = await p.locator('[data-help="boton"] button').boundingBox();
          ok(caja.width >= 44 && caja.height >= 44 && caja.width <= 130, `${ruta} ${v} ${t[0]}: tamaño del botón`);
          // Al final de la página no queda nada pulsable debajo, así que siempre se puede destapar.
          await p.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
          await p.waitForTimeout(250);
          const debajo = await p.evaluate(() => {
            const r = document.querySelector('[data-help="boton"]').getBoundingClientRect();
            return [...document.querySelectorAll("a,button,input,select,summary")]
              .filter((e) => !e.closest("[data-help]"))
              .filter((e) => {
                const c = e.getBoundingClientRect();
                return c.width && c.height && c.right > r.left && c.left < r.right && c.bottom > r.top && c.top < r.bottom;
              })
              .map((e) => e.textContent.trim().slice(0, 30));
          });
          ok(debajo.length === 0, `${ruta} ${v} ${t[0]}: tapa ${debajo}`);
          await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
        }
        // Al bajar se aparta.
        if (ruta === "/") {
          await p.mouse.move(100, 300);
          await p.waitForTimeout(100);
          await p.mouse.wheel(0, 700);
          await p.waitForTimeout(350);
          ok((await p.locator('[data-help="boton"]').boundingBox()).y > t[1] - 20, `${t[0]}: se aparta al bajar`);
          await p.waitForFunction((alto) => document.querySelector('[data-help="boton"]').getBoundingClientRect().bottom <= alto, t[1]);
        }
        await p.context().close();
      }
  };

  for (const [nombre, caso] of repartir(Object.entries(casos))) {
    try {
      await caso();
    } catch (e) {
      ok(
        false,
        `${nombre}: ${String(e.message || e)
          .split("\n")
          .slice(0, 5)
          .join(" | ")
          .slice(0, 400)}`,
      );
    }
  }
  ok(errs.length === 0, "errores de consola: " + errs.slice(0, 3));
  ok(ext.length === 0, "peticiones externas: " + ext.slice(0, 3));
  await b.close();
  fin();
})().catch(fin);
