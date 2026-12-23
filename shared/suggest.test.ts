import { expect, it } from "vitest";
import { subcategoryById } from "./categories";
import { suggestAttrs, suggestSubcategory } from "./suggest";

it.each([
  ["ferramentas", "Betoneira 150 L 220V quase nova", "betoneiras", { volume: "150", voltagem: "220 V" }],
  ["veiculos", "Jeep Compass 2022 automático preto", "carros", { marca: "Jeep", ano: "2022", cambio: "Automático", cor: "Preto" }],
  ["veiculos", "Van Sprinter 19 lugares com motorista", "vans", { lugares: "19", motorista: "Com motorista" }],
  ["imoveis", "Apartamento de 2 quartos mobiliado 68 m²", "casas", { tipo: "Apartamento", quartos: "2", area: "68", mobiliado: "Mobiliado" }],
  ["eletronicos", "iPhone 17 Pro Max 256GB azul", "celulares", { marca: "Apple", memoria: "256 GB", cor: "Azul" }],
  ["ferramentas", "Furadeira de impacto Makita 110V", "eletricas", { tipo: "Furadeiras e parafusadeiras", voltagem: "110 V" }],
  ["moda", "Vestido de festa tamanho M", "vestidos", { tamanho: "M" }],
  ["festas", "Mesas de madeira com caixa de som", "mesas-cadeiras", { material: "Madeira" }],
  ["outros", "Qualquer coisa", "diversos", {}],
])("%s: %s", (category, title, sub, attrs) => {
  expect(suggestSubcategory(category, title)).toBe(sub);
  expect(suggestAttrs(subcategoryById(category, sub), title)).toEqual(attrs);
});
it("na dúvida não sugere, e nunca declara o estado do item", () => {
  expect(suggestSubcategory("veiculos", "Honda impecável")).toBe("");
  expect(suggestSubcategory("ferramentas", "Kit completo")).toBe("");
  expect(suggestAttrs(subcategoryById("eletronicos", "celulares"), "Celular novo, usado excelente, bateria boa")).toEqual({});
  expect(suggestAttrs(subcategoryById("veiculos", "utilitarios"), "Caminhão para 1.200 kg")).toEqual({});
});
