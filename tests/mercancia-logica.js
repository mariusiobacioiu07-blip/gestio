// Mercancía y documentos de cada visita: cantidades, vistas, documentos, permisos y PDF.
const { contador, cargarLogica } = require("./apoyo");
const cargar = cargarLogica(
  "goods",
  ["features/pickups/seed.ts", "features/pickups/service.ts", "features/catalog/catalog.ts", "features/catalog/apply.ts"].filter((f) =>
    require("node:fs").existsSync(require("node:path").join(__dirname, "../src", f)),
  ),
);
const G = cargar("goods"),
  T = cargar("documents"),
  PDF = cargar("pdf"),
  Papel = cargar("paper");
const C = cargar("deliveries/config"),
  L = cargar("deliveries/logic"),
  DS = cargar("deliveries/seed");
const PC = cargar("pickups/config"),
  PS = cargar("pickups/seed"),
  PL = cargar("pickups/logic");
const { ok, fin } = contador();
const hoy = "2027-01-15",
  clon = structuredClone,
  at = `${hoy}T10:00:00`;
const igual = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
const suma = (l, f) => l.reduce((n, x) => n + f(x), 0);
const config = (cambio = {}) => ({ ...clon(C.defaultConfig), ...cambio });
const sin = (...ids) => C.workerRights.map((r) => r.id).filter((r) => !ids.includes(r));
const texto = (doc) => doc.pages.flatMap((p) => p.marks.filter((m) => m.t === "text").map((m) => m.text)).join("\n");
const base = config(),
  datos = DS.createSeed(hoy, base);
const plaza = (d = datos) => d.stops.find((s) => s.id === "s4");
const paquete = (c = base, d = datos, quien = "trabajador", s = plaza(d)) => T.deliveryPackage(d, c, s, quien);
const todos = new Set(C.workerRights.map((r) => r.id));
const vistas = ["factura", "pedido", "albaran", "conjunta"];

/* 1. Supermercado La Plaza */
{
  const p = paquete();
  igual(
    p.goods.docs.map((d) => d.refs.factura),
    ["F-1009", "F-1010", "F-1011"],
    "facturas de La Plaza",
  );
  igual(
    ["factura", "pedido", "albaran"].map((n) => G.countRefs(p.goods, n)),
    [3, 2, 2],
    "documentos de La Plaza",
  );
  igual([p.goods.products, p.goods.amounts.total, p.goods.amounts.pending], [6, 32, 32], "productos y unidades de La Plaza");
  igual(
    G.blocks(p.goods, "factura").map((b) => b.items.map((i) => `${i.amounts.total} ${i.name}`)),
    plaza().docs.map((d) => d.lines.map((l) => `${l.qty} ${l.name}`)),
    "cada factura con sus productos",
  );
  const junto = G.blocks(p.goods, "conjunta")[0].items;
  const pasta = junto.find((i) => i.name.startsWith("Caja de pasta"));
  igual(
    [pasta.amounts.total, pasta.parts.map((x) => [p.goods.docs.find((d) => d.id === x.docId).refs.factura, x.amounts.total])],
    [
      11,
      [
        ["F-1009", 6],
        ["F-1011", 5],
      ],
    ],
    "la pasta se suma y conserva sus facturas",
  );
  ok(
    p.goods.docs.every((d) => d.instructions),
    "cada factura con sus instrucciones",
  );
  igual(
    p.documents.map((d) => d.title),
    ["Factura F-1009", "Factura F-1010", "Factura F-1011", "Pedido P-5009", "Pedido P-5011", "Albarán A-3009", "Albarán A-3010"],
    "documentos que se pueden abrir",
  );
}

