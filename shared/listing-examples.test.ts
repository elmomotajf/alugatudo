import { expect, it } from "vitest";
import { CATEGORIES } from "./categories";
import { EXAMPLE_KEYS, listingExample } from "./listing-examples";
import { TITLE_MAX } from "./listing";

it("todo tipo de anúncio tem o próprio exemplo, que cabe no campo", () => {
  const types = CATEGORIES.flatMap(c => c.subs.map(s => `${c.id}/${s.id}`));
  expect([...EXAMPLE_KEYS].sort()).toEqual([...types].sort());
  const titles = CATEGORIES.flatMap(c => c.subs.map(s => listingExample(c.id, s.id).title));
  expect(new Set(titles).size).toBe(types.length);
  for (const t of titles) expect(t.length).toBeLessThanOrEqual(TITLE_MAX);
});
it("sem tipo escolhido, usa um exemplo da categoria", () => {
  expect(listingExample("imoveis").title).toContain("Apartamento");
  expect(listingExample("nao-existe").title).toBe("Ex.: Máquina de costura Singer");
});
