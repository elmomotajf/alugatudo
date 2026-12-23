import { z } from "zod";
import type { AccountType } from "./account";
import { noContact } from "./contact-filter";

/** Como uma pessoa aparece para as outras. */
export type Person = {
  id: string; name: string; since: string; accountType: AccountType; photo: string | null;
  /** Identidade conferida pela moderação. */
  verified: boolean;
  rating: number | null; reviews: number;
};
export type Review = { id: number; rating: number; comment: string; listingTitle: string; asOwner: boolean; createdAt: string; authorId: string | null; authorName: string | null; mine: boolean };
export type Profile = Person & { bio: string | null; emailVerified: boolean; listings: number; mine: boolean; list: Review[] };

export type IdentityStatus = "draft" | "pending" | "approved" | "rejected";
export const IDENTITY_PARTS = ["document", "selfie"] as const;
export type IdentityPart = (typeof IDENTITY_PARTS)[number];
/** O que o moderador vê para comparar com as fotos. */
export type IdentityRequest = { userId: string; name: string; legalName: string | null; accountType: AccountType; document: string; sentAt: string };

export const bioSchema = z.string().trim().max(500, "Use até 500 caracteres").refine(...noContact).transform(s => s || null);
export const reviewInput = z.object({
  rating: z.number("Escolha de 1 a 5 estrelas").int().min(1, "Escolha de 1 a 5 estrelas").max(5),
  comment: z.string().trim().max(500, "Use até 500 caracteres").refine(...noContact),
});
export const identityDecision = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve") }),
  z.object({ action: z.literal("reject"), note: z.string().trim().min(10, "Explique em pelo menos 10 letras").max(300, "Use até 300 caracteres") }),
]);
