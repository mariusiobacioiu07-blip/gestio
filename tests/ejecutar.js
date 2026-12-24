// Ejecuta las pruebas: node tests/ejecutar.js [nombres…]. Sin nombres, todas.
const { spawn, execFileSync } = require("node:child_process");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");

const RAIZ = path.join(__dirname, "..");
// `partes`: procesos en los que se reparte una prueba larga. Añade aquí las de cada fase nueva.
const PRUEBAS = {
  "entregas-logica": { web: false },
  "entregas-discrepancias": { web: false },
  "custodia-logica": { web: false },
  "bandeja-logica": { web: false },
  "agilidad-logica": { web: false },
  "firmas-logica": { web: false },
  "bandeja-recorrido": { web: true, partes: 3 },
  "agilidad-recorrido": { web: true, partes: 4 },
  "firmas-recorrido": { web: true, partes: 3 },
  "entregas-recorrido": { web: true },
  "entregas-diseno": { web: true, partes: 2 },
  "recogidas-logica": { web: false },
  "recogidas-recorrido": { web: true, partes: 3 },
  "recogidas-diseno": { web: true, partes: 4 },
  "mercancia-logica": { web: false },
  "mercancia-recorrido": { web: true, partes: 3 },
  "ayuda-logica": { web: false },
  "catalogo-logica": { web: false },
  "asignacion-logica": { web: false },
  "ayuda-recorrido": { web: true, partes: 6 },
  "acceso-recorrido": { web: true, partes: 6 },
  "acceso-diseno": { web: true, partes: 4 },
  inicio: { web: true },
  "inicio-diseno": { web: true, partes: 2 },
  sitio: { web: true, partes: 2 },
  "direcciones-antiguas": { web: true },
};
const GRUPOS = {
  logica: Object.keys(PRUEBAS).filter((n) => !PRUEBAS[n].web),
  web: Object.keys(PRUEBAS).filter((n) => PRUEBAS[n].web),
  entregas: Object.keys(PRUEBAS).filter((n) => n.startsWith("entregas")),
  recogidas: Object.keys(PRUEBAS).filter((n) => n.startsWith("recogidas")),
  mercancia: Object.keys(PRUEBAS).filter((n) => n.startsWith("mercancia")),
  acceso: Object.keys(PRUEBAS).filter((n) => /^(acceso|catalogo|asignacion)/.test(n)),
  ayuda: Object.keys(PRUEBAS).filter((n) => n.startsWith("ayuda")),
};

let servidor;
const cerrar = () => servidor?.kill();
process.on("exit", cerrar);
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => process.exit(1));

const puertoLibre = () =>
  new Promise((listo) => {
    const s = net.createServer().listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => listo(port));
    });
  });

async function arrancar() {
  const next = require.resolve("next/dist/bin/next");
  console.log("Compilando la web…");
  execFileSync(process.execPath, [next, "build"], { cwd: RAIZ, stdio: ["ignore", "ignore", "inherit"] });
  const puerto = await puertoLibre();
  const base = `http://127.0.0.1:${puerto}`;
  servidor = spawn(process.execPath, [next, "start", "-p", String(puerto), "-H", "127.0.0.1"], {
    cwd: RAIZ,
    stdio: ["ignore", "ignore", "inherit"],
  });
  for (let i = 0; i < 100; i++) {
    if (servidor.exitCode !== null) break;
    if (
      await fetch(base).then(
        (r) => r.ok,
        () => false,
      )
    )
      return base;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("El servidor de pruebas no ha arrancado");
}

function lanzar({ nombre, parte, partes }, base) {
  return new Promise((listo) => {
    const inicio = Date.now();
    let texto = "";
    const p = spawn(process.execPath, [path.join(__dirname, nombre + ".js")], {
      cwd: RAIZ,
      env: { ...process.env, ...(base && { BASE: base }), PARTE: `${parte}/${partes}` },
    });
    const limite = setTimeout(() => {
      texto += "\n  ✗ Detenida: más de 5 minutos";
      p.kill("SIGKILL");
    }, 300000);
    p.stdout.on("data", (d) => (texto += d));
    p.stderr.on("data", (d) => (texto += d));
    p.on("close", (codigo) => {
      clearTimeout(limite);
      const titulo = nombre + (partes > 1 ? ` (${parte + 1}/${partes})` : "");
      console.log(
        `${codigo === 0 ? "✓" : "✗"} ${titulo} · ${Math.round((Date.now() - inicio) / 1000)} s · ${texto.trim() || "sin respuesta"}`,
      );
      listo(codigo === 0);
    });
  });
}

(async () => {
  const pedidas = process.argv.slice(2).flatMap((n) => GRUPOS[n] ?? [n]);
  const nombres = [...new Set(pedidas.length ? pedidas : Object.keys(PRUEBAS))];
  const desconocida = nombres.find((n) => !PRUEBAS[n]);
  if (desconocida)
    throw new Error(`No existe la prueba "${desconocida}". Disponibles: ${[...Object.keys(GRUPOS), ...Object.keys(PRUEBAS)].join(", ")}`);

  const base = process.env.BASE || (nombres.some((n) => PRUEBAS[n].web) ? await arrancar() : undefined);
  const cola = nombres.flatMap((nombre) =>
    Array.from({ length: PRUEBAS[nombre].partes ?? 1 }, (_, parte) => ({ nombre, parte, partes: PRUEBAS[nombre].partes ?? 1 })),
  );
  const total = cola.length;
  let fallidas = 0;
  const trabajar = async () => {
    while (cola.length) if (!(await lanzar(cola.shift(), base))) fallidas++;
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(4, os.availableParallelism())) }, trabajar));
  console.log(fallidas ? `\nFALLAN ${fallidas} de ${total} pruebas.` : `\nTodo correcto: ${total} de ${total}.`);
  process.exit(fallidas ? 1 : 0);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
