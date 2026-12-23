/** Cantidad con su palabra: «1 cambio», «2 cambios». Evita textos como «1 cambio(s)». */
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** Solo la palabra que corresponde a la cantidad. */
export const word = (n: number, one: string, many = `${one}s`) => (n === 1 ? one : many);