/* 2. Todas las visitas: las cuatro vistas suman lo mismo y los documentos dicen lo mismo que los datos */
for (const s of datos.stops) {
  const p = paquete(base, datos, "trabajador", s),
    oficina = paquete(base, datos, "oficina", s),
    real = L.quantities(s).total;
  igual(p.goods, oficina.goods, `empresa, almacén y trabajador ven lo mismo en ${s.id}`);
  for (const v of vistas) {
    const b = G.blocks(p.goods, v);
    ok(
      suma(b, (x) => x.amounts.total) === real && suma(b, (x) => suma(x.items, (i) => i.amounts.total)) === real,
      `${s.id} ${v}: unidades duplicadas o perdidas`,
    );
    ok(
      b.every((x) =>
        x.items.every(
          (i) =>
            i.amounts.total === suma(i.parts, (y) => y.amounts.total) && new Set(i.parts.map((y) => y.name + y.ref + y.model)).size === 1,
        ),
      ),
      `${s.id} ${v}: mezcla productos`,
    );
    ok(
      b.every((x) => x.products === x.items.length),
      `${s.id} ${v}: número de productos`,
    );
  }
  for (const doc of p.documents.filter((d) => d.origin !== "gestio")) {
    const escrito = texto(doc),
      lineas = s.docs.filter((d) => doc.docIds.includes(d.id)).flatMap((d) => d.lines);
    ok(
      lineas.every((l) => escrito.includes(l.name.slice(0, 12)) && (!l.ref || escrito.includes(l.ref))),
      `${s.id} ${doc.title}: falta un producto`,
    );
    const unidades = [...escrito.matchAll(/^(\d+) unidad(?:es)?$/gm)].reduce((n, m) => n + Number(m[1]), 0);
    ok(unidades === suma(lineas, (l) => l.qty), `${s.id} ${doc.title}: ${unidades} unidades escritas`);
    ok(escrito.includes("ficticio"), `${doc.title}: sin aviso de documento ficticio`);
    ok(
      doc.pages.every((x) => x.marks.every((m) => m.y <= Papel.height && (m.t !== "text" || m.x <= Papel.width))),
      `${doc.title}: se sale del papel`,
    );
  }
  ok(new Set(p.documents.map((d) => d.id)).size === p.documents.length, `${s.id}: documentos repetidos`);
}
{
  const origenes = datos.stops.flatMap((s) => paquete(base, datos, "trabajador", s).documents.map((d) => `${d.origin}-${d.format}`));
  ok(
    ["original-pdf", "original-foto", "ficha-pdf"].every((x) => origenes.includes(x)),
    "hay originales en PDF, en foto y fichas sin original",
  );
}

/* 3. Mismo nombre, otra referencia o modelo: no se juntan. Precio distinto: se suma sin inventar un precio */
{
  const s = clon(plaza()),
    [a, b, c] = s.docs.map((d) => d.lines[0]);
  Object.assign(b, clon(a), { id: b.id, model: "OTRO" });
  Object.assign(c, clon(a), { id: c.id, price: a.price + 1 });
  const lista = G.items(G.deliveryGoods(s, todos).lines).filter((i) => i.name === a.name);
  igual(
    lista
      .map((i) => [i.model ?? "", i.parts.length])
      .slice(0, 2)
      .sort(),
    [
      ["", 3],
      ["OTRO", 1],
    ].sort(),
    "distinto modelo, distinto producto",
  );
  ok(lista.find((i) => i.parts.length === 3).price === undefined, "dos precios no se resumen en uno");
}

/* 4. Consultar no cambia nada */
{
  const antes = JSON.stringify(datos),
    c = JSON.stringify(base);
  for (const quien of ["trabajador", "oficina"])
    for (const s of datos.stops) paquete(base, datos, quien, s).documents.forEach((d) => d.format === "pdf" && PDF.pdf(d.pages, d.title));
  ok(JSON.stringify(datos) === antes && JSON.stringify(base) === c, "consultar ha modificado algo");
}

