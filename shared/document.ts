/** CPF e CNPJ: limpeza, dígitos verificadores e exibição. */
export const cleanDocument = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "");

export function isCpf(d: string): boolean {
  if (!/^\d{11}$/.test(d) || /^(\d)\1+$/.test(d)) return false;
  return [9, 10].every(size => {
    const sum = [...d.slice(0, size)].reduce((t, c, i) => t + Number(c) * (size + 1 - i), 0);
    return ((sum * 10) % 11) % 10 === Number(d[size]);
  });
}

/** Desde julho de 2026 os 12 primeiros caracteres do CNPJ podem ter letras; cada um vale código ASCII − 48. */
export function isCnpj(d: string): boolean {
  if (!/^[A-Z0-9]{12}\d{2}$/.test(d) || /^(.)\1+$/.test(d)) return false;
  return [12, 13].every(size => {
    const sum = [...d.slice(0, size)].reduce((t, c, i) => t + (c.charCodeAt(0) - 48) * (((size - i - 1) % 8) + 2), 0);
    const rest = sum % 11;
    return (rest < 2 ? 0 : 11 - rest) === Number(d[size]);
  });
}

const join = (parts: string[], separators: string[]) =>
  parts.reduce((out, p, i) => (p ? out + (i ? separators[i - 1] : "") + p : out), "");
/** Formata enquanto se digita. */
export const formatCpf = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return join([d.slice(0, 3), d.slice(3, 6), d.slice(6, 9), d.slice(9)], [".", ".", "-"]);
};
export const formatCnpj = (v: string) => {
  const d = cleanDocument(v).slice(0, 14);
  return join([d.slice(0, 2), d.slice(2, 5), d.slice(5, 8), d.slice(8, 12), d.slice(12)], [".", ".", "/", "-"]);
};
export const maskCpf = (d: string) => `***.***.${d.slice(6, 9)}-**`;
