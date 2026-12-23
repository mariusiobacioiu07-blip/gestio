"use client";

/** Visor de documentos: páginas, zoom con los dedos, pantalla completa y descarga. Solo sirve para mirar. */
import { ChevronLeft, ChevronRight, Download, Maximize2, Minimize2, X, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Badge, inputClass } from "@/components/demo/ui";
import { originNames } from "@/features/goods/documents";
import { height, width } from "@/features/goods/paper";
import { pdf } from "@/features/goods/pdf";
import type { DocOrigin, Page, SourceDoc } from "@/features/goods/types";

const ink = "#050b2e";
const soft = "#555d7e";
const font = "Helvetica, Arial, sans-serif";

function Sheet({ page, photo, label }: { page: Page; photo: boolean; label: string }) {
  return (
    <svg viewBox={`0 0 ${width} ${height}`} aria-label={label} role="group" className="block w-full" fontFamily={font}>
      {photo && <rect width={width} height={height} fill="#b9a68c" />}
      <g transform={photo ? `translate(26 34) rotate(-1.2 ${width / 2} ${height / 2}) scale(.92)` : undefined}>
        <rect width={width} height={height} fill={photo ? "#fdfbf5" : "#fff"} />
        {page.marks.map((m, i) => m.t === "line" ? <line key={i} x1={m.x} x2={m.to} y1={m.y} y2={m.y} stroke={m.strong ? ink : "#ccd1e0"} strokeWidth={m.strong ? 1.2 : 0.6} />
          : m.t === "box" ? <rect key={i} x={m.x} y={m.y} width={m.w} height={m.h} fill={m.fill ? "#edf0fa" : "none"} stroke={m.fill ? "none" : "#99a1b8"} strokeWidth=".8" />
          : <text key={i} x={m.x} y={m.y} fontSize={m.size} fontWeight={m.bold ? 700 : 400} textAnchor={m.right ? "end" : "start"} fill={m.soft ? soft : ink}>{m.text}</text>)}
      </g>
    </svg>
  );
}

