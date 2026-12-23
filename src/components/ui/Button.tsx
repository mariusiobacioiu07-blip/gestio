const base =
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap " +
  "transition duration-200 ease-out active:scale-[0.98]";

const variants = {
  primary: "bg-brand-600 text-white hover:bg-brand-700 hover:shadow-lift",
  outline: "border-2 border-ink-900 bg-white text-ink-900 hover:border-brand-600 hover:text-brand-600",
  soft: "bg-brand-50 text-brand-600 hover:bg-brand-100",
} as const;

const sizes = {
  sm: "min-h-11 px-4 text-[0.95rem]",
  md: "min-h-13 px-6 text-base",
  lg: "min-h-14 px-7 text-lg nav:min-h-16 nav:px-9 nav:text-2xl",
} as const;

export function buttonClass(
  variant: keyof typeof variants = "primary",
  size: keyof typeof sizes = "md",
  extra = "",
) {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`;
}
