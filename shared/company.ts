/** Quem opera a plataforma. Preencha tudo antes de abrir ao público: as páginas legais avisam enquanto faltar algo. */
export const COMPANY = {
  legalName: "Elmo Mota",
  /** CPF parcialmente oculto, para reduzir risco de fraude: nunca publique o número inteiro. Ao abrir empresa, troque por "CNPJ 00.000.000/0001-00". */
  taxId: "CPF ***.971.696-**",
  address: "Rua Guimarães Rosa, 101, CEP 36085-400, Juiz de Fora/MG",
  /** Encarregado pelos dados pessoais (LGPD, art. 41). */
  privacyOfficer: "Elmo Mota",
  privacyEmail: "contato@mapahospede.com.br",
  securityEmail: "contato@mapahospede.com.br",
  hosting: "Vercel e Supabase",
};
/** Data mostrada nas páginas e versão gravada em cada cadastro. Mude as duas junto com o texto; no mesmo dia, só o número da versão. */
export const POLICIES_DATE = "23 de dezembro de 2026";
export const POLICIES_VERSION = `${POLICIES_DATE}, versão 3`;

const LABELS: Record<keyof typeof COMPANY, string> = {
  legalName: "nome do responsável", taxId: "CPF ou CNPJ", address: "endereço", privacyOfficer: "nome do encarregado",
  privacyEmail: "e-mail de privacidade", securityEmail: "e-mail de segurança", hosting: "hospedagem",
};
export const company = (key: keyof typeof COMPANY) => COMPANY[key] || `[${LABELS[key]}]`;
export const missingCompanyData = () => (Object.keys(COMPANY) as (keyof typeof COMPANY)[]).filter(k => !COMPANY[k]).map(k => LABELS[k]);
