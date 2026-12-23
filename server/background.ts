import { waitUntil } from "@vercel/functions";

/** Trabalho que termina depois da resposta. Na Vercel, sem isto, a função congela e o trabalho se perde. */
export function background(name: string, work: Promise<unknown>) {
  waitUntil(work.catch((err: unknown) => console.error(`${name}:`, err)));
}
