import { z } from "zod";

export const REPORT_REASONS = [
  { id: "golpe", label: "Golpe ou pedido suspeito de dinheiro" },
  { id: "falso", label: "Anúncio falso ou enganoso" },
  { id: "proibido", label: "Item ou serviço proibido" },
  { id: "ofensivo", label: "Ofensa, assédio ou discriminação" },
  { id: "copia", label: "Usa minhas fotos ou meus dados" },
  { id: "outro", label: "Outro motivo" },
] as const;
type ReasonId = (typeof REPORT_REASONS)[number]["id"];
export const reasonLabel = (id: string) => REPORT_REASONS.find(r => r.id === id)?.label ?? id;

const id = z.number().int().positive().max(2_147_483_647);
export const reportInput = z.object({
  listingId: id.optional(), conversationId: id.optional(), reviewId: id.optional(), userId: z.uuid().optional(),
  reason: z.enum(REPORT_REASONS.map(r => r.id) as [ReasonId, ...ReasonId[]], "Escolha um motivo"),
  details: z.string().trim().max(1000, "Use até 1000 caracteres"),
}).refine(r => [r.listingId, r.conversationId, r.reviewId, r.userId].filter(x => x !== undefined).length === 1, "Denuncie uma coisa por vez")
  .refine(r => r.reason !== "outro" || r.details.length >= 10, { path: ["details"], message: "Conte o que aconteceu, em pelo menos 10 letras" });

const note = z.string().trim().min(10, "Explique em pelo menos 10 letras").max(500, "Use até 500 caracteres");
export const resolveInput = z.discriminatedUnion("action", [
  z.object({ action: z.literal("dismiss") }),
  z.object({ action: z.literal("remove_review") }),
  z.object({ action: z.literal("remove_listing"), note }),
  z.object({ action: z.literal("suspend_user"), note }),
]);

export type Report = {
  id: number; kind: "listing" | "conversation" | "review" | "profile"; reviewId: number | null; reason: string; details: string; evidence: string; createdAt: string;
  outcome: "dismissed" | "listing_removed" | "review_removed" | "user_suspended" | null; resolvedAt: string | null; resolvedBy: string | null;
  reporterName: string | null;
  reportedId: string | null; reportedName: string | null; reportedSuspended: boolean;
  /** Denúncias já recebidas contra a mesma pessoa, fora esta. */
  otherReports: number;
  listingId: number | null; listingTitle: string | null; listingStatus: "active" | "paused" | "removed" | null;
};
