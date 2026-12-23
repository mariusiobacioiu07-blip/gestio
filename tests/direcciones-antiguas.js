// Las direcciones de la web anterior no deben volver a existir.
const { BASE, contador } = require("./apoyo");
const { ok, fin } = contador();
const PAGINAS = [
  "albaranes",
  "contratos",
  "excel-facturacion",
  "facturas",
  "flota",
  "gastos",
  "herramientas",
  "nominas",
  "presupuestos",
  "pro",
];
const RUTAS = [
  ...PAGINAS.flatMap((p) => [`/${p}`, `/${p}.html`]),
  "/ads.txt",
  "/aviso-legal.html",
  "/contacto.html",
  "/privacidad.html",
  "/productos/control-facturacion",
  "/api/producto",
  "/api/verificar-pago",
  "/api/verificar-pago?session_id=x",
];
(async () => {
  for (const ruta of RUTAS) {
    const r = await fetch(BASE + ruta, { redirect: "manual" });
    ok(r.status === 404, `${ruta} responde ${r.status} en lugar de 404`);
  }
  const r = await fetch(BASE + "/index.html", { redirect: "manual" });
  ok(r.status === 308 && new URL(r.headers.get("location"), BASE).pathname === "/", `/index.html responde ${r.status}`);
})().then(() => fin(), fin);
