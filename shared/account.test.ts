import { expect, it } from "vitest";
import { newPassword, weakPassword, personName } from "./account";

it("recusa senhas que robôs testam primeiro", () => {
  for (const p of ["senha12345", "s3nh4123456", "Flamengo2026!", "P@ssw0rd2026", "1234567890", "529.982.247-25", "25/12/1990 ", "aaaaaaaaaaaa", "abababababab", "Senha-123456", "qwerty123456"])
    expect(weakPassword(p), p).not.toBeNull();
});
it("aceita frases e senhas de gerenciador", () => {
  for (const p of ["senha-segura", "outra-senha-boa", "cafe com bolo quente", "xK9#mQ2$vL7p", "correio azul 42", "flamengo joga domingo"])
    expect(weakPassword(p), p).toBeNull();
});
it("exige 10 caracteres", () => {
  expect(newPassword.safeParse("xK9#mQ2$v").success).toBe(false);
  expect(newPassword.safeParse("xK9#mQ2$vL").success).toBe(true);
});
it("põe iniciais maiúsculas no nome da pessoa", () => {
  for (const [typed, shown] of [["maria", "Maria"], ["maria  da silva ", "Maria da Silva"], ["JOÃO DOS SANTOS E SOUZA", "João dos Santos e Souza"], ["ana-lúcia d'ávila", "Ana-Lúcia D'Ávila"],
    ["élcio", "Élcio"], ["Ronald McDonald", "Ronald McDonald"], ["De Paula", "De Paula"]] as const)
    expect(personName(typed)).toBe(shown);
});
