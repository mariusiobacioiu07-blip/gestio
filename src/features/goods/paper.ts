/** Compone páginas A4: cabecera, tabla de productos y apartados, con saltos de página. */
import { amount } from "../pickups/logic";
import type { Item } from "./goods";
import type { Mark, Page } from "./types";

export const width = 595;
export const height = 842;
const margin = 48;
const right = width - margin;
const bottom = height - 72;

export type Draft = {
  issuer: string;
  title: string;
  number: string;
  /** Línea bajo el emisor. */
  kindNote: string;
  meta: [string, string][];
  items: Item[];
  /** Columna de la cantidad: lo que figura en el documento o lo que se hizo. */
  quantity?: (item: Item) => string;
  detail?: (item: Item) => string | undefined;
  prices?: boolean;
  empty: string;
  sections: { title: string; lines: string[]; ownPage?: boolean }[];
  sign?: string[];
};

export const euros = (value: number) => `${value.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
/** Reparte un texto en líneas. El ancho medio de letra se calcula con holgura para que nunca se salga. */
function wrap(text: string, size: number, room: number): string[] {
  const max = Math.floor(room / (size * 0.55));
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + word.length + 1 <= max) lines[lines.length - 1] = `${last} ${word}`;
    else for (let i = 0; i < word.length; i += max) lines.push(word.slice(i, i + max));
  }
  return lines;
}

export function compose(d: Draft): Page[] {
  const pages: Page[] = [];
  let marks: Mark[] = [];
  let y = 0;
  const write = (text: string, x: number, size: number, style: { bold?: boolean; right?: boolean; soft?: boolean } = {}) => marks.push({ t: "text", x, y, size, text, ...style });
  const open = (first: boolean) => {
    marks = [];
    pages.push({ marks });
    y = 62;
    write(d.issuer, margin, 13, { bold: true });
    write(d.title, right, 13, { bold: true, right: true });
    y += 16;
    write(d.kindNote, margin, 9, { soft: true });
    write(first ? d.number : `${d.number} (continuación)`, right, 11, { right: true });
    y += 14;
    marks.push({ t: "line", x: margin, y, to: right, strong: true });
    y += 22;
  };
  const room = (needed: number) => { if (y + needed > bottom) open(false); };
  const paragraph = (text: string, x: number, size: number, limit: number, style: { bold?: boolean; soft?: boolean } = {}) => {
    for (const line of wrap(text, size, limit - x)) { room(size + 4); write(line, x, size, style); y += size + 4; }
  };

  open(true);
  for (const [label, value] of d.meta) {
    room(16);
    write(label, margin, 9, { soft: true });
    paragraph(value, margin + 118, 10, right);
    y += 2;
  }
  y += 8;

  const nameEnd = d.prices ? 390 : right;
  const heading = () => {
    marks.push({ t: "box", x: margin, y: y - 12, w: right - margin, h: 18, fill: true });
    write("Cantidad", margin + 6, 9, { bold: true });
    write("Producto", margin + 92, 9, { bold: true });
    if (d.prices) { write("Precio", 468, 9, { bold: true, right: true }); write("Importe", right - 6, 9, { bold: true, right: true }); }
    y += 22;
  };
  if (d.items.length) {
    heading();
    for (const item of d.items) {
      const under = [
        item.description, [item.ref && `Ref. ${item.ref}`, item.barcode && `Código ${item.barcode}`].filter(Boolean).join(" · "), [item.brand, item.model && `Modelo ${item.model}`].filter(Boolean).join(" · "),
        item.serials?.length && `N.º de serie: ${item.serials.join(", ")}`, item.note && `Nota: ${item.note}`, d.detail?.(item),
      ].filter((x): x is string => Boolean(x));
      const size = 18 + under.reduce((n, x) => n + wrap(x, 8.5, nameEnd - margin - 92).length * 12.5, 0);
      if (y + size > bottom) { open(false); heading(); }
      write(d.quantity ? d.quantity(item) : amount(item.amounts.total, item.measure), margin + 6, 10, { bold: true });
      if (d.prices && item.price) { write(euros(item.price), 468, 10, { right: true }); write(euros(item.price * item.amounts.total), right - 6, 10, { right: true }); }
      paragraph(item.name, margin + 92, 10, nameEnd, { bold: true });
      for (const x of under) paragraph(x, margin + 92, 8.5, nameEnd, { soft: true });
      y += 2;
      marks.push({ t: "line", x: margin, y: y - 6, to: right });
      y += 10;
    }
    if (d.prices) {
      room(30);
      write("Total sin impuestos", 390, 10, { right: true });
      write(euros(d.items.reduce((n, i) => n + (i.price ?? 0) * i.amounts.total, 0)), right - 6, 12, { bold: true, right: true });
      y += 26;
    }
  } else paragraph(d.empty, margin, 10, right);

  y += 8;
  for (const s of d.sections.filter((x) => x.lines.length)) {
    if (s.ownPage) open(false); else room(40);
    write(s.title, margin, 11, { bold: true });
    y += 17;
    for (const line of s.lines) paragraph(line, margin, 10, right);
    y += 10;
  }
  if (d.sign) {
    room(100);
    d.sign.forEach((label, i) => {
      const x = margin + i * 255;
      marks.push({ t: "box", x, y, w: 235, h: 72 }, { t: "text", x: x + 8, y: y + 15, size: 9, text: label, soft: true });
    });
    y += 90;
  }
  pages.forEach((p, i) => p.marks.push(
    { t: "line", x: margin, y: height - 52, to: right },
    { t: "text", x: margin, y: height - 38, size: 8, text: "Documento ficticio de la demostración de Gestio. No tiene validez.", soft: true },
    { t: "text", x: right, y: height - 38, size: 8, text: `Página ${i + 1} de ${pages.length}`, right: true, soft: true },
  ));
  return pages;
}
