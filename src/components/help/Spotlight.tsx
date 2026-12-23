"use client";

import { useEffect, useRef } from "react";

/** Marco que sigue al elemento resaltado. No intercepta pulsaciones: se puede usar lo que hay debajo. */
export function Spotlight({ target, dim = true }: { target: () => HTMLElement | undefined; dim?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const find = useRef(target);
  find.current = target;
  useEffect(() => {
    let frame = 0;
    const follow = () => {
      const box = find.current()?.getBoundingClientRect();
      const style = ref.current?.style;
      if (style) {
        style.opacity = box ? "1" : "0";
        if (box) {
          style.transform = `translate(${box.left - 6}px, ${box.top - 6}px)`;
          style.width = `${box.width + 12}px`;
          style.height = `${box.height + 12}px`;
        }
      }
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, []);
  return <div ref={ref} aria-hidden="true" data-help="foco" className="pointer-events-none fixed top-0 left-0 z-40 rounded-2xl border-3 border-brand-600"
    style={{ boxShadow: dim ? "0 0 0 200vmax rgb(5 11 46 / 0.45)" : "0 0 0 6px rgb(0 42 251 / 0.25)" }} />;
}
