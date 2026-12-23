import { one, type Db } from "./db";
import { HttpError } from "./http";

const TODAY = "(now() AT TIME ZONE 'America/Sao_Paulo')::date";
/** Aluguel confirmado que ainda não terminou. Alias esperado: d (conversations). A unidade volta sozinha no dia seguinte ao da devolução. */
export const RENTED = "d.deal_at IS NOT NULL AND d.rent_to >= " + TODAY;
export const REVIEW_DAYS = 14;
/** Último dia do aluguel. Negócio antigo, sem datas, conta do dia em que foi confirmado. */
const END = "coalesce(d.rent_to, (d.deal_at AT TIME ZONE 'America/Sao_Paulo')::date)";
/** A avaliação abre no dia seguinte à devolução e fica aberta por 14 dias. */
export const REVIEW_OPEN = `(d.deal_at IS NOT NULL AND ${TODAY} > ${END} AND ${TODAY} <= ${END} + ${REVIEW_DAYS})`;
export const REVIEW_COLUMNS = `CASE WHEN ${REVIEW_OPEN} THEN 'open' WHEN ${TODAY} > ${END} THEN 'closed' ELSE 'wait' END AS "reviewState",
  (${END} + 1)::text AS "reviewFrom", (${END} + ${REVIEW_DAYS})::text AS "reviewUntil"`;
/** Até quando o anúncio não pode ser excluído: durante o aluguel e enquanto o cliente ainda pode avaliar, senão excluir livraria de uma nota ruim. */
export const HELD_UNTIL = `CASE WHEN ${RENTED} THEN d.rent_to + ${REVIEW_DAYS}
  WHEN ${REVIEW_OPEN} AND NOT EXISTS (SELECT 1 FROM reviews v WHERE v.conversation_id = d.id AND v.author_id = d.renter_id) THEN ${END} + ${REVIEW_DAYS} END`;
/** Unidades livres e, quando não sobra nenhuma, o aluguel que termina primeiro. Alias esperado: l (listings). */
export const STOCK_COLUMNS = `
  greatest(l.quantity - coalesce((SELECT sum(d.rent_units) FROM conversations d WHERE d.listing_id = l.id AND ${RENTED}), 0), 0)::int AS available,
  (SELECT json_build_object('from', d.rent_from, 'to', d.rent_to) FROM conversations d WHERE d.listing_id = l.id AND ${RENTED} ORDER BY d.rent_to, d.id LIMIT 1) AS "nextRental"`;

/** Só para quem propõe: confirmar no dia seguinte uma retirada combinada para ontem continua valendo. */
export async function requireFuture(db: Db, from: string) {
  if (await one(`SELECT 1 WHERE $1::date < ${TODAY}`, [from], db))
    throw new HttpError(400, "Confira os campos destacados.", { from: "A retirada começa a partir de hoje" });
}

/**
 * Trava o anúncio e confere se há unidades no período: dois aluguéis confirmados juntos não podem levar a mesma cadeira.
 * Pegar no dia em que outra pessoa devolve é permitido, assim como dois aluguéis por hora no mesmo dia.
 */
export async function requireStock(db: Db, listingId: number, conversationId: number, p: { from: string; to: string; units: number }) {
  const free = (await one<{ n: number }>(
    `SELECT l.quantity - coalesce((SELECT sum(d.rent_units) FROM conversations d WHERE d.listing_id = l.id AND d.id <> $2
       AND d.deal_at IS NOT NULL AND d.rent_from < $4 AND d.rent_to > $3), 0)::int AS n
     FROM listings l WHERE l.id = $1`, [listingId, conversationId, p.from, p.to], db))!.n;
  if (free >= p.units) return;
  const message = free > 0 ? `Nesse período só ${free === 1 ? "há 1 unidade livre" : `há ${free} unidades livres`}` : "Nesse período já está tudo alugado";
  throw new HttpError(409, `${message}. Escolha outras datas${free > 0 ? " ou menos unidades" : ""}.`);
}
