// Norma de firmas: qué anula una firma y qué no, y que lo firmado y registrado no cambia después.
const { contador, cargarLogica } = require("./apoyo");
const cargar = cargarLogica("pickups", ["features/common/signing.ts", "features/goods/documents.ts", "features/deliveries/custody.ts"]);
const { ok, fin } = contador();
const F = cargar("common/signing"),
  { createPickupSeed } = cargar("seed"),
  S = cargar("service"),
  L = cargar("logic"),
  FI = cargar("files"),
  DS = cargar("deliveries/service"),
  DL = cargar("deliveries/logic"),
  CU = cargar("deliveries/custody"),
  G = cargar("goods/documents"),
  VACIA = cargar("deliveries/seed").emptyEvidence;
const hoy = "2027-01-15", at = `${hoy}T10:00:00`, luego = `${hoy}T12:00:00`;
const cfg = cargar("config").defaultConfig;
const texto = (x) => JSON.stringify(x);

/* ---------- La norma ---------- */
{
  const antes = { text: ["Entrega completa", "F-1: 3 × Silla"], who: "" };
  const s = F.seal("dibujo", antes);
  ok(F.holds(s, structuredClone(antes)), "sin cambios, vale");
  ok(!F.holds(s, { text: ["Entrega completa", "F-1: 2 × Silla"] }), "otra cantidad la anula");
  ok(!F.holds(s, { text: ["Entrega parcial", "F-1: 3 × Silla"] }), "otro resultado la anula");
  ok(!F.holds(s, { text: [...antes.text, "F-2: 1 × Mesa"] }), "otro documento la anula");
  ok(!F.holds(s, { text: antes.text.slice(0, 1) }), "y uno menos también");
  ok(F.holds(s, { ...antes, who: "Ana" }), "escribir después el nombre que faltaba la completa");
  const ana = F.seal("dibujo", { ...antes, who: " Ana " });
  ok(F.holds(ana, { ...antes, who: "ana" }), "el mismo nombre vale");
  ok(!F.holds(ana, { ...antes, who: "Luis" }), "la firma de una persona no pasa a otra");
  antes.text.push("añadido después");
  ok(s.text.length === 2, "la firma guarda su propia copia");
  const seals = { a: F.seal("x", { text: ["1"] }), b: F.seal("y", { text: ["2"] }) };
  const ahora = { a: { text: ["1"] }, b: { text: ["3"] } };
  ok(texto(F.brokenBy(seals, ahora)) === '["b"]', "con una firma por documento solo cae la del que cambia");
  ok(F.validSeal(seals, ahora, "a")?.image === "x" && !F.validSeal(seals, ahora, "b"), "la anulada no se puede usar");
  ok(!F.validSeal(seals, {}, "a"), "una firma sin contenido delante no vale para nada");
  ok(texto(Object.keys(F.without(seals, ["b"]))) === '["a"]' && seals.b, "quitarla no toca las demás ni el original");
  ok(!("again" in F.seal("x", { text: [] })) && F.seal("x", { text: [] }, true).again, "reutilizar la propia queda marcado");
}

/* ---------- Ningún formulario, tampoco los futuros, guarda una firma por otro camino ---------- */
{
  const fs = require("node:fs"), path = require("node:path"), raiz = path.join(__dirname, "..", "src");
  const usan = fs.readdirSync(raiz, { recursive: true }).filter((f) => /\.tsx$/.test(f) && fs.readFileSync(path.join(raiz, f), "utf8").includes("SignaturePad"));
  ok(texto(usan.map((f) => path.basename(f)).sort()) === '["Evidence.tsx","Signing.tsx"]', `recuadro de firma fuera de la norma: ${usan}`);
  const huecos = fs.readdirSync(raiz, { recursive: true }).filter((f) => /\.tsx$/.test(f) && fs.readFileSync(path.join(raiz, f), "utf8").includes("<SignSlot"));
  ok(huecos.length >= 3 && huecos.every((f) => fs.readFileSync(path.join(raiz, f), "utf8").includes("<SignedContent")), `pide firma sin enseñar qué se firma: ${huecos}`);
}

