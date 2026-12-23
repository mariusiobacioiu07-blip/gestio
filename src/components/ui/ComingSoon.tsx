"use client";

import { Clock3, X } from "lucide-react";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import { buttonClass } from "./Button";

export type Notice = {
  title: string;
  message: string;
  /** Enlace secundario opcional dentro del aviso. */
  link?: { href: string; label: string };
};

const ComingSoonContext = createContext<((notice: Notice) => void) | null>(null);

/** Un único diálogo para todas las acciones que aún no están desarrolladas. */
export function ComingSoonProvider({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const open = useCallback((next: Notice) => {
    setNotice(next);
    ref.current?.showModal();
  }, []);

  const close = () => ref.current?.close();

  return (
    <ComingSoonContext.Provider value={open}>
      {children}
      <dialog
        ref={ref}
        aria-labelledby="coming-soon-title"
        aria-describedby="coming-soon-message"
        onClick={(event) => event.target === event.currentTarget && close()}
        className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-3xl bg-white p-0 text-ink-900 shadow-float"
      >
        <div className="relative p-7 sm:p-9">
          <button
            type="button"
            onClick={close}
            aria-label="Cerrar aviso"
            className="absolute top-4 right-4 grid size-11 place-items-center rounded-full text-ink-500 hover:bg-mist hover:text-ink-900"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
          <p className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-600">
            <Clock3 className="size-4" aria-hidden="true" />
            En preparación
          </p>
          <h2 id="coming-soon-title" className="mt-4 text-2xl font-bold tracking-tight">
            {notice?.title}
          </h2>
          <p id="coming-soon-message" className="mt-3 leading-relaxed text-ink-500">
            {notice?.message}
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <button type="button" onClick={close} className={buttonClass("primary", "md")}>
              Entendido
            </button>
            {notice?.link && (
              <a href={notice.link.href} onClick={close} className={buttonClass("soft", "md")}>
                {notice.link.label}
              </a>
            )}
          </div>
        </div>
      </dialog>
    </ComingSoonContext.Provider>
  );
}

export function useComingSoon() {
  const open = useContext(ComingSoonContext);
  if (!open) throw new Error("useComingSoon requiere <ComingSoonProvider>");
  return open;
}

/** Botón que abre el aviso. Se puede usar desde componentes de servidor. */
export function ComingSoonButton({
  notice,
  className,
  children,
}: {
  notice: Notice;
  className?: string;
  children: React.ReactNode;
}) {
  const open = useComingSoon();

  return (
    <button type="button" aria-haspopup="dialog" onClick={() => open(notice)} className={className}>
      {children}
    </button>
  );
}
