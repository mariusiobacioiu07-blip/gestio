// Piezas comunes de todas las pruebas.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const RAIZ = path.join(__dirname, "..");
const SALIDA = path.join(RAIZ, ".pruebas");
const BASE = (process.env.BASE || "http://127.0.0.1:3100").replace(/\/$/, "");
const AXE = require.resolve("axe-core/axe.min.js");

/** Abre Chromium. NAVEGADOR permite indicar otro ejecutable. */
function abrirNavegador() {
  const { chromium } = require("playwright");
  const proxy = BASE.startsWith("https") && process.env.HTTPS_PROXY;
  return chromium.launch({
    ...(process.env.NAVEGADOR && { executablePath: process.env.NAVEGADOR }),
    ...(proxy && { proxy: { server: proxy } }),
  });
}

/** Contador de comprobaciones. `fin` marca el proceso como fallido si algo no se cumple. */
function contador() {
  let correctas = 0;
  const fallos = [];
  return {
    ok(condicion, mensaje) {
      if (condicion) correctas++;
      else fallos.push(mensaje);
    },
    fin(error) {
      if (error) fallos.push("ABORTADO " + String(error.stack || error).slice(0, 900));
      if (!correctas) fallos.push("no se ha ejecutado ninguna comprobación");
      console.log(`${correctas} correctas, ${fallos.length} fallos`);
      [...new Set(fallos)].slice(0, 40).forEach((f) => console.log("  ✗ " + f));
      process.exit(fallos.length ? 1 : 0);
    },
  };
}

/** Compila la lógica de una funcionalidad y lo que use de otras; devuelve cómo importar sus módulos («seed», «deliveries/logic», «content/help/es/index»). */
function cargarLogica(funcionalidad, contenidos = []) {
  const origen = path.join(RAIZ, "src/features", funcionalidad);
  const destino = path.join(SALIDA, `${funcionalidad}-${process.pid}`);
  process.on("exit", () => fs.rmSync(destino, { recursive: true, force: true }));
  const archivos = fs
    .readdirSync(origen)
    .filter((f) => f.endsWith(".ts"))
    .map((f) => path.join(origen, f))
    .concat(contenidos.map((f) => path.join(RAIZ, "src", f)));
  execFileSync(
    process.execPath,
    [
      require.resolve("typescript/bin/tsc"),
      ...archivos,
      "--outDir",
      destino,
      "--rootDir",
      path.join(RAIZ, "src"),
      "--module",
      "commonjs",
      "--moduleResolution",
      "node10",
      "--target",
      "es2022",
      "--strict",
      "--skipLibCheck",
    ],
    { cwd: RAIZ, stdio: "inherit" },
  );
  return (modulo) =>
    modulo.startsWith("content/")
      ? require(path.join(destino, modulo))
      : require(path.join(destino, "features", modulo.includes("/") ? modulo : `${funcionalidad}/${modulo}`));
}

/** Parte que corresponde a este proceso cuando una prueba se reparte (PARTE=0/2, 1/2…). */
const [parte, partes] = (process.env.PARTE || "0/1").split("/").map(Number);
const repartir = (lista) => lista.filter((_, i) => i % partes === parte);

/** Ruta de una captura si se han pedido con CAPTURAS=1. */
function rutaCaptura(nombre) {
  if (!process.env.CAPTURAS) return undefined;
  fs.mkdirSync(path.join(SALIDA, "capturas"), { recursive: true });
  return path.join(SALIDA, "capturas", nombre + ".png");
}

/** Desbordes y textos cortados de la pantalla actual, o de la ventana abierta. */
const medirPantalla = (p) =>
  p.evaluate(() => {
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
        (e) => e.offsetParent && !e.closest(".sr-only") && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== "inline",
      )
      .map((e) => e.tagName + ":" + e.innerText.slice(0, 25));
    // Cantidades mal escritas: «1 cambio(s)», «1 entregas», «2 visita».
    const visibles = root.innerText;
    const textos = [
      ...visibles.matchAll(/[a-záéíóúñ]\((?:s|es|n|as|os)\)/g),
      ...visibles.matchAll(/(?<![\d.,/:-])\b1 (?!mes\b|más\b|menos\b)[a-záéíóúñ]+s\b/g),
      ...visibles.matchAll(
        /\b(?:0|[2-9]|\d{2,}) (?:entrega|visita|recogida|orden|unidad|factura|documento|envío|cambio|operación|intento|archivo|foto|día|pregunta|opción|resultado|paso|pendiente)\b/g,
      ),
    ].map((m) => visibles.slice(Math.max(0, m.index - 15), m.index + 25).replace(/\s+/g, " "));
    const d = document.querySelector("dialog[open]");
    return {
      textos: textos.slice(0, 3),
      sw: document.documentElement.scrollWidth - W,
      dsw: d ? d.scrollWidth - d.clientWidth : 0,
      out: out.slice(0, 3),
      clipped: clipped.slice(0, 3),
    };
  });

module.exports = { medirPantalla, RAIZ, BASE, AXE, abrirNavegador, contador, cargarLogica, repartir, parte, rutaCaptura };