/* ---------- Recogidas ya registradas ---------- */
let n = 0;
const aplicar = (d, resto) => S.applyPickup(d, cfg, { id: `op${(n += 1)}`, label: "", status: "guardada", ...resto }, true, luego);
const orden = (d, code) => d.orders.find((o) => o.code === code);
const intento = (d, code, by, qty, evidence = {}, id = `at${(n += 1)}`) => {
  const o = orden(d, code), t = o.task ?? { id: o.attempts.at(-1).taskId, visitId: o.attempts.at(-1).visitId };
  return { id, orderId: o.id, taskId: t.id, visitId: t.visitId, at, by, checks: {}, unitIds: [], outcome: "completa", lines: o.lines.map((l) => ({ lineId: l.id, qty: qty ?? o.units.filter((u) => u.lineId === l.id).length, serials: [] })),
    evidence: { photos: ["mercancia"], driverSignature: "demo", signed: [`${code}: lo firmado por ${by}`], ...evidence } };
};
{
  const base = createPickupSeed(hoy, cfg);
  const varios = base.orders.find((o) => o.task && o.lines.length && o.units.filter((u) => u.lineId === o.lines[0].id && u.state === "tienda").length > 1);
  ok(varios, "hay una orden con varias unidades");
  const total = varios.units.filter((u) => u.lineId === varios.lines[0].id).length;
  // El móvil dice llevar más de lo que constaba: cuenta lo real y el papel firmado no se reescribe.
  const x = intento(base, varios.code, "w1", total + 2);
  const d = aplicar(base, { type: "attempt", attempts: [x] });
  const a = orden(d, varios.code).attempts.at(-1);
  ok(a.lines[0].qty === total, "la cantidad que cuenta se corrige");
  ok(FI.receipt(d, orden(d, varios.code), a).lines[0].qty === total + 2 && FI.receipt(d, orden(d, varios.code), a).corrected, "el justificante conserva lo que se firmó y lo dice");
  ok(d.differences.some((q) => q.orderId === varios.id && q.kind === "sobrante"), "y la oficina tiene la diferencia por decidir");
  ok(x.lines[0].qty === total + 2 && !x.signedLines, "la operación recibida no se modifica");

  // Cambiar la dirección de la tienda no cambia lo ya firmado.
  const tienda = d.deliveries.establishments.find((e) => e.id === varios.shopId), calle = tienda.address;
  const movida = structuredClone(d);
  movida.deliveries.establishments.find((e) => e.id === varios.shopId).address = "Calle Nueva 99";
  ok(FI.receipt(movida, orden(movida, varios.code), orden(movida, varios.code).attempts.at(-1)).address === calle, "el justificante conserva la dirección que tenía");

  // Dos versiones: la elegida lleva su propia firma y la otra se conserva entera.
  let e = aplicar(base, { type: "attempt", attempts: [intento(base, varios.code, "w1", total, { driverSignature: "de-w1" })] });
  e = aplicar(e, { type: "attempt", attempts: [intento(e, varios.code, "w2", total - 1, { driverSignature: "de-w2" })] });
  const cual = orden(e, varios.code).attempts.at(-1);
  ok(cual.dispute?.status === "abierta", "se abre la discrepancia");
  const r = S.resolveDispute(e, cfg, { orderId: varios.id, attemptId: cual.id, chosen: 1, by: "Oficina", reason: "Prueba" }, luego);
  const v = orden(r, varios.code).attempts.at(-1);
  ok(v.evidence.driverSignature === "de-w2" && v.evidence.signed[0].endsWith("w2") && v.lines[0].qty === total - 1, "la versión elegida lleva su firma, no la de la otra");
  const vieja = v.dispute.versions[0];
  ok(vieja.evidence.driverSignature === "de-w1" && vieja.lines[0].qty === total && vieja.evidence.signed[0].endsWith("w1"), "la descartada conserva firma, cantidades y lo que se leyó");

  // La firma propia reutilizada se dice en el papel.
  const z = aplicar(base, { type: "attempt", attempts: [intento(base, varios.code, "w1", total, { driverAgain: true })] });
  const papeles = texto(G.orderPackage(z, cfg, orden(z, varios.code), "oficina").documents.map((q) => q.pages));
  ok(papeles.includes("La misma que ya hizo en esta visita"), "el comprobante dice que es su firma de otra orden");
}

