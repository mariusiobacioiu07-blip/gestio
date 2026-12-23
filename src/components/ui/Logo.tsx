type LogoProps = { className?: string };

/** Marca Gestio: "G" construida sobre un hexágono, más el nombre. SVG propio. */
export function LogoMark({ className }: LogoProps) {
  return (
    <svg viewBox="0 0 280 324" className={className} aria-hidden="true" focusable="false">
      <path
        fill="#002afb"
        d="M138 0 243 61 191 100 163 86 133 85 68 123V200L136 248 206 203 143 153 280 151V253L140 324 0 240V90Z"
      />
      <path fill="#001fc4" opacity=".45" d="M138 0V85L68 123 0 90ZM280 253 206 203 140 248V324Z" />
    </svg>
  );
}

export function Logo({ className = "" }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark className="h-9 w-auto sm:h-11 nav:h-[3.25rem]" />
      <span className="text-[1.65rem] leading-none font-extrabold tracking-[-0.03em] sm:text-3xl min-[90rem]:text-[2.7rem] nav:text-[2.3rem]">
        Gestio
      </span>
    </span>
  );
}
