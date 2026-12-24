// Recogidas: escenarios A a F en el navegador, con dos móviles, oficina y almacén.
const { BASE, abrirNavegador, contador, repartir } = require("./apoyo");
const DEMO = BASE + "/funcionalidades/recogidas/demo";
const { ok, fin } = contador();

(async () => {
  const b = await abrirNavegador();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 950 }, reducedMotion: "reduce" });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  const ext = [];
  const errs = [];
  p.on("request", (r) => !r.url().startsWith(BASE) && !r.url().startsWith("data:") && ext.push(r.url()));
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => m.type() === "error" && errs.push(m.text()));

  const btn = (name, raiz = p) => raiz.getByRole("button", { name }).filter({ visible: true });
  const tab = (n) => p.getByRole("navigation", { name: "Perspectivas de la demostración" }).getByRole("button", { name: n }).click();
  const seccion = (n) => p.getByRole("group", { name: "Sección de recogidas" }).getByRole("button", { name: n }).click();
  const A = p.locator('[data-device="a"]');
  const B = p.locator('[data-device="b"]');
  const ventana = p.locator("dialog[open]");
  const cerrar = () => ventana.getByRole("button", { name: "Cerrar", exact: true }).click();
  const orden = (f, codigo) => f.getByRole("region", { name: "Orden " + codigo });
  const empezar = async () => {
    await p.goto(DEMO);
    await btn("Empezar la demostración").click();
    await A.getByRole("heading", { name: "Mi jornada" }).waitFor();
  };
  const inicio = async (f) => {
    const volver = f.getByRole("button", { name: /^(Mi jornada|Volver a la visita|Volver sin guardar)$/ });
    for (let i = 0; i < 4 && (await volver.count()); i++) await volver.first().click();
  };
  const visita = async (f, tienda) => {
    await inicio(f);
    await f
      .locator("ol li")
      .getByRole("button", { name: new RegExp("^\\d+ " + tienda) })
      .click();
  };
  // Rellena las pruebas que se piden; las que no se tienen se dejan para una excepción.
  const pruebas = async (f, { foto, sin = [], receptor = "Persona de prueba" } = {}) => {
    if (foto) await btn(foto, f).first().click();
    for (const quien of ["repartidor", "comercio"]) {
      const g = f.getByRole("group", { name: "Firma del " + quien });
      if (!sin.includes(quien) && (await g.count())) await g.getByRole("button", { name: "Usar firma de ejemplo" }).click();
    }
    const r = f.getByLabel(/Nombre de quien firma/);
    if (!sin.includes("receptor") && (await r.count())) await r.fill(receptor);
  };
  const excepcion = async (f, motivo) => {
    const caja = f.getByLabel("No se puede obtener");
    if (!(await caja.count())) return;
    await caja.check();
    await f.getByLabel("Por qué falta").fill(motivo);
  };
  const cumple = async (f) => {
    for (const s of await f.getByRole("button", { name: "Sí, cumple" }).all()) await s.click();
    const serie = f.getByRole("button", { name: "Escanear serie (simulado)" });
    for (let i = 0; i < 5 && (await serie.count()) && (await serie.first().isEnabled()); i++) await serie.first().click();
  };
  const guardar = (f) => f.getByRole("button", { name: /^Guardar (recogida|visita)$/ }).click();
  const recoger = async (f, tienda, codigo, extra = {}) => {
    await visita(f, tienda);
    await orden(f, codigo)
      .getByRole("button", { name: "Recoger " + codigo, exact: true })
      .click();
    await cumple(f);
    await pruebas(f, extra);
    if (extra.motivo) await excepcion(f, extra.motivo);
    await guardar(f);
    await f.getByRole("article").waitFor();
  };
  // Un aviso puede sustituir al texto de «Sincronizado»: lo que cuenta es que no quede nada en cola.
  const sincronizado = (f) => f.getByRole("list", { name: "Operaciones sin sincronizar" }).waitFor({ state: "detached" });
  const alDia = async (f) => {
    await inicio(f);
    await sincronizado(f);
  };
  const ficha = async (codigo) => {
    await tab("Empresa");
    await seccion("Órdenes");
    await p.getByRole("searchbox", { name: "Buscar orden" }).fill(codigo);
    ok((await p.locator('[data-tour="lista-ordenes"] > li').count()) === 1, codigo + ": una sola orden en la lista");
    await p.locator('[data-tour="lista-ordenes"] button').first().click();
    await ventana.waitFor();
    return (await ventana.innerText()).replace(/\s+/g, " ");
  };
  const pasarAlDia = async (tienda, quien) => {
    await btn("Simular próxima visita").click();
    await ventana.getByLabel("Tienda").selectOption({ label: tienda });
    if (quien) await ventana.getByLabel("Quién va esta vez").selectOption({ label: quien });
    await ventana.getByRole("button", { name: "Ir a esa visita" }).click();
  };

  const casos = {
    async "A una sucursal, una entrega y tres órdenes"() {
      await empezar();
      await visita(A, "Electro Nova");
      ok((await A.getByRole("region", { name: /^Orden R/ }).count()) === 3, "A tres órdenes en una visita");
      ok((await A.getByRole("button", { name: "Confirmar entrega" }).count()) === 1, "A la entrega es independiente");
      await recoger(A, "Electro Nova", "R-2001", { foto: /mercancía/i });
      const j = await A.getByRole("article").innerText();
      ok(/Mercancía retirada/.test(j) && /R-2001/.test(j) && !/R-2002/.test(j), "A justificante de la lavadora");
      ok(!/interna/i.test(j), "A la copia no menciona notas internas");
      // Canales simulados, etiquetados.
      await btn("Imprimir", A).click();
      ok((await A.getByText(/Impresión simulada/).count()) === 1, "A impresión simulada");
      // Frigorífico sin el embalaje obligatorio.
      await visita(A, "Electro Nova");
      await orden(A, "R-2002").getByRole("button", { name: "Recoger R-2002", exact: true }).click();
      await A.getByRole("group", { name: /Embalaje original/ })
        .getByRole("button", { name: "No cumple" })
        .click();
      ok((await A.getByRole("alert").innerText()).includes("No se puede recoger"), "A bloquea sin embalaje");
      ok((await A.getByRole("button", { name: "Guardar recogida" }).count()) === 0, "A no ofrece guardar la recogida");
      await A.getByRole("alert").getByRole("button", { name: "No se ha podido recoger" }).click();
      ok(await A.getByRole("button", { name: "Guardar visita" }).isDisabled(), "A pide motivo y pruebas");
      await A.getByRole("radio", { name: "Falta el embalaje exigido" }).check();
      await pruebas(A, { foto: /sellado/i });
      await excepcion(A, "No tienen sello");
      await guardar(A);
      const c = await A.getByRole("article").innerText();
      ok(/No se ha retirado ninguna mercancía/.test(c) && !/Mercancía retirada/.test(c), "A constancia de visita sin mercancía");
      // Televisor dañado sin condiciones.
      await visita(A, "Electro Nova");
      await orden(A, "R-2003").getByRole("button", { name: "Recoger R-2003", exact: true }).click();
      await cumple(A);
      await A.getByLabel("Tiene daños visibles").check();
      await pruebas(A, { foto: /daño|mercancía/i });
      await guardar(A);
      ok(/dañ/i.test(await A.getByRole("article").innerText()), "A el justificante refleja el daño");
      await alDia(A);
      ok(/En tránsito/.test(await ficha("R-2001")), "A lavadora en tránsito");
      await cerrar();
      const frigo = await ficha("R-2002");
      ok(/La oficina debe elegir/.test(frigo) && /Intentos \(1\)/.test(frigo), "A frigorífico abierto con un intento");
      await cerrar();
      ok(/En tránsito/.test(await ficha("R-2003")), "A televisor en tránsito");
      await cerrar();
    },

    async "B producto ausente y próxima visita con otro equipo"() {
      await empezar();
      await visita(A, "Muebles Rivera");
      await orden(A, "R-2004").getByRole("button", { name: "No se ha podido recoger R-2004" }).click();
      await A.getByRole("radio").first().check();
      await pruebas(A, { foto: /sellado/i, receptor: "Encargada de tienda" });
      const detalle = A.getByLabel(/^Detalle/);
      await detalle.fill("No aparece en el almacén");
      // El detalle sale en la constancia y ya estaba firmada: avisa y se firma otra vez (norma de firmas).
      await p.getByRole("dialog", { name: "Este cambio anula la firma" }).getByRole("button", { name: "Cambiar y firmar otra vez" }).click();
      ok((await detalle.inputValue()) === "No aparece en el almacén" && (await A.getByText("Hay que firmar otra vez").count()) > 0, "B cambiar lo firmado pide otra firma");
      await pruebas(A, { sin: ["receptor"] });
      await guardar(A);
      const papel = await A.getByRole("article").innerText();
      ok(/Encargada de tienda/.test(papel) && /No se ha retirado/.test(papel), "B constancia firmada");
      ok(
        (await A.getByRole("article").getByText("Papel sellado").count()) > 0 || /sellado/i.test(await A.getByRole("article").innerHTML()),
        "B papel sellado",
      );
      await alDia(A);
      await tab("Empresa");
      await seccion("Pendientes");
      const tarjeta = p.getByRole("listitem", { name: "Pendiente R-2004" });
      const t = (await tarjeta.innerText()).replace(/\s+/g, " ");
      ok(
        /Muebles Rivera/.test(t) && /Mesa de comedor/.test(t) && /Próxima acción: La oficina debe elegir/.test(t),
        "B bandeja con tienda, producto y próxima acción",
      );
      await tarjeta.getByRole("button", { name: /^Guardar elección/ }).click();
      ok(/Programada para|Espera la próxima visita/.test(await tarjeta.innerText()), "B queda para la próxima visita");
      await pasarAlDia("Muebles Rivera", "Ruta Sur");
      const f = await ficha("R-2004");
      ok(/Ruta Sur/.test(f) && /Intentos \(1\)/.test(f), "B mismo número, otro equipo, historial conservado");
      await cerrar();
      await tab("Trabajador");
      await p.getByLabel("¿De quién es el móvil?").selectOption({
        label: await p.getByLabel("¿De quién es el móvil?").locator("option", { hasText: "Ruta Sur" }).first().innerText(),
      });
      await visita(A, "Muebles Rivera");
      ok((await orden(A, "R-2004").count()) === 1, "B reaparece una sola vez");
      ok(/Intentos anteriores: 1/.test(await orden(A, "R-2004").innerText()), "B el móvil muestra el intento anterior");
      await recoger(A, "Muebles Rivera", "R-2004", { foto: /mercancía/i });
      await alDia(A);
      await tab("Empresa");
      await seccion("Pendientes");
      ok((await p.getByRole("listitem", { name: "Pendiente R-2004" }).count()) === 0, "B sale de pendientes");
      ok(/Intentos \(2\)/.test(await ficha("R-2004")), "B dos intentos, una orden");
      await cerrar();
    },

    async "C seis meses de intentos y anulación expresa"() {
      await empezar();
      const f = await ficha("R-2006");
      ok(/Intentos \(26\)/.test(f) && /embalaje/i.test(f), "C historial completo y aviso");
      const pide = ventana.getByRole("button", { name: /anulación|anular/i }).first();
      await pide.click();
      for (const campo of await ventana.getByRole("textbox").all())
        if (await campo.isVisible()) await campo.fill("La tienda se queda el producto");
      await ventana.getByRole("button", { name: /^Registrar petición/ }).click();
      ok(/piden anularla/.test(await ventana.innerText()), "C la petición queda pendiente");
      await ventana.getByLabel("Motivo de la decisión").first().fill("Falta el justificante");
      await ventana.getByRole("button", { name: "Rechazar anulación" }).click();
      ok(
        !/piden anularla/.test(await ventana.innerText()) && !/Anulada/.test(await ventana.locator("h2").first().innerText()),
        "C rechazar devuelve la orden",
      );
      await ventana
        .getByRole("button", { name: /anulación|anular/i })
        .first()
        .click();
      for (const campo of await ventana.getByRole("textbox").all())
        if (await campo.isVisible()) await campo.fill("La tienda confirma que se lo queda");
      await ventana.getByRole("button", { name: /^Registrar petición/ }).click();
      await ventana.getByLabel("Motivo de la decisión").first().fill("Correo de la tienda");
      await ventana.getByRole("button", { name: "Validar anulación" }).click();
      ok(/Anulada/.test(await ventana.innerText()), "C anulada tras validarla");
      ok(/Intentos \(26\)/.test((await ventana.innerText()).replace(/\s+/g, " ")), "C conserva el historial");
      await cerrar();
      await seccion("Pendientes");
      ok((await p.getByRole("listitem", { name: "Pendiente R-2006" }).count()) === 0, "C sin tareas nuevas");
      await pasarAlDia("Tecno Sur");
      ok(
        !/R-2006/.test(
          await p
            .locator('[data-tour="pendientes"]')
            .innerText()
            .catch(() => ""),
        ),
        "C no reaparece otro día",
      );
    },

    async "D recogida imprevista"() {
      await empezar();
      const pedir = async (producto) => {
        await visita(A, "Electro Nova");
        await btn("Solicitar otra recogida", A).click();
        ok(await A.getByRole("button", { name: "Pedir permiso" }).isDisabled(), "D pide producto y motivo");
        await A.getByLabel("Producto", { exact: true }).fill(producto);
        await A.getByLabel("Por qué hay que recogerlo").fill("La tienda lo pide");
        await A.getByRole("button", { name: "Pedir permiso" }).click();
      };
      await pedir("Microondas");
      ok((await A.getByRole("region", { name: /^Orden R/ }).count()) === 3, "D sin respuesta no hay orden");
      await pedir("Batidora");
      await alDia(A);
      await tab("Empresa");
      await seccion("Permisos");
      const item = (n) => p.locator('[data-tour="permisos"] > li').filter({ hasText: n });
      ok(
        await item("Batidora")
          .getByRole("button", { name: /^Rechazar/ })
          .isDisabled(),
        "D rechazar exige explicarlo",
      );
      await item("Batidora")
        .getByLabel(/^Mensaje/)
        .fill("No es nuestra");
      await item("Batidora")
        .getByRole("button", { name: /^Rechazar/ })
        .click();
      await item("Microondas")
        .getByRole("button", { name: /^Aprobar/ })
        .click();
      await tab("Trabajador");
      await visita(A, "Electro Nova");
      const extra = A.getByRole("region", { name: /^Orden R/ }).filter({ hasText: "Microondas" });
      await extra.waitFor();
      ok((await extra.count()) === 1 && (await A.getByRole("region", { name: /^Orden R/ }).count()) === 4, "D una única orden nueva");
      ok(/No lo recojas/.test(await A.innerText()), "D el móvil avisa del rechazo");
      ok((await extra.getByRole("button", { name: /^Recoger/ }).count()) === 1, "D aprobar no la da por recogida");
      // Aprobada cuando ya se han ido: queda para otra visita.
      await pedir("Tostadora");
      await visita(A, "Electro Nova");
      await btn("Terminar visita", A).click();
      // Queda trabajo sin registrar: lo enseña y pregunta.
      await btn("Terminar visita de todas formas", A).click();
      await alDia(A);
      await tab("Empresa");
      await seccion("Permisos");
      await item("Tostadora")
        .getByRole("button", { name: /^Aprobar/ })
        .click();
      await seccion("Pendientes");
      const espera = p.locator('[data-tour="pendientes"] > li').filter({ hasText: "Tostadora" });
      ok((await espera.count()) === 1, "D aprobada tarde: pendiente de otra visita");
    },

    async "E dos de tres, una recibida y serie incorrecta"() {
      await empezar();
      await visita(A, "Punto Paquete Sur");
      await orden(A, "R-2005").getByRole("button", { name: "Recoger R-2005", exact: true }).click();
      await A.getByRole("button", { name: "Restar: Cantidad de Terminal de pago" }).click();
      await cumple(A);
      ok((await A.getByText(/Recogida parcial: 1/).count()) === 1, "E avisa de lo que queda");
      await pruebas(A, { foto: /mercancía/i });
      await guardar(A);
      ok(/2 unidades/.test(await A.getByRole("article").innerText()), "E certifica dos, no tres");
      await alDia(A);
      await tab("Almacén");
      await btn(/^Escanear papel de R-2005/).click();
      await btn("Escanear serie (simulado)").click();
      await btn(/^(Registrar|Confirmar) (recepción|llegada)/).click();
      let f = await ficha("R-2005");
      ok(/Intentos \(1\)/.test(f), "E un intento");
      await cerrar();
      await tab("Almacén");
      await btn(/^Escanear móvil de R-2005/).click();
      await p.getByLabel("Número de serie leído").fill("XX-0000");
      await btn(/^Añadir serie/).click();
      await btn(/^(Registrar|Confirmar) (recepción|llegada)/).click();
      ok((await p.getByText("Diferencias enviadas a la oficina").count()) === 1, "E la serie incorrecta abre una diferencia");
      await tab("Empresa");
      await seccion(/^Por revisar/);
      const dif = p.getByRole("group", { name: /Serie incorrecta en R-2005/ });
      ok(await dif.getByRole("button", { name: /^Resolver|^Guardar/ }).isDisabled(), "E exige decisión y motivo");
      await dif.getByRole("radio").first().check();
      await dif.getByLabel("Motivo de la decisión").fill("Etiqueta cambiada en la tienda");
      await dif.getByRole("button", { name: /^Resolver|^Guardar/ }).click();
      ok((await p.getByRole("group", { name: /Serie incorrecta en R-2005/ }).count()) === 0, "E resuelta");
      f = await ficha("R-2005");
      ok(!/Cerrada/.test(f), "E no se cierra: queda una en la tienda");
      await cerrar();
    },

    async "F dos móviles, sin cobertura y envíos"() {
      await empezar();
      const cobertura = async (f, si) => {
        await inicio(f);
        await f.getByRole("button", { name: si ? "Recuperar conexión" : "Simular sin cobertura" }).click();
      };
      await cobertura(A, false);
      await cobertura(B, false);
      await recoger(A, "Electro Nova", "R-2001", { foto: /mercancía/i });
      await recoger(B, "Electro Nova", "R-2001", { foto: /mercancía/i });
      await inicio(A);
      ok((await A.getByText("Pendiente de sincronización").count()) > 0, "F indica qué queda local");
      ok(/Programada/.test(await ficha("R-2001")), "F la oficina aún no lo ve");
      await cerrar();
      ok((await p.getByText(/operaci(ón|ones) sin sincronizar/).count()) === 1, "F avisa de lo que falta por llegar");
      await tab("Trabajador");
      await cobertura(A, true);
      await sincronizado(A);
      await cobertura(B, true);
      await sincronizado(B);
      const f = await ficha("R-2001");
      ok(/Intentos \(1\)/.test(f) && /En tránsito/.test(f) && !/no coinciden/.test(f), "F coinciden: cuenta una vez");
      await cerrar();
      // Discrepan: uno lo recoge y el otro no.
      await tab("Trabajador");
      await cobertura(B, false);
      await visita(B, "Muebles Rivera");
      await orden(B, "R-2004").getByRole("button", { name: "No se ha podido recoger R-2004" }).click();
      await B.getByRole("radio").first().check();
      await pruebas(B, { foto: /sellado/i });
      await guardar(B);
      await recoger(A, "Muebles Rivera", "R-2004", { foto: /mercancía/i });
      await alDia(A);
      await cobertura(B, true);
      await sincronizado(B);
      await tab("Empresa");
      await seccion(/^Por revisar/);
      const d = p.getByRole("group", { name: "Registros distintos de R-2004" });
      ok((await d.getByRole("radio").count()) === 2, "F conserva las dos versiones");
      await d.getByRole("radio").first().check();
      await d.getByLabel("Motivo de la decisión").fill("Lo confirma la tienda");
      await d.getByRole("button", { name: /^Guardar|^Dar por|^Resolver|^Elegir/ }).click();
      ok((await p.getByRole("group", { name: "Registros distintos de R-2004" }).count()) === 0, "F resuelta");
      ok(/Intentos \(1\)/.test(await ficha("R-2004")), "F sigue siendo un intento");
      await cerrar();
      // Envío que falla y se reintenta.
      await seccion("Envíos");
      await p.getByLabel("Simular que falla el próximo envío").check();
      await tab("Trabajador");
      await recoger(A, "Electro Nova", "R-2003", { foto: /mercancía/i });
      await alDia(A);
      await tab("Empresa");
      await seccion("Envíos");
      const reintentar = p.getByRole("button", { name: /^Reintentar/ });
      // El perfil Profesional revisa antes de enviar: nada sale hasta aprobarlo.
      ok((await reintentar.count()) === 0, "F no se envía nada sin revisión");
      await btn(/^Aprobar/)
        .first()
        .click();
      await reintentar.first().waitFor();
      ok((await reintentar.count()) >= 1, "F el envío queda en error");
      await reintentar.first().click();
      await reintentar.first().waitFor({ state: "detached" });
      ok(true, "F reintentado");
    },

    async "configuración: plantillas, sectores y asistente"() {
      await p.goto(DEMO);
      await btn("Configuración avanzada").click();
      const titulos = [];
      for (let i = 1; i <= 8; i++) {
        titulos.push(await p.locator("h1").filter({ visible: true }).innerText());
        if (i < 8) await btn("Siguiente").click();
      }
      ok(new Set(titulos).size === 8, "ocho pasos distintos: " + titulos);
      const ir = async (n) => {
        await tab("Configurar");
        await btn("Configuración avanzada").click();
        const titulo = () => p.locator("h1").filter({ visible: true }).innerText();
        // Con la configuración sin tocar se entra por el principio; ya modificada, por el resumen.
        const sentido = (await titulo()) === "Resumen" ? "Anterior" : "Siguiente";
        for (let i = 0; i < 10 && (await titulo()) !== n; i++) await btn(sentido).click();
      };
      // Prohibir imprevistas quita la acción del móvil.
      await tab("Empresa");
      await ir("Móvil y justificantes");
      await p
        .getByRole("radio", { name: /^Prohibidas/ })
        .first()
        .check();
      await tab("Trabajador");
      await visita(A, "Electro Nova");
      ok((await btn("Solicitar otra recogida", A).count()) === 0, "imprevistas prohibidas: no se ofrecen");
      // Un sector cambia las condiciones del móvil.
      await ir("Condiciones de recogida");
      await p.getByRole("radio", { name: /^Paquetería/ }).check();
      await tab("Trabajador");
      await visita(A, "Electro Nova");
      await orden(A, "R-2003").getByRole("button", { name: "Recoger R-2003", exact: true }).click();
      ok((await A.getByLabel(/Código de devolución/).count()) === 1, "paquetería pide el código de devolución");
      // Reprogramación automática: la oficina no tiene que elegir.
      await ir("Reprogramación y almacén");
      await p.getByRole("radio", { name: /^Próxima visita automática/ }).check();
      await tab("Trabajador");
      await visita(A, "Muebles Rivera");
      await orden(A, "R-2004").getByRole("button", { name: "No se ha podido recoger R-2004" }).click();
      await A.getByRole("radio").first().check();
      await pruebas(A, { foto: /sellado/i });
      await excepcion(A, "No tienen sello");
      await guardar(A);
      await alDia(A);
      ok(/Programada para|Espera la próxima/.test(await ficha("R-2004")), "automática: espera la próxima visita");
      await cerrar();
      // Reiniciar devuelve datos, fecha y configuración.
      const hoy = await p.getByText(/^Hoy en la demostración/).innerText();
      await pasarAlDia("Muebles Rivera");
      ok((await p.getByText(/^Hoy en la demostración/).innerText()) !== hoy, "el tiempo avanza");
      await btn(/^Reiniciar/).click();
      await ventana.getByRole("button", { name: "Sí, reiniciar" }).click();
      await tab("Empresa");
      ok((await p.getByText(/^Hoy en la demostración/).innerText()) === hoy, "reiniciar vuelve a hoy");
      ok(/Intentos \(0\)|Todavía no se ha intentado/.test(await ficha("R-2004")), "reiniciar recupera los datos");
      await cerrar();
      for (const plantilla of ["Esencial", "Personalizada", "Profesional"]) {
        await tab("Configurar");
        await btn("Elegir esta configuración " + plantilla).click();
        await inicio(A);
        ok(await A.getByRole("heading", { name: "Mi jornada" }).isVisible(), "plantilla " + plantilla);
      }
    },

    async "oficina: alta, importación y visitas"() {
      await empezar();
      await tab("Empresa");
      await btn("Nueva orden").click();
      const crear = ventana.getByRole("button", { name: "Crear", exact: true });
      ok(await crear.isDisabled(), "alta: pide lo necesario");
      await ventana.getByLabel("Producto 1: nombre").fill("Cafetera de prueba");
      await ventana.getByLabel("Por qué hay que recogerlo").fill("Avería");
      await crear.click();
      await ventana.waitFor({ state: "hidden" });
      ok(/Cafetera de prueba/.test(await ficha("Cafetera")), "alta: aparece con su número");
      await cerrar();
      await btn("Importar").click();
      ok((await ventana.innerText()).match(/simulad/i), "importación: etiquetada como simulada");
      await cerrar();
      await seccion("Visitas");
      const antes = await p.locator('[data-tour="visitas"]').innerText();
      const primera = p.locator('[data-tour="visitas"] > li').filter({ hasText: "R-2004" }).first();
      await primera.getByRole("button", { name: /^Cancelar/ }).click();
      ok(antes !== (await p.locator('[data-tour="visitas"]').innerText()), "visitas: se cancela");
      ok(!/Anulada/.test(await ficha("R-2004")), "cancelar la visita no anula la orden");
      await cerrar();
    },
  };

  for (const [nombre, caso] of repartir(Object.entries(casos))) {
    try {
      await caso();
    } catch (e) {
      if (process.env.DEPURAR) await p.screenshot({ path: process.env.DEPURAR + nombre[0] + ".png", fullPage: true });
      ok(
        false,
        `${nombre}: ${String(e.message || e)
          .split("\n")
          .slice(0, 6)
          .join(" | ")}`,
      );
    }
  }
  ok(ext.length === 0, "peticiones externas: " + ext.slice(0, 3));
  ok(errs.length === 0, "errores de consola: " + errs.slice(0, 3));
  await b.close();
  fin();
})().catch(fin);