/** Dibuja la foto simulada para poder guardarla como imagen. */
function photoFile(page: Page): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [width * 2, height * 2];
  const pen = canvas.getContext("2d")!;
  pen.scale(2, 2);
  pen.fillStyle = "#fdfbf5";
  pen.fillRect(0, 0, width, height);
  for (const m of page.marks) {
    if (m.t === "line") { pen.strokeStyle = m.strong ? ink : "#ccd1e0"; pen.lineWidth = m.strong ? 1.2 : 0.6; pen.beginPath(); pen.moveTo(m.x, m.y); pen.lineTo(m.to, m.y); pen.stroke(); }
    else if (m.t === "box") { if (m.fill) { pen.fillStyle = "#edf0fa"; pen.fillRect(m.x, m.y, m.w, m.h); } else { pen.strokeStyle = "#99a1b8"; pen.lineWidth = 0.8; pen.strokeRect(m.x, m.y, m.w, m.h); } }
    else { pen.fillStyle = m.soft ? soft : ink; pen.font = `${m.bold ? "bold " : ""}${m.size}px ${font}`; pen.textAlign = m.right ? "right" : "left"; pen.fillText(m.text, m.x, m.y); }
  }
  return new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.9));
}
async function save(doc: SourceDoc) {
  const blob = doc.format === "foto" ? await photoFile(doc.pages[0]) : new Blob([pdf(doc.pages, doc.title)], { type: "application/pdf" });
  if (!blob) return;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = doc.file;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

const limit = (z: number) => Math.min(5, Math.max(1, z));
const tones: Record<DocOrigin, "green" | "blue" | "neutral"> = { original: "green", gestio: "blue", ficha: "neutral" };
const button = "grid size-11 shrink-0 place-items-center rounded-xl bg-white text-brand-600 shadow-card disabled:opacity-40";

export function DocumentViewer({ documents, openId, download, onOpen, onClose }: { documents: SourceDoc[]; openId?: string; download: boolean; onOpen: (id: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const doc = documents.find((d) => d.id === openId);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (doc && !d.open) d.showModal();
    if (!doc && d.open) d.close();
  }, [doc]);
  return (
    // React sube el cierre a la ventana de fuera: sin pararlo se cerraría también la mercancía.
    <dialog ref={dialog} aria-labelledby={title} data-viewer onClose={(e) => { e.stopPropagation(); onClose(); }} className="m-auto h-dvh max-h-none w-screen max-w-none bg-mist p-0 text-ink-900 sm:h-[94dvh] sm:w-[min(56rem,96vw)] sm:rounded-3xl has-[[data-full]]:h-dvh has-[[data-full]]:w-screen has-[[data-full]]:rounded-none">
      {doc && <Reader key={doc.id} {...{ doc, documents, download, onOpen, onClose, title }} />}
    </dialog>
  );
}

function Reader({ doc, documents, download, onOpen, onClose, title }: { doc: SourceDoc; documents: SourceDoc[]; download: boolean; onOpen: (id: string) => void; onClose: () => void; title: string }) {
  const [page, setPage] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [full, setFull] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const current = useRef(1);
  /** Punto que tiene que quedarse quieto al cambiar el zoom: dónde está en pantalla y en el papel. */
  const fixed = useRef<{ x: number; y: number; left: number; top: number } | undefined>(undefined);
  const index = documents.indexOf(doc);

  const zoomTo = (next: number, at?: { x: number; y: number }) => {
    const el = area.current;
    const target = limit(next);
    if (!el || target === current.current) return;
    const point = at ?? { x: el.clientWidth / 2, y: el.clientHeight / 2 };
    fixed.current = { ...point, left: (el.scrollLeft + point.x) / current.current, top: (el.scrollTop + point.y) / current.current };
    current.current = target;
    setZoom(target);
  };
  useLayoutEffect(() => {
    const [el, f] = [area.current, fixed.current];
    if (!el || !f) return;
    el.scrollTo({ left: f.left * zoom - f.x, top: f.top * zoom - f.y, behavior: "instant" });
  }, [zoom]);

  // Los gestos necesitan parar el zoom del navegador, y eso React no lo permite desde sus propiedades.
  const act = useRef(zoomTo);
  useEffect(() => { act.current = zoomTo; });
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    let pinch: { gap: number; zoom: number } | undefined;
    let tap = 0;
    const spot = (list: TouchList) => { const box = el.getBoundingClientRect(); return { x: (list[0].clientX + (list[1] ?? list[0]).clientX) / 2 - box.left, y: (list[0].clientY + (list[1] ?? list[0]).clientY) / 2 - box.top }; };
    const gap = (list: TouchList) => Math.hypot(list[0].clientX - list[1].clientX, list[0].clientY - list[1].clientY);
    const start = (e: TouchEvent) => {
      if (e.touches.length === 2) { e.preventDefault(); pinch = { gap: gap(e.touches), zoom: current.current }; tap = 0; return; }
      if (Date.now() - tap < 300) { e.preventDefault(); tap = 0; act.current(current.current > 1 ? 1 : 2.5, spot(e.touches)); } else tap = Date.now();
    };
    const move = (e: TouchEvent) => { if (!pinch || e.touches.length !== 2) { tap = 0; return; } e.preventDefault(); act.current((pinch.zoom * gap(e.touches)) / pinch.gap, spot(e.touches)); };
    const end = (e: TouchEvent) => { if (e.touches.length < 2) pinch = undefined; };
    const wheel = (e: WheelEvent) => { if (!e.ctrlKey) return; e.preventDefault(); const box = el.getBoundingClientRect(); act.current(current.current * Math.exp(-e.deltaY / 200), { x: e.clientX - box.left, y: e.clientY - box.top }); };
    const stop = (e: Event) => e.preventDefault();
    el.addEventListener("touchstart", start, { passive: false });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    el.addEventListener("wheel", wheel, { passive: false });
    // Safari en iPhone hace su propio zoom con este suceso.
    el.addEventListener("gesturestart", stop);
    return () => { el.removeEventListener("touchstart", start); el.removeEventListener("touchmove", move); el.removeEventListener("touchend", end); el.removeEventListener("touchcancel", end); el.removeEventListener("wheel", wheel); el.removeEventListener("gesturestart", stop); };
  }, []);
  const turn = (next: number) => { setPage(next); area.current?.scrollTo({ top: 0, left: 0, behavior: "instant" }); };

  return (
    <div className="flex h-full flex-col" data-full={full || undefined}>
      <div className="flex items-center gap-2 bg-white p-2 pl-4 shadow-card">
        <h2 id={title} className="min-w-0 flex-1 text-base leading-tight font-extrabold break-words">{doc.title}</h2>
        <button type="button" className={button} onClick={() => setFull(!full)} aria-pressed={full} aria-label="Pantalla completa">{full ? <Minimize2 className="size-5" aria-hidden="true" /> : <Maximize2 className="size-5" aria-hidden="true" />}</button>
        <button type="button" className={button} onClick={onClose} aria-label="Cerrar documento"><X className="size-5" aria-hidden="true" /></button>
      </div>
      {!full && (
        <div className="space-y-2 px-3 pt-2">
          {documents.length > 1 && (
            <div className="flex items-center gap-2">
              <button type="button" className={button} disabled={index === 0} onClick={() => onOpen(documents[index - 1].id)} aria-label="Documento anterior"><ChevronLeft className="size-5" aria-hidden="true" /></button>
              <select className={inputClass} aria-label="Documento" value={doc.id} onChange={(e) => onOpen(e.target.value)}>
                {(["original", "gestio", "ficha"] as DocOrigin[]).map((o) => { const list = documents.filter((d) => d.origin === o); return list.length > 0 && <optgroup key={o} label={originNames[o]}>{list.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</optgroup>; })}
              </select>
              <button type="button" className={button} disabled={index === documents.length - 1} onClick={() => onOpen(documents[index + 1].id)} aria-label="Documento siguiente"><ChevronRight className="size-5" aria-hidden="true" /></button>
            </div>
          )}
          <p className="flex flex-wrap items-center gap-2 text-sm"><Badge tone={tones[doc.origin]}>{originNames[doc.origin]}</Badge><Badge>{doc.format === "foto" ? "Fotografía" : "PDF"}</Badge></p>
          {doc.notice && <p className="text-sm text-ink-700">{doc.notice}</p>}
        </div>
      )}
      <div ref={area} role="region" aria-label={`Páginas de ${doc.title}`} tabIndex={0} data-zoom={Math.round(zoom * 100)} className="min-h-0 flex-1 touch-pan-x touch-pan-y overflow-auto overscroll-contain p-3">
        <div className="mx-auto max-w-none shadow-card" style={{ width: `${zoom * 100}%` }}><Sheet page={doc.pages[page]} photo={doc.format === "foto"} label={`${doc.title}, página ${page + 1} de ${doc.pages.length}`} /></div>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 bg-white p-2 pb-[max(.5rem,env(safe-area-inset-bottom))]">
        {doc.pages.length > 1 && (
          <div className="flex items-center gap-1">
            <button type="button" className={button} disabled={page === 0} onClick={() => turn(page - 1)} aria-label="Página anterior"><ChevronLeft className="size-5" aria-hidden="true" /></button>
            <span className="px-1 text-sm font-semibold tabular-nums" role="status">Página {page + 1} de {doc.pages.length}</span>
            <button type="button" className={button} disabled={page === doc.pages.length - 1} onClick={() => turn(page + 1)} aria-label="Página siguiente"><ChevronRight className="size-5" aria-hidden="true" /></button>
          </div>
        )}
        <div className="flex items-center gap-1">
          <button type="button" className={button} disabled={zoom <= 1} onClick={() => zoomTo(zoom - 0.5)} aria-label="Alejar"><ZoomOut className="size-5" aria-hidden="true" /></button>
          <button type="button" className={button} disabled={zoom >= 5} onClick={() => zoomTo(zoom + 0.5)} aria-label="Acercar"><ZoomIn className="size-5" aria-hidden="true" /></button>
        </div>
        {download && <button type="button" className={button} onClick={() => save(doc)} aria-label="Descargar"><Download className="size-5" aria-hidden="true" /></button>}
      </div>
    </div>
  );
}
