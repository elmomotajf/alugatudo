import { z } from "zod";
import { cleanDocument, isCnpj, isCpf } from "./document";

export const ACCOUNT_TYPES = [
  { id: "pf", label: "Pessoa física", badge: "Particular" },
  { id: "pj", label: "Empresa", badge: "Empresa" },
] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number]["id"];
export const accountBadge = (t: AccountType) => (t === "pj" ? "Empresa" : "Particular");

export const newPassword = z.string().min(8, "Use pelo menos 8 caracteres").max(200);
const login = {
  email: z.string().trim().toLowerCase().pipe(z.email("E-mail inválido").max(200)),
  password: newPassword,
  terms: z.literal(true, "Para criar a conta, é preciso concordar com os termos"),
};
export const displayName = z.string().trim().min(2, "Informe pelo menos 2 letras").max(80);

export const registerInput = z.discriminatedUnion("accountType", [
  z.object({ accountType: z.literal("pf"), ...login, name: displayName, document: z.string().transform(cleanDocument).refine(isCpf, "CPF inválido") }),
  z.object({
    accountType: z.literal("pj"), ...login,
    legalName: z.string().trim().min(2, "Informe a razão social").max(150),
    // Sem nome fantasia, o público vê a razão social.
    tradeName: z.union([z.literal(""), displayName]),
    document: z.string().transform(cleanDocument).refine(isCnpj, "CNPJ inválido"),
  }),
]);
export type RegisterInput = z.input<typeof registerInput>;
