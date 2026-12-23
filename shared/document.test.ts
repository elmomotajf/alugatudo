import { expect, it } from "vitest";
import { cleanDocument, formatCnpj, formatCpf, isCnpj, isCpf, maskCpf } from "./document";

it("CPF confere os dois dígitos", () => {
  expect(isCpf(cleanDocument("529.982.247-25"))).toBe(true);
  for (const bad of ["52998224724", "52998224735", "11111111111", "5299822472", ""]) expect(isCpf(bad), bad).toBe(false);
});
it("CNPJ aceita o formato numérico e o alfanumérico", () => {
  expect(isCnpj(cleanDocument("11.222.333/0001-81"))).toBe(true);
  expect(isCnpj(cleanDocument("12.abc.345/01de-35"))).toBe(true); // exemplo publicado pela Receita
  for (const bad of ["11222333000182", "12ABC34501DE36", "12ABC34501DEA5", "00000000000000", "52998224725"]) expect(isCnpj(bad), bad).toBe(false);
});
it("formata ao digitar e esconde o CPF", () => {
  expect(formatCpf("5299822")).toBe("529.982.2");
  expect(formatCpf("52998224725")).toBe("529.982.247-25");
  expect(formatCnpj("12abc34501de35")).toBe("12.ABC.345/01DE-35");
  expect(maskCpf("52998224725")).toBe("***.***.247-**");
});
