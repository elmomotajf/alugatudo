import { z } from "zod";
import { cleanDocument, isCnpj, isCpf } from "./document";

export const ACCOUNT_TYPES = [
  { id: "pf", label: "Pessoa física", badge: "Particular" },
  { id: "pj", label: "Empresa", badge: "Empresa" },
] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number]["id"];
export const accountBadge = (t: AccountType) => (t === "pj" ? "Empresa" : "Particular");

export const PASSWORD_MIN = 10;
export const PASSWORD_HINT = `Pelo menos ${PASSWORD_MIN} caracteres. Uma frase curta funciona bem.`;
/** Bases das senhas mais testadas por robôs no Brasil. "Flamengo2026!" e "s3nh4123" caem aqui, não só a palavra pura. */
const COMMON = new Set(("senha senhas minhasenha mudar mudarsenha trocarsenha password passw pass admin administrador root user usuario teste qwerty qwertyuiop asdfgh "
  + "asdfghjkl zxcvbn zxcvbnm abc abcd abcdef abcdefg abcdefgh iloveyou welcome letmein dragon monkey master login acesso brasil deus jesus jesuscristo deusefiel "
  + "teamo euteamo amor familia felicidade princesa estrela saudade flamengo corinthians palmeiras saopaulo santos vasco gremio cruzeiro internacional "
  + "botafogo fluminense atletico bahia alugatudo aluguel").split(" "));
export function weakPassword(password: string): string | null {
  const p = password.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/^[\d\s./-]+$/.test(p)) return "Não use só números: CPF, telefone e datas são os primeiros testes de um invasor";
  if (new Set(p).size < 5) return "Use caracteres mais variados";
  const plain = (s: string) => s.replace(/[@4310$57]/g, c => ({ "@": "a", 4: "a", 3: "e", 1: "i", 0: "o", $: "s", 5: "s", 7: "t" })[c]!).replace(/[^a-z]/g, "");
  // Tira números e símbolos do fim, um a um: em "s3nh4123" o 4 é letra e o 123 é enfeite.
  for (let head = p; head; head = head.slice(0, -1)) {
    if (COMMON.has(plain(head)) || COMMON.has(head.replace(/[^a-z]/g, ""))) return "Esta senha é muito comum. Tente uma frase curta, com três ou quatro palavras";
    if (/[a-z]$/.test(head)) break;
  }
  return null;
}
export const newPassword = z.string().min(PASSWORD_MIN, `Use pelo menos ${PASSWORD_MIN} caracteres`).max(200)
  .check(ctx => { const message = weakPassword(ctx.value); if (message) ctx.issues.push({ code: "custom", message, input: ctx.value }); });
const login = {
  email: z.string().trim().toLowerCase().pipe(z.email("E-mail inválido").max(200)),
  password: newPassword,
  terms: z.literal(true, "Para criar a conta, é preciso concordar com os termos"),
};
export const displayName = z.string().trim().min(2, "Informe pelo menos 2 letras").max(80);

const PARTICLES = new Set(["de", "da", "do", "das", "dos", "e"]);
/** Nome de pessoa com iniciais maiúsculas: "MARIA DA SILVA" e "maria da silva" viram "Maria da Silva". Empresa fica como digitou. */
export function personName(name: string): string {
  const words = name.trim().split(/\s+/), shouting = name === name.toLocaleUpperCase("pt-BR");
  return words.map((w, i) => {
    const lower = w.toLocaleLowerCase("pt-BR");
    if (i && PARTICLES.has(lower)) return lower;
    // Quem escreveu "McDonald" fica assim; só desfaz o nome todo em maiúsculas.
    return (shouting ? lower : w).replace(/(^|[-'’])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toLocaleUpperCase("pt-BR"));
  }).join(" ");
}

export const registerInput = z.discriminatedUnion("accountType", [
  z.object({ accountType: z.literal("pf"), ...login, name: displayName.transform(personName), document: z.string().transform(cleanDocument).refine(isCpf, "CPF inválido") }),
  z.object({
    accountType: z.literal("pj"), ...login,
    legalName: z.string().trim().min(2, "Informe a razão social").max(150),
    // Sem nome fantasia, o público vê a razão social.
    tradeName: z.union([z.literal(""), displayName]),
    document: z.string().transform(cleanDocument).refine(isCnpj, "CNPJ inválido"),
  }),
]);
export type RegisterInput = z.input<typeof registerInput>;