/* 5. Resultados: completa, parcial, rechazo, sin entregar y registros distintos */
const registrar = (d, indices, { outcome = "completa", rechazo = 0, by = "w1", photos = ["mercancia"], cfg = base } = {}) =>
  L.applyOperation(
    d,
    cfg,
    {
      id: L.uid("o"),
      label: "",
      status: "guardada",
      type: "resolve",
      stopId: "s4",
      resolutions: indices.map((i) => {
        const doc = plaza(d).docs[i],
          fuera = !["completa", "parcial", "rechazada"].includes(outcome);
        const lines = doc.lines.map((l, j) => {
          const r = outcome === "rechazada" ? l.qty : j === 0 ? rechazo : 0;
          return { lineId: l.id, delivered: fuera ? 0 : l.qty - r, rejected: r, reason: r ? "danado" : undefined };
        });
        return {
          docId: doc.id,
          batch: `lote-${by}-${indices.join()}`,
          outcome: L.outcomeFromLines(doc, lines, outcome),
          lines,
          by,
          at,
          evidence: { photos, scannedLines: [], serials: {}, custom: {}, signature: "demo", receiver: "Ana (ficticia)" },
        };
      }),
    },
    true,
    at,
  );
{
  let d = registrar(datos, [0], { outcome: "parcial", rechazo: 2 });
  d = registrar(d, [1], { outcome: "rechazada" });
  let p = paquete(base, d);
  const cuadra = (x, m) => {
    const q = L.quantities(plaza(x)),
      a = paquete(base, x).goods.amounts;
    igual(
      [a.total, a.pending, a.done, a.rejected, a.missed, a.disputed],
      [q.total, q.pending, q.delivered, q.rejected, q.undelivered, q.disputed],
      m,
    );
  };
  cuadra(d, "parcial y rechazo cuadran con la oficina");
  const pasta = G.blocks(p.goods, "conjunta")[0].items.find((i) => i.name.startsWith("Caja de pasta"));
  igual([pasta.amounts.done, pasta.amounts.rejected, pasta.amounts.pending], [4, 2, 5], "estado del producto repetido");
  igual(
    G.blocks(p.goods, "factura").map((b) => G.statusOf(b.amounts)),
    ["parcial", "rechazado", "pendiente"],
    "estado de cada factura",
  );
  igual(
    p.documents.filter((x) => x.kind === "comprobante").map((x) => [x.origin, x.number]),
    [
      ["gestio", "F-1009"],
      ["gestio", "F-1010"],
    ],
    "un comprobante por registro, creado por Gestio",
  );
  ok(p.documents.filter((x) => x.kind === "factura").length === 3, "los originales siguen después de entregar");
  ok(texto(p.documents.find((x) => x.kind === "comprobante")).includes("Rechazadas: 2"), "el comprobante dice lo rechazado");
  d = registrar(d, [2], { outcome: "cerrado" });
  cuadra(d, "sin entregar cuadra");
  const doble = registrar(registrar(datos, [0]), [0], { by: "w2", outcome: "parcial", rechazo: 1 });
  cuadra(doble, "registros distintos cuadran");
  p = paquete(base, doble);
  ok(
    G.statusOf(G.blocks(p.goods, "factura")[0].amounts) === "disputa" && !p.documents.some((x) => x.kind === "comprobante"),
    "sin comprobante mientras no se decida",
  );
  const foto = registrar(datos, [0], { photos: ["documento"] });
  ok(paquete(base, foto).documents[0].format === "foto", "la foto del documento es el original");
  const oculto = paquete(config({ see: sin("precios") }), foto).documents[0];
  ok(oculto.origin === "gestio" && !texto(oculto).includes("€"), "una foto no enseña precios restringidos");
}

/* 6. Permisos: lo que no se puede ver no está en ningún sitio, tampoco en la descarga */
const completo = (p) => JSON.stringify(p) + p.documents.map((d) => Buffer.from(PDF.pdf(d.pages, d.title)).toString("latin1")).join("");
const lleno = clon(datos);
Object.assign(plaza(lleno).docs[0].lines[0], {
  price: 7321.55,
  ref: "REFSECRETA",
  barcode: "BARSECRETO",
  brand: "MARCASECRETA",
  model: "MODSECRETO",
  serials: ["SERIESECRETA"],
  note: "NOTASECRETA",
});
Object.assign(plaza(lleno).docs[0], { note: "OBSSECRETA", commercial: { payment: "PAGOSECRETO", agent: "AGENTESECRETO" } });
const secretos = {
  precios: ["7321", "7.321", "\x80", "€"],
  referencias: ["REFSECRETA", "BARSECRETO"],
  modelos: ["MARCASECRETA", "MODSECRETO"],
  series: ["SERIESECRETA"],
  observaciones: ["NOTASECRETA", "OBSSECRETA"],
  comerciales: ["PAGOSECRETO", "AGENTESECRETO"],
};
const libre = config({ confirmLevel: "general", control: [] });
{
  const abierto = completo(paquete(libre, lleno));
  for (const [derecho, palabras] of Object.entries(secretos)) {
    ok(
      palabras.some((x) => abierto.includes(x)),
      `con todo permitido se ve ${derecho}`,
    );
    const p = paquete({ ...libre, see: sin(derecho) }, lleno),
      dentro = completo(p);
    ok(!palabras.some((x) => dentro.includes(x)), `${derecho}: el dato restringido sigue dentro`);
    ok(p.goods.amounts.total === 32 && p.goods.lines.length === 9, `${derecho}: se pierde mercancía`);
    const factura = p.documents[0];
    ok(
      factura.origin === "gestio" && factura.notice && factura.file.endsWith("_version-trabajador.pdf"),
      `${derecho}: el original no se sustituye`,
    );
    ok(
      completo(paquete({ ...libre, see: sin(derecho) }, lleno, "oficina")).includes(palabras[0] === "7321" ? "7321" : palabras[0]),
      `${derecho}: la oficina deja de verlo`,
    );
  }
  const nada = paquete({ ...libre, see: [] }, lleno);
  ok(
    !nada.download && nada.goods.lines.length === 0 && nada.goods.amounts.total === 32 && nada.goods.docs.every((d) => d.instructions),
    "sin permisos quedan totales e instrucciones",
  );
  ok(
    nada.documents.every((d) => d.origin === "ficha") &&
      !Object.values(secretos)
        .flat()
        .some((x) => completo(nada).includes(x)),
    "sin permisos no se filtra nada",
  );
  ok(
    paquete({ ...libre, see: sin("precios") }, lleno).documents.find((d) => d.kind === "albaran").origin === "original",
    "el albarán sin precios sigue siendo el original",
  );
  // Lo que la empresa obliga a comprobar se ve siempre
  const exige = paquete(config({ confirmLevel: "factura", control: ["barras", "serie"], see: [] }), lleno);
  ok(
    exige.goods.lines.length === 9 && exige.goods.lines[0].ref && exige.goods.lines[0].serials && !exige.goods.lines[0].price,
    "lo exigido se ve aunque no esté marcado",
  );
}

