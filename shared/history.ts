import { z } from "zod";

const day = z.iso.date("Escolha a data");
/** Período combinado do aluguel, com o dia da devolução incluído, e quantas unidades vão. */
export const rentalPeriod = z.object({ from: day, to: day, units: z.number().int("Use um número inteiro").min(1, "Informe ao menos 1").max(100_000).default(1) })
  .refine(p => p.to >= p.from, { path: ["to"], message: "A devolução não pode ser antes da retirada" })
  .refine(p => Number(p.to.slice(0, 4)) - Number(p.from.slice(0, 4)) <= 10, { path: ["to"], message: "Confira o ano da devolução" });

export type ListingChange = { field: string; label: string; from: string | null; to: string | null; /** O texto existe, mas quem está vendo não tem acesso a ele. */ hidden?: boolean };
export type ListingEvent = {
  id: number; listingId: number; title: string; action: "created" | "edited" | "paused" | "resumed" | "deleted"; changes: ListingChange[]; createdAt: string;
};
