import { expect, it } from "vitest";
import { CATEGORIES } from "./categories";
import { contactProblem } from "./contact-filter";
import { listingExample } from "./listing-examples";

it("barra telefone, inclusive disfarçado", () => {
  for (const t of ["(32) 98888-7777", "32988887777", "+55 32 98888-7777", "me liga 32 9 8888 7777", "32.9.8888.7777", "98888-7777", "9 8888 7777", "(32) 3215-4567", "3215-4567", "032 98888 7777",
    "3 2 9 8 8 8 8 7 7 7 7", "nove oito oito oito oito sete sete sete sete", "tres dois nove oito meia cinco quatro tres dois um zero", "zap 32 9888o-7777", "３２９８８８８７７７７", "3️⃣2️⃣9️⃣8️⃣8️⃣8️⃣8️⃣7️⃣7️⃣7️⃣7️⃣", "329\u200B8888\u200B7777", "9*8888*7777 whats 32"])
    expect(contactProblem(t), t).toContain("telefone");
});
it("barra Pix, documento, e-mail, link e rede social", () => {
  for (const [t, what] of [["minha chave pix é meu nome", "Pix"], ["Pix: maria", "Pix"], ["123e4567-e89b-12d3-a456-426614174000", "Pix"], ["529.982.247-25", "CPF"], ["52998224725", "CPF"],
    ["maria@gmail.com", "e-mail"], ["maria arroba gmail ponto com", "e-mail"], ["veja wa.me/55", "link"], ["www.meusite.com.br", "link"], ["loja-top.com.br", "link"], ["me segue @loja_top", "rede social"]] as const)
    expect(contactProblem(t), t).toContain(what);
});
it("deixa passar o que aparece em anúncio de verdade", () => {
  for (const t of ["Alugo desde 2015. Moro em Juiz de Fora e respondo rápido.", "Aceito Pix, dinheiro e cartão.", "Anos 2019, 2020, 2021 e 2022", "Modelo 2019-2023", "Potência 3000-4000 W", "R$ 1.500,00 por mês ou R$ 12.000,00 por ano",
    "Mede 100 x 200 x 300 cm", "Diárias de 100, 200, 300 e 400 reais", "CEP 36010-121", "Betoneira 400 L, 220 V, 60 Hz, 2 CV", "Seg a sex 08:00 às 18:00, sáb 08:00 às 12:00", "Tenho 1, 2, 3, 4 ou 5 unidades", "Lente 28-70 mm f/3.5-5.6",
    "Um ou dois quartos, três banheiros", "Capacidade 1000 kg, 2000 kg ou 3000 kg", "Entrega de 10 a 20 km. Total de 50.000 km rodados.", "Comprado em 12/03/2023 e revisado em 15/08/2025", ""])
    expect(contactProblem(t), t).toBeNull();
  for (const c of CATEGORIES) for (const s of c.subs) { const e = listingExample(c.id, s.id); expect(contactProblem(`${e.title} ${e.description}`), e.title).toBeNull(); }
});
