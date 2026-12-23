import { CircleSlash } from "lucide-react";
import { coverage } from "@/features/catalog/coverage";
import type { Answers } from "@/features/help/recommend";

/** Lo que la empresa ha dicho que necesita y todavía no existe. */
export function Gaps({ answers }: { answers: Answers }) {
  const missing = coverage(answers);
  if (!missing.length) return null;
  return (
    <section aria-labelledby="sin-cubrir" className="rounded-2xl bg-amber-50 p-4 text-amber-900" data-sin-cubrir={missing.length}>
      <h2 id="sin-cubrir" className="flex items-center gap-2 font-extrabold"><CircleSlash className="size-5 shrink-0" aria-hidden="true" /> Lo que Gestio aún no hace por ti</h2>
      <ul className="mt-1 space-y-2 text-sm">{missing.map((g) => <li key={g.id} data-hueco={g.id}><b>{g.need}.</b> {g.now}{g.planned && ` «${g.planned}» está prevista, sin fecha.`}</li>)}</ul>
    </section>
  );
}
