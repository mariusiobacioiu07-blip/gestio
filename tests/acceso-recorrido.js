// Primer acceso y panel de empresa: bienvenida, preguntas, propuesta, ajustes, resumen, asignaciones diarias y configuración permanente.
const { BASE, abrirNavegador, contador, parte } = require("./apoyo");
const { ok, fin } = contador();
const URL_ACCESO = BASE + "/primer-acceso";
(async () => {
  const b = await abrirNavegador();
  const abrir = async (guardado) => {
    const ctx = await b.newContext({ viewport: { width: 428, height: 926 }, reducedMotion: "reduce" });
    const p = await ctx.newPage();
    p.setDefaultTimeout(6000);
    p.fuera = [];
    p.errores = [];
    p.on("request", (r) => !r.url().startsWith(BASE) && !r.url().startsWith("data:") && p.fuera.push(r.url()));
    p.on("pageerror", (e) => p.errores.push(e.message));
    p.on("console", (m) => m.type() === "error" && p.errores.push(m.text()));
    await p.goto(URL_ACCESO);
    if (guardado) {
      await p.evaluate((g) => localStorage.setItem("gestio-configuracion", g), guardado);
      await p.reload();
    }
    await p.getByRole("heading", { name: "Entra en Gestio" }).waitFor();
    // Atajos comunes: botones visibles, perspectiva, apartado y ventana abierta.
    p.btn = (name, exact = false) => p.getByRole("button", { name, exact }).filter({ visible: true });
    p.tab = (n) => p.getByRole("navigation", { name: "Perspectivas de la demostración" }).getByRole("button", { name: n }).click();
    p.sec = (n) => p.getByRole("group", { name: "Apartado del panel" }).getByRole("button", { name: n }).click();
    p.ventana = p.locator("dialog[open]");
    p.opcion = (id) => p.locator(`[data-opcion="${id}"]`).filter({ visible: true });
    p.h1 = (t) => p.getByRole("heading", { level: 1, name: t }).filter({ visible: true }).waitFor();
    p.guardado = () => p.evaluate(() => JSON.parse(localStorage.getItem("gestio-configuracion")));
    return p;
  };
  /** Contesta la pregunta en pantalla y pasa a la siguiente. */
  const contestar = async (p, texto, ...opciones) => {
    await p.h1(texto);
    // Algunas respuestas llevan debajo una explicación: se busca la que empieza así.
    for (const o of opciones)
      await p
        .locator('[data-tour="pregunta"]')
        .getByLabel(new RegExp(`^${o.replace(/[()?]/g, "\\$&")}`))
        .check();
    await p
      .locator('[data-tour="pregunta"] button')
      .filter({ hasText: /Siguiente|seguir|Seguir|Ver mi propuesta/ })
      .click();
  };
  const saltar = async (p) => {
    while (await p.locator('[data-tour="pregunta"]').count())
      await p
        .locator('[data-tour="pregunta"] button')
        .filter({ hasText: /Siguiente|seguir|Seguir|Ver mi propuesta/ })
        .click();
  };
  const alPanel = async (p, plantilla = "Profesional") => {
    await p.btn("Entrar por primera vez").click();
    await p.btn("Prefiero elegir una plantilla").click();
    await p.btn(`Elegir esta configuración ${plantilla}`).click();
    await p.h1("Resumen de tu empresa");
    await p.btn("Entrar en mi panel").click();
    await p.h1("Tu empresa, hoy");
  };
  const limpio = (p, m) => {
    ok(!p.errores.length, `${m}: errores ${p.errores.slice(0, 2)}`);
    ok(!p.fuera.length, `${m}: conexiones externas ${p.fuera.slice(0, 2)}`);
  };
  try {
    if (parte === 0) {
      /* ---------- Desde el primer acceso hasta el panel ---------- */
      const p = await abrir();
      ok((await p.locator("input").count()) === 0, "el acceso simulado no pide datos");
      await p.btn("Entrar por primera vez").click();
      const saludo = await p.locator('[data-tour="bienvenida"]').innerText();
      ok(
        saludo
          .replace(/\s+/g, " ")
          .includes(
            "Configura Gestio a tu manera. Selecciona únicamente las funcionalidades que necesita tu empresa. Podrás activar, desactivar o modificar cualquier opción más adelante desde Configuración.",
          ),
        "bienvenida literal",
      );
      ok(saludo.includes("Se configura una vez y vale para todos los días"), "separa lo permanente de lo diario");
      await p.btn("Empezar", true).click();
      await contestar(p, "¿Qué actividad realiza tu empresa?", "Transporte de mercancías para terceros", "Reparto de última milla");
      await contestar(p, "¿Qué mercancías transportáis?", "Muebles y artículos del hogar", "Electrodomésticos y electrónica");
      await contestar(p, "¿Algo de lo que lleváis necesita un trato especial?", "Es frágil");
      await contestar(p, "¿Cómo está organizada vuestra empresa?", "Empresa con empleados");
      await contestar(p, "¿Con qué vehículos trabajáis?", "Vehículos propios", "Vehículos alquilados");
      await contestar(p, "¿Cuántas personas trabajan en la calle?", "De 6 a 20");
      await contestar(p, "¿Cuántos vehículos gestionáis?", "De 2 a 5");
      // Las preguntas dependen de lo anterior: sin recogidas no se pregunta por embalajes.
      await p.h1("¿Qué necesitas gestionar?");
      const total = async () => Number((await p.locator('[data-tour="pregunta"] p').first().innerText()).match(/de (\d+)/)[1]);
      await p.getByLabel(/^Entregas/).check();
      const solo = await total();
      await p.locator('[data-tour="pregunta"] input').nth(1).check();
      ok((await total()) > solo, "con recogidas hay más preguntas");
      ok((await p.getByText("Por qué te lo preguntamos:").count()) === 1, "cada pregunta dice por qué");
      await p.btn("Anterior").click();
      ok(await p.getByLabel("De 2 a 5", { exact: true }).isChecked(), "al volver se conserva la respuesta");
      await p.btn("Siguiente").click();
      ok(await p.locator('[data-tour="pregunta"] input').nth(1).isChecked(), "y la siguiente también");
      await p.btn("Siguiente").click();
      // Recargar a mitad: se sigue donde se dejó.
      await p.reload();
      await p.btn("Seguir donde lo dejé").click();
      await p.h1("¿Cuántas personas van en cada vehículo?");
      await saltar(p);
      await p.h1("Esta es la propuesta para tu empresa");
      for (const t of ["Recomendado para tu empresa", "Opcional", "Configurable más adelante"])
        ok((await p.locator("details summary").filter({ hasText: t }).count()) === 1, "propuesta: " + t);
      ok((await p.getByText("Has dicho que necesitas gestionar entregas.").count()) === 1, "la recomendación dice por qué");
      for (const n of ["Esencial", "Profesional", "Personalizada"])
        for (const boton of ["Ver qué incluye", "Elegir esta configuración", "Personalizar"])
          ok((await p.btn(`${boton} ${n}`).count()) === 1, `${boton} ${n}`);
      await p.btn("Comparar configuraciones").click();
      ok((await p.ventana.locator("tbody tr").count()) > 10, "comparación");
      await p.ventana.getByRole("button", { name: "Cerrar", exact: true }).click();

      await p.btn("Revisar apartado por apartado").click();
      await p.h1("Funcionalidades");
      const ir = (n) => p.getByLabel("Ir a otro apartado").selectOption({ label: n });
      // Ninguna opción sin explicación a la vista, en ningún apartado.
      for (const n of await p.getByLabel("Ir a otro apartado").locator("option").allInnerTexts()) {
        if (n === "Resumen final") continue;
        await ir(n);
        await p.h1(n);
        const cortas = await p.locator("[data-opcion]").evaluateAll((l) =>
          l
            .filter((e) => e.checkVisibility())
            .filter((e) => {
              const t = e.querySelector("[id$='-texto']");
              return !t || !t.checkVisibility() || t.textContent.trim().split(/\s+/).length < 6;
            })
            .map((e) => e.dataset.opcion),
        );
        ok(!cortas.length, `${n}: sin explicación visible ${cortas}`);
        ok(
          (await p.locator("[data-opcion]").count()) === (await p.locator("[data-opcion] [data-info]").count()),
          `${n}: todas tienen información ampliada`,
        );
      }
      // Selección múltiple con dependencias explicadas.
      await ir("Organización y asignación");
      for (const id of ["conductor", "ayudante", "vehiculo", "ruta"]) {
        const c = p.opcion(`asignacion.${id}`).locator("input");
        if (id === "ayudante") ok(await c.isEnabled(), "con conductor se puede activar ayudante");
        await c.check();
      }
      ok((await p.opcion("asignacion.conductor").innerText()).includes("quita antes «Ayudantes»"), "la dependencia se explica");
      ok(await p.opcion("asignacion.conductor").locator("input").isDisabled(), "y no se rompe en silencio");
      await p.opcion("asignacion.vehiculo").locator("[data-info]").click();
      const info = await p.ventana.innerText();
      for (const t of [
        "Qué hace exactamente",
        "Para qué sirve",
        "Qué empresas pueden necesitarla",
        "Cómo afecta a tus empleados",
        "Ejemplo",
        "Requisitos y combinaciones",
        "Ver el tutorial",
      ])
        ok(info.includes(t), "información ampliada: " + t);
      await p.ventana.getByRole("button", { name: "Cerrar" }).first().click();
      await p.btn("Siguiente").click();
      await p.btn("Anterior").click();
      for (const id of ["conductor", "ayudante", "vehiculo", "ruta"])
        ok(await p.opcion(`asignacion.${id}`).locator("input").isChecked(), `anterior y siguiente conservan ${id}`);
      await ir("Resumen final");
      await p.h1("Resumen de tu empresa");
      const resumen = (await p.locator('[data-tour="resumen"]').innerText()).toLowerCase();
      ok(
        /ruta/.test(resumen) && /veh[ií]culo/.test(resumen) && /conductor/.test(resumen) && /ayudante/.test(resumen),
        "el resumen recoge la combinación",
      );
      ok((await p.getByText("Tu empresa trabajará con:").count()) === 1, "título del resumen");
      await p.btn("Modificar Organización y asignación").click();
      await p.h1("Organización y asignación");
      await ir("Resumen final");
      await p.btn("Probar la aplicación del trabajador").click();
      await p.getByLabel("¿De quién es el móvil?").waitFor();
      ok((await p.locator("[data-device]").first().innerText()).length > 50, "vista previa con la aplicación real");
      await p.btn("Entrar en mi panel").click();
      await p.h1("Tu empresa, hoy");
      // Al volver otro día, se entra directamente con la misma configuración.
      const antes = await p.guardado();
      await p.reload();
      await p.btn("Entrar en mi panel").click();
      await p.h1("Tu empresa, hoy");
      ok(JSON.stringify((await p.guardado()).config) === JSON.stringify(antes.config), "la configuración no cambia al volver");
      const claves = await p.evaluate(() => Object.keys(localStorage));
      ok(
        claves.every((k) => ["gestio-configuracion", "gestio-ayuda", "gestio-asignaciones"].includes(k)) &&
          !(await p.context().cookies()).length,
        "solo se guarda lo declarado: " + claves,
      );
      limpio(p, "primer acceso");
      // Datos guardados estropeados: se empieza de nuevo sin fallar.
      for (const malo of ["{", '{"v":1}', "[]", '{"config":{"shared":3}}']) {
        await p.evaluate((g) => localStorage.setItem("gestio-configuracion", g), malo);
        await p.reload();
        await p
          .btn(/Entrar por primera vez|Entrar como otra empresa|Seguir donde/)
          .first()
          .waitFor();
      }
      limpio(p, "datos estropeados");
    }

    if (parte === 1) {
      /* ---------- Lo diario no toca lo permanente, y lo permanente no pierde nada ---------- */
      const p = await abrir();
      await alPanel(p);
      const config = JSON.stringify((await p.guardado()).config);
      await p.sec(/^Asignaciones/);
      const suelta = p.locator('[data-tour="sin-asignar"]');
      ok((await suelta.count()) === 1, "avisa de lo que nadie tiene");
      await suelta.locator("select").first().selectOption({ index: 1 });
      ok(
        (await p.getByRole("status").filter({ hasText: "asignada a" }).count()) === 1 && !(await suelta.count()),
        "se asigna desde el aviso",
      );
      const jornada = p.locator('[data-tour="jornadas"] > li').first();
      const nombre = await jornada.getAttribute("aria-label");
      const pendientes = await jornada.innerText().then((t) => t.match(/(\d+) visitas? por hacer/)[1]);
      await jornada.getByRole("button", { name: "Cambiar" }).click();
      const ayudante = p.ventana.getByRole("combobox", { name: "Ayudante", exact: true });
      const persona = await ayudante.count();
      // La plantilla Profesional usa conductor y ayudante o personas sueltas: se cambia lo que haya.
      ok(persona || (await p.ventana.getByRole("checkbox").count()) > 0, "se puede cambiar a las personas");
      if (await p.ventana.getByLabel(/^Solo /).count()) {
        const una = p.ventana.getByLabel("Qué trabajo se pasa");
        ok((await una.locator('option:not([value="varias"])').count()) === Number(pendientes) + 1, "se puede pasar una sola operación");
        ok((await una.locator('option[value="varias"]').count()) === (Number(pendientes) > 2 ? 1 : 0), "se pueden elegir varias");
      }
      await p.ventana.getByLabel("Qué trabajo se pasa").selectOption({ index: 1 });
      await p.ventana.getByRole("button", { name: "Pasar trabajo" }).click();
      ok((await jornada.innerText()).includes(`${Number(pendientes) - 1} visita`), `${nombre}: solo se mueve una`);
      await p.getByLabel("Nombre de la asignación habitual").fill("Sábados");
      await p.btn("Guardar", true).click();
      await p.btn("Usar Sábados").click();
      ok((await p.getByRole("status").filter({ hasText: "Aplicada: Sábados" }).count()) === 1, "asignación habitual reutilizada");
      ok(JSON.stringify((await p.guardado()).config) === config, "las asignaciones diarias no cambian la configuración");

      // Un trabajador registra una entrega y su historial sobrevive a todo lo demás.
      await p.tab("Trabajador");
      const movil = p.locator('[data-device="a"]');
      await movil.locator('[data-tour="visita-pendiente"]').first().click();
      await movil.locator('[data-tour="volver-movil"]').first().click();
      const quien = await p.getByLabel("¿De quién es el móvil?").inputValue();
      const visitas = () => movil.locator('[data-tour="visita-pendiente"], ol li').count();
      const n = await visitas();
      ok(n > 0, "el trabajador recibe su trabajo");

      const aplicar = async (id, marcar, apartado) => {
        await p.tab("Configuración");
        await p.getByRole("navigation", { name: "Apartados de la configuración" }).getByRole("button", { name: apartado }).click();
        await p.opcion(id).locator("input").setChecked(marcar);
        ok((await p.guardado()).config.values[id] !== marcar, "el borrador no se aplica solo");
        await p.btn("Revisar cambios").click();
        const t = await p.ventana.innerText();
        for (const x of ["Para tus trabajadores", "Lo que está en marcha", "A partir de ahora", "Lo que no cambia"])
          ok(t.includes(x), `${id}: explica «${x}»`);
        await p.ventana.getByRole("button", { name: /^Aplicar/ }).click();
        await p
          .getByRole("status")
          .filter({ hasText: /aplicados?\./ })
          .waitFor();
        ok(
          await p
            .getByRole("status")
            .filter({ hasText: /aplicados?\./ })
            .evaluate((e) => {
              const r = e.getBoundingClientRect();
              return r.top >= 0 && r.bottom <= innerHeight;
            }),
          `${id}: la confirmación se ve`,
        );
      };
      const teniaVehiculo = JSON.parse(config).values["asignacion.vehiculo"];
      await aplicar("asignacion.vehiculo", !teniaVehiculo, "Organización y asignación");
      await p.tab("Trabajador");
      ok((await p.getByLabel("¿De quién es el móvil?").inputValue()) === quien, "sigue siendo el móvil de la misma persona");
      ok((await visitas()) === n, `cambiar los vehículos no quita trabajo: ${n} → ${await visitas()}`);

      await aplicar("funcion.recogidas", false, "Funcionalidades");
      await p.tab("Panel");
      const apartados = p.getByRole("group", { name: "Apartado del panel" });
      ok((await apartados.getByRole("button", { name: "Recogidas (desactivada)" }).count()) === 1, "lo desactivado sigue a la vista");
      await p.sec("Recogidas (desactivada)");
      ok((await p.getByText("Recogidas está desactivada.").count()) === 1, "y dice qué significa");
      ok((await p.btn(/Nueva orden|Importar/).count()) === 0, "sin crear trabajo nuevo");
      ok((await p.locator('[data-tour="lista-ordenes"]').count()) > 0, "se consultan sus órdenes");
      await p.tab("Trabajador");
      ok((await visitas()) === n, `desactivar no quita trabajo del móvil: ${n} → ${await visitas()}`);
      await p.tab("Configuración");
      await p.btn(/^Plantillas y guardadas/).click();
      ok((await p.btn("Usar Configuración anterior").count()) === 1, "la anterior se guarda sola");
      await p.getByLabel("Nombre de la configuración").fill("Navidad");
      await p.btn("Guardar", true).click();
      await p.btn("Usar Configuración anterior").click();
      await p.btn("Revisar cambios").click();
      await p.ventana.getByRole("button", { name: /^Aplicar/ }).click();
      ok(
        (await p.guardado()).config.values["funcion.recogidas"] && (await p.guardado()).saved.some((s) => s.name === "Navidad"),
        "se vuelve atrás sin rehacer nada",
      );
      // El borrador no se pierde al mirar otra pantalla, y se puede descartar.
      await p.btn("Apartados", true).click();
      await p.getByRole("navigation", { name: "Apartados de la configuración" }).getByRole("button", { name: "Funcionalidades" }).click();
      await p.opcion("funcion.recogidas").locator("input").uncheck();
      await p.tab("Panel");
      await p.tab("Configuración");
      ok((await p.getByText("1 cambio sin aplicar").count()) === 1, "el borrador sigue ahí");
      await p.btn("Descartar").click();
      ok((await p.getByText(/cambios? sin aplicar/).count()) === 0, "descartar lo quita");
      // Buscador.
      await p.getByLabel("Buscar una opción").fill("ubicacion");
      const hallada = p.getByRole("list", { name: "Opciones encontradas" }).getByRole("button", { name: /Ubicación autorizada/ });
      await hallada.first().click();
      ok((await p.opcion("prueba.ubicacion").count()) === 1, "el buscador lleva a la opción");
      await p.getByLabel("Buscar una opción").fill("zzzz");
      ok((await p.getByText("Ninguna opción contiene «zzzz».").count()) === 1, "y reconoce que no hay nada");
      await p.getByLabel("Buscar una opción").fill("");
      // Repasar las preguntas crea un borrador: ni cambia nada ni pierde las operaciones.
      const previa = JSON.stringify((await p.guardado()).config);
      await p.btn("No sé qué elegir").click();
      await saltar(p);
      await p.getByRole("heading", { name: "Tu empresa trabaja con:" }).waitFor();
      ok(JSON.stringify((await p.guardado()).config) === previa, "repasar las preguntas no aplica nada");
      await p.tab("Trabajador");
      ok((await visitas()) === n, "ni toca las operaciones");
      limpio(p, "panel");
    }

    if (parte === 2) {
      /* ---------- Tutorial y chat durante la configuración ---------- */
      const p = await abrir();
      await p.btn("Entrar por primera vez").click();
      await p.btn("Empezar con guía").click();
      const guia = p.locator('[data-help="recorrido"]');
      await guia.waitFor();
      // La guía acompaña: si la persona avanza por su cuenta, la explicación la sigue.
      await p.btn("Empezar", true).first().click();
      await p.getByText("Cuéntanos cómo trabajas").waitFor();
      ok(true, "el tutorial sigue a la persona");
      for (const t of ["Tu propuesta", "Tres plantillas", "Qué quieres gestionar", "Cómo organizas el trabajo", "El resumen"]) {
        await guia.getByRole("button", { name: "Siguiente" }).click();
        await guia.getByText(t, { exact: true }).waitFor();
        await p.waitForTimeout(500);
        ok(!(await guia.innerText()).includes("no está en pantalla"), `tutorial «${t}»: enseña su elemento`);
      }
      await guia.getByRole("button", { name: "Finalizar" }).click();
      await p.btn("Entrar en mi panel").click();
      await p.btn("Empezar", true).click();
      for (const t of [
        "Tu empresa, hoy",
        "Necesita tu decisión",
        "Tus entregas",
        "Tus recogidas",
        "Preparar el día",
        "Asignaciones de cada día",
        "El resumen del día",
        "El móvil de tu equipo",
        "Configuración permanente",
      ]) {
        await guia.getByText(t, { exact: true }).waitFor();
        await p.waitForTimeout(700);
        ok(!(await guia.innerText()).includes("no está en pantalla"), `panel «${t}»: enseña su elemento`);
        await guia.getByRole("button", { name: /Siguiente|Finalizar/ }).click();
      }
      const ayuda = async () => {
        if (!(await p.getByLabel("Escribe tu pregunta").count())) await p.locator('[data-help="boton"] button').click();
      };
      const pregunta = async (q) => {
        await ayuda();
        const caja = p.ventana.getByRole("textbox");
        await caja.fill(q);
        await caja.press("Enter");
        await p.waitForTimeout(250);
        return p.ventana.innerText();
      };
      await p.tab("Configuración");
      await p
        .getByRole("navigation", { name: "Apartados de la configuración" })
        .getByRole("button", { name: "Comprobación de la mercancía" })
        .click();
      ok(
        (await pregunta("¿Qué diferencia hay entre estas opciones?")).includes("¿Qué confirma el trabajador?"),
        "«estas opciones» son las de la pantalla",
      );
      ok(/elecci[oó]n|elegir|combinar|una/.test(await pregunta("¿Puedo elegir varias?")), "varias");
      ok(
        (await pregunta("¿Para qué sirve el control por cantidades?")).includes("En tu configuración ahora: «Control por cantidades»"),
        "dice cómo está ahora",
      );
      ok((await pregunta("Tengo dos trabajadores por camión.")).includes("Activa «Conductores», «Ayudantes» y «Vehículos»"), "situación");
      await p.ventana
        .getByRole("button", { name: /Llévame allí/ })
        .last()
        .click();
      await p.getByRole("heading", { name: "Organización y asignación" }).filter({ visible: true }).first().waitFor();
      ok(new URL(p.url()).pathname === "/primer-acceso", "«Llévame allí» no saca del panel");
      ok((await pregunta("¿Cómo creo una entrega?")).includes("Nueva entrega"), "también responde sobre Entregas");
      await p.ventana
        .getByRole("button", { name: /Llévame allí/ })
        .last()
        .click();
      await p.locator('[data-tour="alta"]').filter({ visible: true }).waitFor();
      ok(new URL(p.url()).pathname === "/primer-acceso", "la ayuda de Entregas se queda en el panel");
      ok((await pregunta("receta de paella")).includes("No tengo una respuesta preparada"), "no inventa");
      limpio(p, "ayuda");
    }
    if (parte === 3) {
      /* ---------- La aplicación del trabajador refleja lo configurado ---------- */
      for (const plantilla of ["Esencial", "Profesional", "Personalizada"]) {
        const p = await abrir();
        await alPanel(p, plantilla);
        const { config } = await p.guardado();
        ok(config.template === plantilla.toLowerCase(), `${plantilla}: se guarda la elegida`);
        await p.sec("Entregas");
        const hay = await p.btn("Nueva entrega").count();
        ok(Boolean(hay) === config.values["entrada.manual"], `${plantilla}: alta manual según la configuración`);
        await p.tab("Trabajador");
        const movil = p.locator('[data-device="a"]');
        await movil.locator('[data-tour="visita-pendiente"]').first().click();
        ok(
          (await movil.locator('[data-tour="solicitar"]').count()) > 0 === !config.values["imprevistas.prohibido"],
          `${plantilla}: recogida imprevista según la configuración`,
        );
        await p.tab("Almacén");
        ok((await p.getByRole("heading", { level: 1, name: "Almacén" }).filter({ visible: true }).count()) === 1, `${plantilla}: almacén`);
        limpio(p, plantilla);
        await p.context().close();
      }
      // Combinación completa: la oficina asigna y el ayudante lo ve en su móvil.
      const p = await abrir();
      await alPanel(p, "Profesional");
      await p.tab("Configuración");
      const cat = (n) => p.getByRole("navigation", { name: "Apartados de la configuración" }).getByRole("button", { name: n }).click();
      await cat("Organización y asignación");
      for (const id of ["ruta", "conductor", "ayudante", "vehiculo", "turno"]) await p.opcion(`asignacion.${id}`).locator("input").check();
      await p.btn("Revisar cambios").click();
      await p.ventana.getByRole("button", { name: /^Aplicar/ }).click();
      await p.tab("Panel");
      await p.sec(/^Asignaciones/);
      const li = p.locator('[data-tour="jornadas"] > li').first();
      await li.getByRole("button", { name: "Cambiar" }).click();
      for (const c of ["Conductor", "Ayudante", "Vehículo", "Turno"])
        ok((await p.ventana.getByRole("combobox", { name: c, exact: true }).count()) === 1, `campo ${c} a la vez que los demás`);
      const conductor = await p.ventana
        .getByRole("combobox", { name: "Conductor", exact: true })
        .evaluate((s) => s.selectedOptions[0].text);
      const segundo = await p.ventana.getByRole("combobox", { name: "Ayudante", exact: true }).evaluate((s) => s.selectedOptions[0].text);
      await p.keyboard.press("Escape");
      const trabajo = {};
      await p.tab("Trabajador");
      for (const quien of [conductor, segundo]) {
        const sel = p.getByLabel("¿De quién es el móvil?");
        await sel.selectOption(await sel.locator("option").evaluateAll((l, q) => l.find((o) => o.text.startsWith(q)).value, quien));
        await p.waitForTimeout(150);
        trabajo[quien] = await p.locator('[data-device="a"] [data-tour="visita-pendiente"], [data-device="a"] ol li').allInnerTexts();
        // Cada uno conserva además lo que registró antes de cambiar la organización: se compara lo pendiente.
        trabajo[quien] = trabajo[quien].filter((t) => !t.includes("Hecha"));
      }
      ok(
        trabajo[conductor].length > 0 && JSON.stringify(trabajo[conductor]) === JSON.stringify(trabajo[segundo]),
        "conductor y ayudante ven la misma jornada: " + JSON.stringify(trabajo).slice(0, 600),
      );
      limpio(p, "combinación");
    }
    if (parte === 4) {
      /* ---------- Cambiar la configuración no reasigna: reorganizar es una acción aparte ---------- */
      const p = await abrir();
      await alPanel(p);
      /** Trabajo pendiente que ve cada persona en su móvil. */
      const moviles = async () => {
        await p.tab("Trabajador");
        const sel = p.getByLabel("¿De quién es el móvil?");
        const lista = {};
        for (const id of await sel.locator("option").evaluateAll((l) => l.map((o) => o.value))) {
          await sel.selectOption(id);
          await p.waitForTimeout(60);
          lista[id] = (await p.locator('[data-device="a"] ol li').allInnerTexts()).map((t) => t.replace(/\s+/g, " "));
        }
        return lista;
      };
      const igual = (a, c) => JSON.stringify(a) === JSON.stringify(c);
      const antes = await moviles();
      ok(Object.values(antes).flat().length > 5, "hay trabajo repartido");
      await p.tab("Configuración");
      const cat = (n) => p.getByRole("navigation", { name: "Apartados de la configuración" }).getByRole("button", { name: n }).click();
      await cat("Organización y asignación");
      const zona = p.opcion("asignacion.zona"),
        auto = p.opcion("asignacion.automatica");
      ok(
        (await zona.innerText()) !== (await auto.innerText()) && (await auto.count()) === 1,
        "zonas y asignación automática son dos opciones",
      );
      await zona.locator("input").check();
      ok(!(await auto.locator("input").isChecked()), "activar zonas no activa la asignación automática");
      await auto.locator("input").check();
      await p.btn("Revisar cambios").click();
      ok((await p.ventana.innerText()).includes("Nada cambia de manos."), "se avisa antes de aplicar");
      await p.ventana.getByRole("button", { name: /^Aplicar/ }).click();
      ok(igual(antes, await moviles()), "activar zonas y su asignación automática no mueve nada");
      // Un cambio mayor: se deja de trabajar por rutas.
      await p.tab("Configuración");
      await cat("Organización y asignación");
      await p.opcion("asignacion.ruta").locator("input").uncheck();
      await p.btn("Revisar cambios").click();
      ok(/\d+ visitas? ya asignadas? siguen? con las mismas/.test(await p.ventana.innerText()), "dice cuántas seguirán igual");
      await p.ventana.getByRole("button", { name: /^Aplicar/ }).click();
      const siguen = p.locator("[data-siguen]").filter({ visible: true });
      ok((await siguen.count()) === 1, "dice cuántas siguen como estaban");
      const despues = await moviles();
      ok(igual(antes, despues), "cada persona conserva exactamente su trabajo " + JSON.stringify([antes, despues]).slice(0, 700));

      await p.tab("Configuración");
      await p.btn("Verlas en Asignaciones").click();
      const abrirVista = () => p.btn("Reorganizar lo ya asignado").click();
      await abrirVista();
      const filas = p.ventana.getByRole("list", { name: "Vista previa de los cambios" }).locator("> li");
      const total = await filas.count();
      ok(total > 1, "vista previa de cada operación");
      ok(/Ahora:[\s\S]*Después:/.test(await filas.first().innerText()), "con el antes y el después");
      await p.ventana.getByRole("button", { name: "Dejarlo todo como está" }).click();
      ok(igual(antes, await moviles()), "cerrar la vista previa no cambia nada");
      // Solo cambia lo que se confirma.
      await p.tab("Panel");
      await p.sec(/^Asignaciones/);
      await abrirVista();
      for (let i = 0; i < total; i++) await filas.nth(i).locator("select").selectOption("");
      ok(await p.ventana.getByRole("button", { name: "Nada que reorganizar" }).isDisabled(), "sin elegir nada no se puede confirmar");
      await filas.first().locator("select").selectOption({ index: 2 });
      await p.ventana.getByRole("button", { name: "Confirmar: reorganizar 1 visita" }).click();
      ok((await p.getByRole("status").filter({ hasText: "1 visita reorganizada." }).count()) === 1, "confirma lo hecho");
      await abrirVista();
      ok((await filas.count()) >= total - 1, "el resto sigue pendiente de decidir");
      await p.keyboard.press("Escape");

      /* ---------- Las habituales sobreviven a la recarga y se pueden eliminar ---------- */
      for (const n of ["Sábados", "Verano"]) {
        await p.getByLabel("Nombre de la asignación habitual").fill(n);
        await p.btn("Guardar", true).click();
      }
      const aAsignaciones = async () => {
        await p.reload();
        await p.btn("Entrar en mi panel").click();
        await p.sec(/^Asignaciones/);
      };
      await aAsignaciones();
      ok((await p.btn("Usar Sábados").count()) === 1 && (await p.btn("Usar Verano").count()) === 1, "siguen tras recargar");
      await p.btn("Usar Sábados").click();
      ok((await p.getByRole("status").filter({ hasText: "Sábados" }).count()) === 1, "y se pueden usar");
      await p.btn("Eliminar Sábados").click();
      await aAsignaciones();
      ok((await p.btn("Usar Sábados").count()) === 0 && (await p.btn("Usar Verano").count()) === 1, "la eliminada no vuelve");
      const clave = () => p.evaluate(() => localStorage.getItem("gestio-asignaciones"));
      ok(Boolean(await clave()), "se guardan en su propia clave");
      await p.btn("Reiniciar").click();
      await p.ventana.getByRole("button", { name: "Los datos de ejemplo" }).click();
      ok(Boolean(await clave()), "reiniciar los ejemplos las conserva");
      await p.btn("Reiniciar").click();
      await p.ventana.getByRole("button", { name: /^Todo/ }).click();
      ok((await clave()) === null, "borrarlo todo las elimina");

      /* ---------- Electrodomésticos y preguntas sin contestar ---------- */
      await p.btn("Entrar por primera vez").click();
      await p.btn("Empezar", true).click();
      await contestar(p, "¿Qué actividad realiza tu empresa?");
      await contestar(p, "¿Qué mercancías transportáis?", "Electrodomésticos y electrónica");
      for (const t of [
        "¿Algo de lo que lleváis necesita un trato especial?",
        "¿Cómo está organizada vuestra empresa?",
        "¿Con qué vehículos trabajáis?",
        "¿Cuántas personas trabajan en la calle?",
        "¿Cuántos vehículos gestionáis?",
      ])
        await contestar(p, t);
      await contestar(p, "¿Qué necesitas gestionar?", "Entregas de mercancía", "Recogidas y devoluciones");
      await p.btn("Terminar aquí y ver la propuesta").click();
      await p.h1("Esta es la propuesta para tu empresa");
      const parte1 = (t) => p.locator("details").filter({ has: p.locator("summary", { hasText: t }) });
      const recomendado = await parte1("Recomendado para tu empresa").innerText();
      const general = await parte1("Sugerencia general").innerText();
      ok(/Comprobación visual/.test(recomendado) && /Foto de la mercancía/.test(recomendado), "electrodomésticos: a la vista y con foto");
      ok(!/Número de serie|Exigir la serie/.test(recomendado + general), "sin exigir la serie");
      ok(
        /Depende de: ¿/.test(general) && !/Has dicho|Quieres|Trabajas|Tienes/.test(general),
        "lo no contestado es una sugerencia y dice de qué depende",
      );
      const faltan = Number(await p.locator("[data-falta]").getAttribute("data-falta"));
      ok(faltan > 3, "avisa de las preguntas que faltan");
      await p.btn("Contestar lo que falta").click();
      for (const t of ["¿Qué actividad realiza tu empresa?", "¿Algo de lo que lleváis necesita un trato especial?"])
        if (await p.getByRole("heading", { name: t }).count()) await contestar(p, t);
      await p.btn("Terminar aquí y ver la propuesta").click();
      ok(Number(await p.locator("[data-falta]").getAttribute("data-falta")) >= faltan - 1, "y se actualiza");
      limpio(p, "reorganizar");
    }
    if (parte === 5) {
      /* ---------- Un autónomo con una furgoneta ---------- */
      const p = await abrir();
      const empezar = async () => {
        await p.btn("Entrar por primera vez").click();
        await p.btn("Empezar", true).click();
      };
      const borrar = async () => {
        await p.goto(URL_ACCESO);
        await p.evaluate(() => localStorage.clear());
        await p.reload();
      };
      await empezar();
      await contestar(p, "¿Qué actividad realiza tu empresa?", "Transporte de mercancías para terceros");
      await contestar(p, "¿Qué mercancías transportáis?", "Mercancía general");
      await contestar(p, "¿Algo de lo que lleváis necesita un trato especial?", "Es frágil", "Nada de esto");
      await p.btn("Anterior").click();
      ok(
        !(await p.getByLabel("Es frágil").isChecked()) && (await p.getByLabel("Nada de esto").isChecked()),
        "«Nada de esto» quita lo demás",
      );
      await contestar(p, "¿Algo de lo que lleváis necesita un trato especial?");
      await contestar(p, "¿Cómo está organizada vuestra empresa?", "Autónomo que trabaja solo");
      await contestar(p, "¿Con qué vehículos trabajáis?", "Vehículos propios");
      await p.h1("¿Qué necesitas gestionar?");
      ok((await p.getByText(/fotos, firma y documentos/).count()) === 1, "se explica qué aporta Entregas");
      await p.locator('[data-tour="previstas"] summary').click();
      ok(
        (await p.locator('[data-tour="previstas"] li').count()) === 16 && !(await p.locator('[data-tour="previstas"] input').count()),
        "las 16 previstas se ven y no se pueden marcar",
      );
      await contestar(p, "¿Qué necesitas gestionar?", "Entregas de mercancía", "Recogidas y devoluciones");
      const vistas = [];
      while (await p.locator('[data-tour="pregunta"]').count()) {
        vistas.push(await p.locator("h1").filter({ visible: true }).innerText());
        await contestar(p, vistas.at(-1));
      }
      ok(
        !vistas.some((t) => /equipos|personas|delegaciones|vehículo|organizáis|trabajador|alguien/i.test(t)),
        "al autónomo no se le pregunta por otras personas: " + vistas.join(" | "),
      );
      ok(
        /Trabajo solo/.test(await p.locator("details").filter({ hasText: "Recomendado para tu empresa" }).first().innerText()),
        "propone «Trabajo solo»",
      );
      await p.btn("Revisar apartado por apartado").click();
      await p.getByLabel("Ir a otro apartado").selectOption({ label: "Organización y asignación" });
      ok(!(await p.opcion("asignacion.ayudante").count()), "los ayudantes no estorban");
      ok(
        await p
          .locator("main fieldset")
          .evaluateAll((l) => l.filter((e) => e.checkVisibility()).every((e) => e.querySelector("input, button"))),
        "ninguna pregunta se queda sin opciones",
      );
      await p.locator('[data-tour="mas-gente"] summary').click();
      ok(/Trabajo solo/.test(await p.opcion("asignacion.ayudante").innerText()), "pero están, con su motivo");
      await p.getByLabel("Ir a otro apartado").selectOption({ label: "Resumen final" });
      await p.btn("Entrar en mi panel").click();
      await p.h1("Tu empresa, hoy");
      await p.sec(/^Asignaciones/);
      ok((await p.locator('[data-tour="jornadas"] li[aria-label]').count()) === 1, "una sola jornada");
      await p.sec("Entregas");
      await p.btn("Nueva entrega").click();
      ok(!(await p.ventana.getByLabel(/Asignar a/).count()), "una entrega nueva no pregunta a quién va");
      await p.ventana.getByRole("button", { name: "Cerrar", exact: true }).click();
      await p.tab("Trabajador");
      ok(
        (await p.getByText(/Trabajas solo: todo el trabajo llega a este móvil/).count()) === 1 &&
          !(await p.getByLabel("¿De quién es el móvil?").count()),
        "un solo móvil",
      );
      const mercancia = p.locator('[data-tour="mercancia"]').filter({ visible: true }).first();
      const abrirVisita = async () => {
        await p.locator('[data-device="a"] ol li').getByRole("button", { name: /^\d+ / }).first().click();
        await mercancia.waitFor();
        for (const x of await mercancia.locator("details details summary").all()) await x.click();
      };
      await abrirVisita();
      ok(
        (await mercancia.locator("[data-block] li").count()) > 0 && (await mercancia.innerHTML()).includes("€"),
        "el autónomo ve su mercancía y sus importes",
      );

      /* ---------- Con transportistas subcontratados ---------- */
      await borrar();
      await empezar();
      await contestar(p, "¿Qué actividad realiza tu empresa?", "Distribución de mercancía propia");
      await contestar(p, "¿Qué mercancías transportáis?", "Alimentación y bebidas", "Mercancía refrigerada o congelada");
      await contestar(p, "¿Algo de lo que lleváis necesita un trato especial?");
      await contestar(p, "¿Os lleváis envases o palés vacíos?", "Envases retornables");
      await contestar(p, "¿Cómo está organizada vuestra empresa?", "Empresa con empleados");
      await contestar(p, "¿Con qué vehículos trabajáis?", "Vehículos propios", "Transportistas subcontratados");
      await contestar(p, "¿Cuándo trabajan para vosotros los transportistas externos?", "Solo algunos días");
      await contestar(p, "¿Cuántas personas trabajan en la calle?", "Más de 100");
      await contestar(p, "¿Cuántos vehículos gestionáis?", "De 21 a 100");
      await contestar(p, "¿Qué necesitas gestionar?", "Entregas de mercancía", "Recogidas y devoluciones");
      await p.btn("Terminar aquí y ver la propuesta").click();
      const huecos = await p.locator("[data-hueco]").evaluateAll((l) => l.map((e) => e.dataset.hueco));
      ok(huecos.sort().join() === "retornos,subcontratas,temperatura", "dice lo que aún no hace: " + huecos);
      await p.btn("Aceptar y ver el resumen").click();
      await p.btn("Entrar en mi panel").click();
      await p.sec(/^Asignaciones/);
      const externa = p.locator('[data-tour="jornadas"] li[aria-label]').filter({ hasText: "Transportes Demo Sur" });
      ok((await externa.count()) > 0, "una jornada la hace un transportista externo");
      // El externo ve lo que descarga, pero no lo que paga el cliente.
      const deExterno = await externa.first().getAttribute("aria-label");
      await p.tab("Trabajador");
      const movil = p.getByLabel("¿De quién es el móvil?");
      const externo = (await movil.locator("option").allInnerTexts()).find((x) => x.includes(deExterno) || /Transportes Demo/.test(x));
      ok(Boolean(externo), "el transportista externo tiene su móvil: " + deExterno);
      if (externo) await movil.selectOption({ label: externo });
      await abrirVisita();
      ok(
        (await mercancia.locator("[data-block] li").count()) > 0 && !(await p.locator('[data-device="a"]').innerHTML()).includes("€"),
        "el externo ve la mercancía sin precios",
      );
      await p.tab("Panel");
      await p.sec(/^Asignaciones/);
      const propia = p.locator('[data-tour="jornadas"] li[aria-label]').filter({ hasNotText: "Transportista" }).first();
      const nombre = await propia.getAttribute("aria-label");
      await propia
        .getByRole("button", { name: /^Cambiar/ })
        .first()
        .click();
      await p.getByLabel("Quién hace la jornada").selectOption({ label: "Autónomo de ejemplo" });
      await p.ventana.getByRole("button", { name: "Guardar cambios" }).click();
      ok(
        /Autónomo de ejemplo/.test(await p.locator(`[data-tour="jornadas"] li[aria-label="${nombre}"]`).innerText()),
        "se cambia de transportista",
      );
      await p.sec("Entregas");
      if (!(await p.getByLabel("Transportista", { exact: true }).filter({ visible: true }).count()))
        await p.locator("summary, button").filter({ hasText: /Filtr/ }).first().click();
      const filtro = p.getByLabel("Transportista", { exact: true }).filter({ visible: true });
      ok((await filtro.locator("option").allInnerTexts()).includes("Equipo propio"), "se filtra por equipo propio o externo");

      /* ---------- Ninguna funcionalidad le sirve ---------- */
      await borrar();
      await empezar();
      await contestar(p, "¿Qué actividad realiza tu empresa?", "Transporte especializado");
      while (!(await p.getByRole("heading", { name: "¿Qué necesitas gestionar?" }).count()))
        await contestar(p, await p.locator("h1").filter({ visible: true }).innerText());
      await contestar(p, "¿Qué necesitas gestionar?", "Entregas de mercancía", "Ninguna de las dos cubre lo que necesito");
      await p.h1("Gestio todavía no cubre lo que necesitas");
      ok((await p.locator('[data-hueco="ninguna"]').count()) === 1, "lo dice sin rodeos");
      await p.btn("Aceptar y ver el resumen").click();
      await p.btn("Entrar en mi panel").click();
      await p.h1("Tu empresa, hoy");
      limpio(p, "perfiles de transporte");
    }
    await b.close();
    fin();
  } catch (e) {
    fin(e);
  }
})();
