"use client";

import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { useComingSoon } from "@/components/ui/ComingSoon";
import { Logo } from "@/components/ui/Logo";
import { navigation, notices } from "@/content/site";

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const comingSoon = useComingSoon();
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setMenuOpen(false);
    const desktop = window.matchMedia("(min-width: 75rem)");
    const onResize = () => desktop.matches && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    desktop.addEventListener("change", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onResize);
    };
  }, [menuOpen]);

  const login = () => {
    setMenuOpen(false);
    comingSoon(notices.login);
  };

  return (
    <header
      className={`sticky top-0 z-40 border-b border-line bg-snow/92 backdrop-blur-md transition-shadow duration-300 ${
        scrolled || menuOpen ? "shadow-card" : ""
      }`}
    >
      <div className="container-page flex h-18 items-center justify-between gap-3 nav:h-[4.875rem]">
        <a href="/" aria-label="Gestio, ir al inicio" className="shrink-0 rounded-lg">
          <Logo />
        </a>

        <nav aria-label="Principal" className="hidden nav:block">
          <ul className="flex items-center font-semibold whitespace-nowrap">
            {navigation.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  aria-current={item.href === pathname ? "page" : undefined}
                  className="block rounded-lg px-2.5 py-2.5 text-base transition-colors hover:text-brand-600 aria-[current=page]:text-brand-600 min-[90rem]:px-4 min-[90rem]:text-lg"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={login}
            aria-haspopup="dialog"
            className="hidden rounded-lg px-3 py-2.5 font-semibold whitespace-nowrap hover:text-brand-600 nav:block min-[90rem]:text-lg"
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              comingSoon(notices.trial);
            }}
            aria-haspopup="dialog"
            className={buttonClass("primary", "sm", "max-[22.5rem]:hidden nav:min-h-13 nav:px-6 min-[90rem]:text-lg")}
          >
            Probar gratis
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            aria-expanded={menuOpen}
            aria-controls="menu-movil"
            aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
            className="grid size-11 place-items-center rounded-xl hover:bg-mist nav:hidden"
          >
            {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
      </div>

      <nav
        id="menu-movil"
        aria-label="Menú móvil"
        hidden={!menuOpen}
        className="enter max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-t border-line bg-snow nav:hidden"
      >
        <ul className="container-page py-3">
          {navigation.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                onClick={() => setMenuOpen(false)}
                aria-current={item.href === pathname ? "page" : undefined}
                className="block rounded-lg py-3 text-lg font-semibold hover:text-brand-600 aria-[current=page]:text-brand-600"
              >
                {item.label}
              </a>
            </li>
          ))}
          <li className="mt-2 flex flex-col gap-3 border-t border-line pt-4 pb-2">
            <button type="button" onClick={login} aria-haspopup="dialog" className={buttonClass("outline", "md")}>
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                comingSoon(notices.trial);
              }}
              aria-haspopup="dialog"
              className={buttonClass("primary", "md")}
            >
              Probar gratis
            </button>
          </li>
        </ul>
      </nav>
    </header>
  );
}
