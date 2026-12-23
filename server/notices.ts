import type { Notice } from "../shared/listing";
import { rows } from "./db";
import { REVIEW_OPEN } from "./stock";

/** O que pede a atenção da pessoa, calculado na hora: resolveu, some. Mensagens novas têm contador próprio. */
export const noticesFor = (userId: string) => rows<Notice>(
  `SELECT * FROM (
     SELECT d.id AS "conversationId", l.title AS "listingTitle", o.name AS other, d.rent_units AS units, l.quantity, d.rent_from::text AS "rentFrom", d.rent_to::text AS "rentTo",
       CASE WHEN d.deal_at IS NULL AND d.deal_by <> $1 THEN 'confirm'
            WHEN d.deal_notice = $1 AND d.deal_at IS NOT NULL THEN 'confirmed'
            WHEN d.deal_notice = $1 AND d.deal_by IS NULL THEN 'declined'
            WHEN ${REVIEW_OPEN} AND NOT EXISTS (SELECT 1 FROM reviews v WHERE v.conversation_id = d.id AND v.author_id = $1) THEN 'review' END AS kind
     FROM conversations d JOIN listings l ON l.id = d.listing_id JOIN users o ON o.id = CASE WHEN d.owner_id = $1 THEN d.renter_id ELSE d.owner_id END
     WHERE d.owner_id = $1 OR d.renter_id = $1) n
   WHERE kind IS NOT NULL ORDER BY kind <> 'confirm', "conversationId" DESC LIMIT 30`, [userId]);
