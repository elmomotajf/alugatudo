/** Quem opera a plataforma. Preencha tudo antes de abrir ao público: as páginas legais avisam enquanto faltar algo. */
export const COMPANY = {
  legalName: "",
  cnpj: "",
  address: "",
  /** Encarregado pelos dados pessoais (LGPD, art. 41). */
  privacyOfficer: "",
  privacyEmail: "",
  securityEmail: "",
  hosting: "",
};
/** Data da versão em vigor. Mude junto com o texto. */
export const POLICIES_DATE = "23 de dezembro de 2026";

const LABELS: Record<keyof typeof COMPANY, string> = {
  legalName: "razão social", cnpj: "CNPJ", address: "endereço", privacyOfficer: "nome do encarregado",
  privacyEmail: "e-mail de privacidade", securityEmail: "e-mail de segurança", hosting: "hospedagem",
};
export const company = (key: keyof typeof COMPANY) => COMPANY[key] || `[${LABELS[key]}]`;
export const missingCompanyData = () => (Object.keys(COMPANY) as (keyof typeof COMPANY)[]).filter(k => !COMPANY[k]).map(k => LABELS[k]);
