import data from "./data/regions.json";

export type Region = { id: string; uf: string; ddd: string; name: string; slug: string };
export const REGIONS: Region[] = data;

export const STATES = [
  ["ac", "Acre"], ["al", "Alagoas"], ["ap", "Amapá"], ["am", "Amazonas"], ["ba", "Bahia"],
  ["ce", "Ceará"], ["df", "Distrito Federal"], ["es", "Espírito Santo"], ["go", "Goiás"],
  ["ma", "Maranhão"], ["mt", "Mato Grosso"], ["ms", "Mato Grosso do Sul"], ["mg", "Minas Gerais"],
  ["pa", "Pará"], ["pb", "Paraíba"], ["pr", "Paraná"], ["pe", "Pernambuco"], ["pi", "Piauí"],
  ["rj", "Rio de Janeiro"], ["rn", "Rio Grande do Norte"], ["rs", "Rio Grande do Sul"],
  ["ro", "Rondônia"], ["rr", "Roraima"], ["sc", "Santa Catarina"], ["sp", "São Paulo"],
  ["se", "Sergipe"], ["to", "Tocantins"],
].map(([uf, name]) => ({ uf: uf!, name: name! }));

export const stateName = (uf: string) => STATES.find(s => s.uf === uf)?.name ?? uf.toUpperCase();
export const regionById = (id: string) => REGIONS.find(r => r.id === id);
export const regionsOf = (uf: string) => REGIONS.filter(r => r.uf === uf);

/** Zonas das capitais em que o bairro sozinho não basta para se orientar. Chave: código IBGE. */
export const ZONES: Record<number, string[]> = {
  3550308: ["Centro", "Zona Norte", "Zona Sul", "Zona Leste", "Zona Oeste"],
  3304557: ["Centro", "Zona Norte", "Zona Sul", "Zona Oeste"],
  3106200: ["Barreiro", "Centro-Sul", "Leste", "Nordeste", "Noroeste", "Norte", "Oeste", "Pampulha", "Venda Nova"],
  4314902: ["Centro", "Zona Norte", "Zona Sul", "Zona Leste", "Extremo Sul"],
};
