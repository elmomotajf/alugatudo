import { cleanDocument, isCnpj, isCpf } from "./document";

const DIGITS: Record<string, string> = { zero: "0", um: "1", uma: "1", dois: "2", duas: "2", tres: "3", quatro: "4", cinco: "5", seis: "6", meia: "6", sete: "7", oito: "8", nove: "9" };
const WORD = Object.keys(DIGITS).join("|");
/** O que as pessoas põem entre os números para disfarçar. Vírgula e "x" ficam de fora: são preço e medida. */
const SEP = "[\\s().\\-_/*|+~•·]{0,4}";

/** Desfaz os disfarces: letras largas, emoji de número, caracteres invisíveis, acentos e a letra "o" no lugar do zero. */
const plain = (text: string) => text.normalize("NFKC").replace(/[\u200B-\u200F\u2060\uFE0F\u20E3\u00AD]/g, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/(?<=\d)o(?=[\do\s.-]*\d)/g, "0");

function hasPhone(text: string): boolean {
  // DDD e nove dígitos, com qualquer separação: (11) 98888-7777, 11.9.8888.7777, +55 11 9 8 8 8 8 7 7 7 7.
  for (const [run] of text.matchAll(new RegExp(`(?<![\\d,])\\+?\\d(?:${SEP}\\d){9,14}(?![\\d,])`, "g"))) {
    const n = run.replace(/\D/g, "").replace(/^0+/, "");
    if (/^(55)?[1-9][1-9]9\d{8}$/.test(n)) return true;
  }
  const S = "[\\s.\\-_*/|]{0,2}";
  // Celular sem DDD e fixo com DDD, no formato em que se escreve telefone.
  if (new RegExp(`(?<![\\d,.])9${S}\\d{4}${S}\\d{4}(?![\\d,])`).test(text)) return true;
  if (new RegExp(`(?<![\\d,.])\\(?[1-9][1-9]\\)?${S}[2-5]\\d{3}${S}\\d{4}(?![\\d,])`).test(text)) return true;
  for (const m of text.matchAll(/(?<![\d,.-])([2-5]\d{3})-(\d{4})(?![\d,-])/g)) {
    const year = (v: string) => /^20\d\d$/.test(v), round = (v: string) => v.endsWith("00");
    // "2019-2023" é período e "3000-4000 W" é faixa, não telefone.
    if (!(year(m[1]!) && year(m[2]!)) && !(round(m[1]!) && round(m[2]!))) return true;
  }
  // Um a um ou por extenso: "9 8 8 8 8 7 7 7 7", "nove oito oito meia...".
  return new RegExp(`(?<![\\w,])(?:(?:\\d|${WORD})[\\s,.\\-_/*|e]{1,4}){7,}(?:\\d|${WORD})(?!\\w)`).test(text);
}

function hasDocument(text: string): boolean {
  for (const [run] of text.matchAll(/(?<!\d)\d{2,3}[.\s]?\d{3}[.\s]?\d{3}[-/\s]?\d{2}(?:\d{2}-?\d{2})?(?!\d)/g)) {
    const n = cleanDocument(run);
    if (isCpf(n) || isCnpj(n)) return true;
  }
  return false;
}

/** Regra pronta para os campos que todo mundo vê. */
export const noContact = [(text: string) => !contactProblem(text), { error: (issue: { input?: unknown }) => contactProblem(String(issue.input)) ?? undefined }] as const;

/** Diz o que precisa sair de um texto público, ou nada se estiver tudo certo. */
export function contactProblem(input: string): string | null {
  const text = plain(input);
  if (/[\w.+-]+\s?(?:@|\(at\)|\[at\]|\barroba\b)\s?[\w-]+\s?(?:\.|\bponto\b)\s?(?:com|net|org|br)\b/.test(text)) return "Tire o e-mail deste texto";
  if (/\bchave\s*(?:do\s*|de\s*)?pix\b|\bpix\s*[:=]|\bmeu pix\b|\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/.test(text)) return "Tire a chave Pix deste texto";
  if (hasDocument(text)) return "Tire o CPF ou CNPJ deste texto";
  if (/https?:|\bwww\.|\bwa\.me\b|\bt\.me\b|\b[\w-]{2,}\.(?:com|net|org|app|site|online|link|me)(?:\.br)?\b(?!\w)/.test(text)) return "Tire o link deste texto";
  if (hasPhone(text)) return "Tire o telefone deste texto. O do anúncio aparece quando os dois confirmarem o aluguel";
  if (/(?:^|[\s:(])@[a-z0-9_.]{3,}/.test(text)) return "Tire o nome de rede social deste texto";
  return null;
}
