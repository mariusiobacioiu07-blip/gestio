/**
 * Norma de firmas de toda la aplicación, también para lo que venga después: una firma solo acredita lo que tenía
 * delante quien firmó. Si eso cambia, se avisa antes y se pide otra. Lo interno no la toca.
 *
 * Cada formulario dice, con `contents`, qué lee quien firma en cada hueco. Con eso basta: cualquier cambio que
 * altere ese texto anula la firma y cualquier otro la conserva, sin tener que recordarlo campo a campo.
 */

/** Lo que se enseña a quien firma. `who`: el nombre con el que firma, si se conoce ya. */
export type Content = { text: string[]; who?: string };
/** Una firma con la copia de lo que se leía en ese momento. */
export type Seal = Content & { image: string; /** La puso su autor en otro documento de la misma visita y la confirma para este. */ again?: boolean };
export type Seals = Record<string, Seal | undefined>;
export type Contents = Record<string, Content>;

const same = (a?: string, b?: string) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();
/** ¿Sigue diciendo lo que se firmó? Escribir después el nombre que faltaba lo completa; cambiarlo por otro, no. */
export const holds = (seal: Seal, now: Content) => seal.text.join("\n") === now.text.join("\n") && (!seal.who?.trim() || same(seal.who, now.who));
/** Firmas que dejan de valer con ese contenido. */
export const brokenBy = (seals: Seals, now: Contents): string[] => Object.keys(now).filter((id) => { const seal = seals[id]; return seal && !holds(seal, now[id]); });
export const without = (seals: Seals, ids: string[]): Seals => (ids.length ? Object.fromEntries(Object.entries(seals).filter(([id]) => !ids.includes(id))) : seals);
/** La firma, solo si acredita lo que hay ahora. */
export const validSeal = (seals: Seals, now: Contents, id: string): Seal | undefined => { const seal = seals[id]; return seal && now[id] && holds(seal, now[id]) ? seal : undefined; };
export const seal = (image: string, content: Content, again?: boolean): Seal => ({ image, text: [...content.text], ...(content.who?.trim() ? { who: content.who.trim() } : {}), ...(again ? { again } : {}) });
