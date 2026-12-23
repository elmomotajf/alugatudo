import { expect, it } from "vitest";
import { buildSearch } from "./search";

it("nunca põe texto do usuário no SQL", () => {
  const evil = "'; DROP TABLE users; --";
  const s = buildSearch({ q: evil, categoria: evil, bairro: evil, cidade: "1", zona: evil, regiao: "'x", ordem: evil });
  expect(s.where + s.order).not.toMatch(/drop/i);
  expect(s.params).toContain("drop:* & table:* & users:*");
});
it("a localização mais específica vence", () => {
  const s = buildSearch({ uf: "SP", regiao: "sp-19", cidade: "3509502" });
  expect(s.where).toContain("l.city_id");
  expect(s.where).not.toContain("r.uf");
  expect(s.params).toEqual([3509502]);
});
it("preço usa a coluna do período, em centavos", () => {
  const s = buildSearch({ periodo: "mes", min: "10", max: "20.5", ordem: "menor" });
  expect(s.where).toContain("l.price_month IS NOT NULL");
  expect(s.params).toEqual([1000, 2050]);
  expect(s.order).toMatch(/^l\.price_month ASC/);
});
it("atributos só filtram se existirem no tipo escolhido", () => {
  expect(buildSearch({ categoria: "veiculos", sub: "carros", a_cambio: "Manual", a_hack: "1" }).params).toEqual(["veiculos", "carros", "cambio", ["Manual"]]);
  expect(buildSearch({ a_cambio: "Manual" }).params).toEqual([]);
});
it("filtros da categoria: várias opções, itens obrigatórios e faixa numérica", () => {
  const s = buildSearch({ categoria: "veiculos", sub: "carros", a_marca: ["Fiat", "Jeep", "Inventada"], a_opcionais: ["GPS", "Som"], a_ano_min: "2020", a_ano_max: "x" });
  expect(s.params).toEqual(["veiculos", "carros", "marca", ["Fiat", "Jeep"], "ano", 2020, "opcionais", ["GPS", "Som"]]);
  expect(s.where).toContain("?&");
  expect(s.where).not.toContain("<=");
});
it("condomínio e IPTU só somam no preço mensal", () => {
  expect(buildSearch({ periodo: "mes", taxas: "1", ordem: "menor" }).order).toContain("condo_fee");
  expect(buildSearch({ periodo: "dia", taxas: "1", ordem: "menor" }).order).not.toContain("condo_fee");
});
