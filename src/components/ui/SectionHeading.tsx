type SectionHeadingProps = {
  eyebrow: string;
  title: string;
  description?: string;
  align?: "left" | "center";
};

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-sm font-bold tracking-[0.12em] text-brand-600 uppercase">{children}</p>;
}

export function SectionHeading({ eyebrow, title, description, align = "center" }: SectionHeadingProps) {
  return (
    <div className={align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-2xl"}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="mt-3 text-3xl leading-tight font-extrabold tracking-[-0.03em] text-balance sm:text-[2.75rem]">
        {title}
      </h2>
      {description && <p className="mt-4 text-lg leading-relaxed text-pretty text-ink-500">{description}</p>}
    </div>
  );
}
