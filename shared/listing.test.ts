import { describe, expect, it } from "vitest";
import cities from "../server/data/cities.json";
import { CATEGORIES } from "./categories";
import { estimate, listingInput, listingPath, mainPrice, monthlyTotal, phoneSchema, searchParams } from "./listing";
import { REGIONS, STATES, ZONES } from "./regions";

const none = { priceHour: null, priceDay: null, priceWeek: null, priceMonth: null };
const valid = {
  ...none, category: "veiculos", subcategory: "carros", title: "Fiat Argo 2023", description: "Carro revisado com ar-condicionado.",
  attrs: { marca: "Fiat", modelo: "Argo", cambio: "Manual" }, quantity: 1, priceDay: 14000, deposit: null, delivery: false,
  cep: "36010-000", cityId: 3136702, zone: null, neighborhood: "Centro", phone: "(32) 99999-0000", images: [],
};
const errors = (v: object) => (listingInput.safeParse({ ...valid, ...v }).error?.issues ?? []).map(i => i.path.join("."));

describe("estimativa por dias", () => {
  const l = { ...none, priceDay: 100, priceWeek: 500, priceMonth: 1500 };
  it("combina pacotes pelo menor custo", () => {
    expect(estimate(l, 1)).toBe(100);
    expect(estimate(l, 6)).toBe(500); // semana sai mais barata que 6 diárias
    expect(estimate(l, 9)).toBe(700);
    expect(estimate(l, 30)).toBe(1500);
    expect(estimate(l, 38)).toBe(2100);
  });
  it("funciona sem diária e devolve nulo quando só há preço por hora", () => {
    expect(estimate({ ...none, priceWeek: 500 }, 8)).toBe(1000);
    expect(estimate({ ...none, priceHour: 50 }, 2)).toBeNull();
    expect(estimate(l, 0)).toBeNull();
  });
});

describe("anúncio", () => {
  it("aceita um anúncio válido e limpa CEP e telefone", () => {
    expect(listingInput.parse(valid)).toMatchObject({ cep: "36010000", phone: "32999990000" });
    expect(listingInput.parse({ ...valid, phone: "" }).phone).toBeNull();
  });
  it("aponta o campo errado", () => {
    expect(errors({ priceDay: null })).toEqual(["priceDay"]);
    expect(errors({ attrs: {} })).toEqual(["attrs.marca", "attrs.modelo"]);
    expect(errors({ attrs: { marca: "Fiat", modelo: "X", cambio: "Voador" } })).toEqual(["attrs.cambio"]);
    expect(errors({ attrs: { marca: "Fiat", modelo: "X", hack: "1" } })).toEqual(["attrs.hack"]);
    expect(errors({ attrs: { marca: ["Fiat"], modelo: "X", opcionais: "GPS" } })).toEqual(["attrs.marca", "attrs.opcionais"]);
    expect(errors({ attrs: { marca: "Fiat", modelo: "X", opcionais: ["GPS", "Turbo"] } })).toEqual(["attrs.opcionais"]);
    expect(errors({ attrs: { marca: "Fiat", modelo: "X", opcionais: ["GPS", "Som"] } })).toEqual([]);
    expect(errors({ condoFee: 100 })).toEqual(["condoFee"]);
    expect(errors({ zone: "Zona Sul" })).toEqual(["zone"]);
    expect(errors({ subcategory: "drones" })).toEqual(["subcategory"]);
    expect(errors({ cityId: undefined })).toEqual(["cityId"]);
    // Erro de campo não pode esconder os erros de regra.
    expect(errors({ title: "", cityId: undefined, priceDay: null, attrs: {} })).toEqual(["title", "cityId", "priceDay", "attrs.marca", "attrs.modelo"]);
  });
  it("valida telefone brasileiro", () => {
    for (const ok of ["(11) 98888-7777", "3232151234"]) expect(phoneSchema.safeParse(ok).success).toBe(true);
    for (const bad of ["99999", "01999998888", "32899998888"]) expect(phoneSchema.safeParse(bad).success).toBe(false);
  });
  it("soma condomínio e IPTU só ao aluguel mensal", () => {
    expect(monthlyTotal({ priceMonth: 1000, condoFee: 200, iptu: null })).toBe(1200);
    expect(monthlyTotal({ priceMonth: 1000, condoFee: null, iptu: null })).toBeNull();
    expect(monthlyTotal({ priceMonth: null, condoFee: 200, iptu: 10 })).toBeNull();
  });
  it("monta endereço e preço principal", () => {
    expect(listingPath({ id: 7, title: "Caminhão ¾ — ótimo!" })).toBe("/anuncio/caminhao-otimo-7");
    expect(mainPrice({ ...none, priceDay: 10, priceMonth: 99 }, "mes")).toEqual({ cents: 99, label: "mês" });
    expect(mainPrice({ ...none, priceWeek: 5 }, "mes")).toEqual({ cents: 5, label: "semana" });
  });
});

it("parâmetro de busca inválido é ignorado", () => {
  expect(searchParams.parse({ pagina: "-1", cidade: "abc", periodo: "ano", min: "", q: "carro" })).toEqual({ q: "carro" });
});

describe("dados de localização e categorias", () => {
  it("cobre os 27 estados, todas as regiões e os 5.571 municípios", () => {
    expect(STATES).toHaveLength(27);
    expect(new Set(REGIONS.map(r => r.uf))).toEqual(new Set(STATES.map(s => s.uf)));
    expect(new Set(cities.map(c => c[0])).size).toBe(5571);
    expect(new Set(cities.map(c => c[2]))).toEqual(new Set(REGIONS.map(r => r.id)));
  });
  it.each([["Campinas", "sp-19"], ["Juiz de Fora", "mg-32"], ["Santos", "sp-13"], ["Luziânia", "go-61"], ["Ponta Grossa", "pr-42"], ["Sinop", "mt-66"]])(
    "%s fica em %s", (name, region) => expect(cities.some(c => c[1] === name && c[2] === region)).toBe(true));
  it("zonas apontam para cidades existentes e ids de categoria não se repetem", () => {
    for (const id of Object.keys(ZONES)) expect(cities.some(c => c[0] === Number(id))).toBe(true);
    const ids = CATEGORIES.flatMap(c => [c.id, ...c.subs.map(s => `${c.id}/${s.id}`)]);
    expect(new Set(ids).size).toBe(ids.length);
    // A busca converte para número pela chave: a mesma chave não pode ser número num tipo e texto em outro.
    const types = CATEGORIES.flatMap(c => c.subs.flatMap(s => (s.attrs ?? []).map(a => [a.key, a.type === "number"] as const)));
    const numbers = new Set(types.filter(t => t[1]).map(t => t[0]));
    expect(types.filter(t => !t[1] && numbers.has(t[0]))).toEqual([]);
  });
});
