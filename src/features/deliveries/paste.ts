/** Listas de productos pegadas de un correo, un WhatsApp o una hoja de cálculo. Se proponen; la persona las revisa antes de añadirlas. */
export type PastedLine = { name: string; qty: number; ref?: string; price?: number; /** Unidad en la que se cuenta, si la lista la dice. */ measure?: "ud" | "bulto" | "palé" | "saco"; /** Qué conviene mirar. */ doubt?: string; /** La otra lectura posible: el número es parte del nombre. */ whole?: string };
export const pasteLimit = 200;

const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const units: [RegExp, PastedLine["measure"]][] = [[/^(uds?|u|unid|unidad|unidades|pzs?|piezas?)$/, "ud"], [/^(cajas?|bultos?|paquetes?)$/, "bulto"], [/^(pales?|palets?)$/, "palé"], [/^sacos?$/, "saco"]];
const unitOf = (text: string) => units.find(([re]) => re.test(plain(text).replace(/\.$/, "")))?.[1];
const unitWords = "uds?\\.?|u\\.|unid\\.?|unidades|unidad|pzs?\\.?|piezas?|cajas?|bultos?|paquetes?|pal[eé]s?|palets?|sacos?";
const integer = (text: string) => (/^\d{1,3}(\.\d{3})+$|^\d+$/.test(text.trim()) ? Number(text.replace(/\./g, "")) : undefined);
const decimal = (text: string) => {
  const clean = text.replace(/[€\s]|eur(os)?/gi, "");
  if (!/^\d[\d.]*(,\d+)?$|^\d+(\.\d+)?$/.test(clean)) return undefined;
  return Number(clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(clean) ? clean.replace(/\./g, "") : clean);
};
const columns: [RegExp, "name" | "qty" | "ref" | "price" | "measure"][] = [
  [/^(producto|articulo|descripcion|nombre|mercancia|concepto)/, "name"], [/^(cantidad|cant|uds|unidades|qty|bultos)/, "qty"], [/^(ref|referencia|codigo|sku|modelo)/, "ref"], [/^(precio|importe|pvp|coste)/, "price"], [/^(unidad|medida|formato)$/, "measure"],
];
type Column = (typeof columns)[number][1];

function cells(row: string[], header?: (Column | undefined)[]): PastedLine {
  const line: PastedLine = { name: "", qty: 0 };
  if (header) {
    const get = (c: Column) => (header.includes(c) ? (row[header.indexOf(c)] ?? "").trim() : "");
    return { name: get("name"), qty: integer(get("qty")) ?? 0, ref: get("ref") || undefined, price: decimal(get("price")), measure: unitOf(get("measure")) };
  }
  const rest: string[] = [];
  for (const cell of row) {
    if (!line.qty && integer(cell) !== undefined && !/€/.test(cell)) line.qty = integer(cell)!;
    else if (unitOf(cell)) line.measure = unitOf(cell);
    else if (line.price === undefined && decimal(cell) !== undefined) line.price = decimal(cell);
    else rest.push(cell);
  }
  const code = rest.length > 1 ? rest.find((c) => /^[\w./-]+$/.test(c) && /\d/.test(c)) : undefined;
  line.ref = code;
  line.name = rest.filter((c) => c !== code).join(" ");
  // «3 x Silla; 12,50 €»: la cantidad va dentro del texto.
  return line.qty ? line : { ...line, ...free(line.name), price: line.price, ref: line.ref };
}

function free(source: string): PastedLine {
  let text = source;
  let price: number | undefined;
  text = text.replace(/(?:^|\s)(?:a\s+)?(\d[\d.]*(?:,\d+)?)\s*(?:€|euros?\b|eur\b)(?:\s*\/?\s*(?:ud|u|unidad)\.?)?/i, (_, n) => { price = decimal(n); return " "; }).trim();
  const make = (name: string, qty: string, unit = "", doubt?: string): PastedLine => ({ name, qty: integer(qty) ?? 0, measure: unitOf(unit), price, doubt });
  const front = text.match(new RegExp(`^(\\d[\\d.]*)\\s*(?:(${unitWords})(?=\\s)|[x×](?=\\s*\\D))?\\s*(?:de\\s+)?(\\D.*|\\S+\\s.*)$`, "i"));
  if (front && /^\d+(\.\d{3})*$/.test(front[1]) && !/^[.,)º]/.test(front[3])) return make(front[3], front[1], front[2]);
  const back = text.match(new RegExp(`^(.*\\S)\\s+[x×]\\s*(\\d+)\\s*(${unitWords})?$`, "i")) ?? text.match(new RegExp(`^(.*[^\\s,:;–-])[\\s,:;–-]+(\\d+)\\s*(${unitWords})$`, "i"));
  if (back) return make(back[1], back[2], back[3]);
  const paren = text.match(/^(.*\S)\s*\((\d+)\)$/) ?? text.match(/^(.*\S)\s*[:=]\s*(\d+)$/);
  if (paren) return make(paren[1], paren[2]);
  const loose = text.match(/^(.*\S)[\s,]+(\d+)$/);
  if (loose) return { ...make(loose[1], loose[2], "", `¿${loose[2]} es la cantidad o parte del nombre?`), whole: text };
  return { name: text, qty: 0, price };
}

/** Una línea, un producto. Sin cantidad se pone una unidad y se avisa. `known`: nombres ya usados, para no escribir el mismo de dos maneras. */
export function parseProducts(source: string, known: string[] = []): { lines: PastedLine[]; /** Líneas que no se añaden por el límite. */ extra: number } {
  const rows = source.replace(/\r/g, "").split("\n").map((l) => l.replace(/^[\s•·*–-]+(?=\S)/, "").trimEnd()).filter((l) => l.trim());
  const split = (row: string) => { const by = ["\t", ";", "|"].find((d) => row.includes(d)) ?? (/,\s*\d+\s*$/.test(row) || (row.match(/,(?!\d)/g)?.length ?? 0) > 1 ? "," : undefined); return by ? row.split(by).map((c) => c.trim()).filter((c, i, all) => c || all.length > 1) : undefined; };
  const first = split(rows[0] ?? "")?.map((c) => columns.find(([re]) => re.test(plain(c)))?.[1]);
  const header = first?.includes("name") && first.filter(Boolean).length > 1 ? first : undefined;
  const body = header ? rows.slice(1) : rows;
  // «1. Silla», «2. Mesa»: es una lista numerada, no una cantidad.
  const numbered = body.length > 1 && body.every((l, i) => new RegExp(`^${i + 1}[.)ºª-]+\\s`).test(l));
  const names = new Map(known.map((k) => [plain(k), k]));
  const seen = new Set<string>();
  const lines = body.slice(0, pasteLimit).map((row): PastedLine => {
    const text = numbered ? row.replace(/^\d+[.)ºª-]+\s+/, "") : row;
    const parts = split(text);
    const found = parts && parts.length > 1 ? cells(header ? parts : parts.filter(Boolean), header) : free(text.trim());
    const name = names.get(plain(found.name)) ?? found.name.trim().replace(/[\s,;:]+$/, "");
    const key = plain(name);
    const doubt = !name ? "No se entiende el producto" : !found.qty ? "Sin cantidad: se pone 1" : found.qty > 999 ? `${found.qty} es una cantidad muy alta` : seen.has(key) ? "Está repetido en la lista" : found.doubt;
    seen.add(key);
    return { ...found, name, qty: found.qty || 1, doubt };
  });
  return { lines, extra: Math.max(0, body.length - pasteLimit) };
}
