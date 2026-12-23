/** Crea un PDF de verdad con las mismas páginas que se ven en pantalla. Sin servicios ni librerías externas. */
import { height, width } from "./paper";
import type { Page } from "./types";

/** Anchos de Helvetica que hacen falta para alinear cantidades a la derecha. */
const widths: Record<string, number> = { " ": 278, ".": 278, ",": 278, ":": 278, "·": 278, "(": 333, ")": 333, "-": 333, i: 222, l: 222, j: 222, t: 278, f: 278, r: 333, m: 833, w: 722, s: 500, c: 500, z: 500, v: 500, k: 500, x: 500, y: 500 };
const measure = (text: string, size: number, bold?: boolean) => ([...text].reduce((n, c) => n + (widths[c] ?? (/[A-ZÁÉÍÓÚÑ]/.test(c) ? 690 : 556)), 0) * size * (bold ? 1.08 : 1)) / 1000;
/** Los caracteres que la letra estándar del PDF guarda en otro sitio. */
const special: Record<string, number> = { "€": 0x80, "–": 0x96, "—": 0x97, "…": 0x85, "“": 0x93, "”": 0x94, "’": 0x92 };
const encode = (text: string) => [...text].map((c) => { const code = special[c] ?? c.charCodeAt(0); return code > 255 || code < 32 ? "?" : "()\\".includes(c) ? `\\${c}` : String.fromCharCode(code); }).join("");
const n = (x: number) => String(Math.round(x * 100) / 100);

export function pdf(pages: Page[], title: string): Uint8Array<ArrayBuffer> {
  const objects: string[] = [];
  const ids = pages.map((_, i) => 5 + i * 2);
  objects[1] = "<< /Type /Catalog /Pages 2 0 R /Lang (es-ES) >>";
  objects[2] = `<< /Type /Pages /Kids [${ids.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`;
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";
  objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>";
  pages.forEach((page, i) => {
    const content = page.marks.map((m) => {
      if (m.t === "line") return `${m.strong ? "0.2 0.2 0.35" : "0.8 0.82 0.88"} RG ${m.strong ? 1.2 : 0.6} w ${n(m.x)} ${n(height - m.y)} m ${n(m.to)} ${n(height - m.y)} l S`;
      if (m.t === "box") return `${n(m.x)} ${n(height - m.y - m.h)} ${n(m.w)} ${n(m.h)} re`.replace(/^/, m.fill ? "0.93 0.94 0.98 rg " : "0.6 0.63 0.72 RG 0.8 w ") + (m.fill ? " f" : " S");
      const x = m.right ? m.x - measure(m.text, m.size, m.bold) : m.x;
      return `BT ${m.soft ? "0.33 0.36 0.49" : "0.02 0.04 0.18"} rg /${m.bold ? "F2" : "F1"} ${m.size} Tf ${n(x)} ${n(height - m.y)} Td (${encode(m.text)}) Tj ET`;
    }).join("\n");
    objects[ids[i]] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${ids[i] + 1} 0 R >>`;
    objects[ids[i] + 1] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });
  objects.push(`<< /Title (${encode(title)}) /Producer (Gestio) >>`);
  let body = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const at: number[] = [];
  objects.forEach((o, i) => { if (!i) return; at[i] = body.length; body += `${i} 0 obj\n${o}\nendobj\n`; });
  const start = body.length;
  body += `xref\n0 ${objects.length}\n0000000000 65535 f \n${at.slice(1).map((x) => `${String(x).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length} /Root 1 0 R /Info ${objects.length - 1} 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return Uint8Array.from(body, (c) => c.charCodeAt(0));
}