/* ---------- Entregas ya registradas ---------- */
{
  const c = cfg.shared;
  const base = createPickupSeed(hoy, cfg).deliveries;
  const stop = base.stops.find((s) => s.date === hoy && s.docs.length && s.docs.every((q) => !s.resolutions[q.id] && q.lines[0]?.qty > 1) && (s.assigned.ruta || Object.keys(s.assigned).length));
  const doc = stop.docs[0];
  const registro = (by, menos, batch, outcome = menos ? "parcial" : "completa") => ({ docId: doc.id, batch, outcome, by, at, reason: outcome === "ausente" ? "Persiana bajada" : undefined, lines: doc.lines.map((l, i) => ({ lineId: l.id, delivered: outcome === "ausente" ? 0 : l.qty - (i ? 0 : menos), rejected: i || outcome === "ausente" ? 0 : menos, reason: !i && menos ? "danado" : undefined })), evidence: { ...VACIA(), signature: `de-${by}`, signed: [`firmado por ${by}`], receiver: "Ana (ficticia)" } });
  const op = (d, r, id) => DL.applyOperation(d, c, { id, label: "", status: "guardada", type: "resolve", stopId: stop.id, resolutions: [r] }, true, luego);
  const de = (d) => d.stops.find((s) => s.docs.some((q) => q.id === doc.id));
  const proofs = (d, quien = "oficina") => G.deliveryPackage(d, c, de(d), quien).documents.filter((q) => q.kind === "comprobante" && q.docIds.includes(doc.id));

  let d = op(base, registro("w1", 0, "uno"), "o1");
  const original = texto(proofs(d)[0].pages);
  const s = de(d), tienda = d.establishments.find((e) => e.id === s.establishmentId);
  const movida = DS.updateStop(d, c, s.id, { date: s.date, groupId: "como-esta", phone: tienda.phone, address: "Calle Nueva 99", notes: tienda.notes }, luego);
  ok(movida.establishments.find((e) => e.id === tienda.id).address === "Calle Nueva 99" && texto(proofs(movida)[0].pages) === original, "cambiar la dirección del cliente no cambia el comprobante firmado");

  // Discrepancia: el original no se pierde ni presta su firma.
  d = op(d, registro("w2", 1, "dos"), "o2");
  ok(!proofs(d).length, "sin decidir no hay comprobante");
  const item = de(d).discrepancies.find((x) => x.docId === doc.id);
  const r = DL.resolveDiscrepancy(d, c, { stopId: de(d).id, id: item.id, chosen: 1, by: "Oficina", reason: "Prueba" }, luego);
  const vigente = de(r).resolutions[doc.id];
  ok(vigente.evidence.signature === "de-w2" && vigente.evidence.signed[0].endsWith("w2"), "la versión validada lleva su propia firma");
  const papeles = proofs(r);
  ok(papeles.length === 2 && papeles[1].title.includes("versión descartada"), `la oficina conserva los dos comprobantes: ${papeles.map((q) => q.title)}`);
  ok(texto(papeles[1].pages) === original, "el original firmado es idéntico al del primer día");
  ok(new Set(papeles.map((q) => q.id)).size === 2 && new Set(papeles.map((q) => q.file)).size === 2, "con identificador y archivo distintos");
  ok(proofs(r, "trabajador").length === 1, "quien reparte solo ve el vigente");
  const m = DL.resolveDiscrepancy(d, c, { stopId: de(d).id, id: item.id, chosen: 0, by: "Oficina", reason: "Prueba" }, luego);
  ok(de(m).resolutions[doc.id].evidence.signature === "de-w1" && proofs(m).length === 2, "si vale la primera, también se guarda la otra");

  // Volver a entregar: el intento firmado sigue ahí.
  let f = op(base, registro("w1", 0, "tres", "ausente"), "o3");
  const primero = texto(proofs(f)[0].pages);
  const parado = f.held.find((h) => h.docId === doc.id && h.status === "abierta");
  f = CU.redeliver(f, c, { ids: [parado.id], date: "2027-01-18", by: "Oficina" }, luego);
  const tras = proofs(f);
  ok(!de(f).resolutions[doc.id] && tras.length === 1 && tras[0].title.includes("intento 1") && texto(tras[0].pages) === primero, `el comprobante del primer intento se conserva: ${tras.map((q) => q.title)}`);
  ok(de(f).attempts[0].evidence.signature === "de-w1" && de(f).attempts[0].evidence.signed.length === 1, "con su firma y lo que se leyó");
}
fin();