/* 7. Preparado para consultar sin cobertura: un paquete es texto y se puede guardar en el móvil */
{
  const p = paquete(),
    copia = JSON.parse(JSON.stringify(p));
  igual(copia, p, "el paquete no sobrevive a guardarse");
  ok(
    Buffer.compare(Buffer.from(PDF.pdf(copia.documents[0].pages, "x")), Buffer.from(PDF.pdf(p.documents[0].pages, "x"))) === 0,
    "el PDF sale igual del paquete guardado",
  );
}

/* 8. PDF bien formado */
for (const d of paquete().documents.filter((x) => x.format === "pdf")) {
  const bytes = Buffer.from(PDF.pdf(d.pages, d.title)).toString("latin1");
  const inicio = Number(/startxref\n(\d+)/.exec(bytes)[1]);
  ok(bytes.startsWith("%PDF-1.4") && bytes.slice(inicio, inicio + 4) === "xref", `${d.title}: cabecera o índice`);
  const pos = [...bytes.slice(inicio).matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]));
  ok(
    pos.every((x, i) => bytes.slice(x).startsWith(`${i + 1} 0 obj`)),
    `${d.title}: posiciones del índice`,
  );
  ok(
    [...bytes.matchAll(/\/Length (\d+) >>\nstream\n/g)].every((m) =>
      bytes.slice(m.index + m[0].length + Number(m[1])).startsWith("\nendstream"),
    ),
    `${d.title}: longitudes`,
  );
}

/* 9. Recogidas */
{
  const cfg = clon(PC.defaultConfig),
    d = PS.createPickupSeed(hoy, cfg),
    antes = JSON.stringify(d);
  const ver = (o, c = cfg, quien = "trabajador") => T.orderPackage(d, c, o, quien);
  for (const o of d.orders) {
    const p = ver(o),
      q = PL.quantities(o),
      escrito = texto(p.documents[0]);
    ok(p.goods.amounts.total === q.total && p.goods.amounts.pending === q.shop, `${o.code}: cantidades`);
    igual(p.goods, ver(o, cfg, "oficina").goods, `${o.code}: empresa, almacén y trabajador`);
    ok(
      o.lines.every((l) => escrito.includes(l.product.slice(0, 12))) &&
        escrito.includes(o.reason) &&
        (!o.instructions || escrito.replace(/\n/g, " ").includes(o.instructions.slice(0, 30))),
      `${o.code}: producto, motivo e instrucciones en la orden`,
    );
    ok((p.documents[0].origin === "ficha") === !o.original, `${o.code}: original o ficha`);
    ok(p.documents.filter((x) => x.kind === "adjunto").length === o.documents.length, `${o.code}: adjuntos`);
    ok(
      p.documents.filter((x) => x.kind === "comprobante").length === o.attempts.filter((a) => a.dispute?.status !== "abierta").length,
      `${o.code}: un comprobante por intento`,
    );
    const minimo = ver(o, { ...cfg, shared: { ...cfg.shared, see: [] } });
    ok(
      minimo.goods.lines.length === o.lines.length && minimo.goods.docs[0].instructions === o.instructions,
      `${o.code}: siempre se sabe qué recoger`,
    );
    ok(minimo.documents.every((x) => x.origin !== "original") && !minimo.download, `${o.code}: originales restringidos`);
  }
  ok(JSON.stringify(d) === antes, "consultar una orden la ha modificado");
}
fin();
