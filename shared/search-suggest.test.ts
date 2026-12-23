import { expect, it } from "vitest";
import { EXAMPLES, suggestSearch } from "./search-suggest";

const first = (q: string) => suggestSearch(q)[0];
const labels = (q: string) => suggestSearch(q).map(s => s.label);

it.each([
  ["ford", "Ford", { sub: "carros", a_marca: "Ford" }], ["for", "Ford", { sub: "carros" }], ["onix", "Onix", { sub: "carros", q: "Onix" }],
  ["carro pra viajar", "Carros", { sub: "carros" }], ["quero alugar um carro", "Carros", { sub: "carros" }], ["CARROS", "Carros", { sub: "carros" }],
  ["furadera", "Furadeira", { q: "Furadeira" }], ["furadeiras", "Furadeira", { q: "Furadeira" }], ["beteneira", "Betoneiras", { sub: "betoneiras" }],
  ["bisicleta", "Bicicletas e patinetes", { sub: "bicicletas" }], ["xacara", "Casa de temporada e chácara", { sub: "temporada" }],
  ["cadera de roda", "Cadeiras de rodas", { sub: "cadeiras-rodas" }], ["cortar grama", "Cortador de grama", { sub: "jardinagem" }],
  ["televisao", "TV", { sub: "projetores" }], ["vistido", "Vestidos de festa e noiva", { sub: "vestidos" }], ["geladera", "Geladeira", { q: "Geladeira" }],
  ["onda", "Honda", { a_marca: "Honda" }], ["motoserra", "Motosserra", { sub: "jardinagem" }], ["mudança", "Caminhões e caminhonetes", { sub: "utilitarios" }],
])("%s sugere %s", (typed, label, params) => {
  expect(first(typed)?.label).toBe(label);
  expect(first(typed)?.params).toMatchObject(params);
});
it("oferece os caminhos quando a palavra serve para várias coisas", () => {
  expect(suggestSearch("honda").map(s => s.where)).toEqual(["Carros", "Motos"]);
  expect(labels("festa")).toEqual(expect.arrayContaining(["Mesas e cadeiras", "Salões de festa"]));
});
it("não inventa quando não entende", () => {
  expect(labels("")).toEqual([]);
  expect(labels("quero alugar")).toEqual([]);
  expect(labels("xyzwk")).toEqual([]);
  expect(EXAMPLES).toHaveLength(6);
});
