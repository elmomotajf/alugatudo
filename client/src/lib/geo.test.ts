import { expect, it } from "vitest";
import { stateAt } from "./geo";

it("acha o estado das capitais, inclusive as de ilha e litoral", () => {
  const capitais: [string, number, number][] = [
    ["ac", -9.975, -67.824], ["al", -9.666, -35.735], ["ap", 0.035, -51.07], ["am", -3.119, -60.022], ["ba", -12.971, -38.501], ["ce", -3.717, -38.543],
    ["df", -15.78, -47.93], ["es", -20.316, -40.313], ["go", -16.687, -49.265], ["ma", -2.539, -44.283], ["mt", -15.601, -56.097], ["ms", -20.449, -54.63],
    ["mg", -19.917, -43.934], ["pa", -1.456, -48.49], ["pb", -7.115, -34.863], ["pr", -25.429, -49.271], ["pe", -8.047, -34.877], ["pi", -5.092, -42.804],
    ["rj", -22.907, -43.173], ["rn", -5.795, -35.211], ["rs", -30.035, -51.218], ["ro", -8.761, -63.903], ["rr", 2.824, -60.676], ["sc", -27.595, -48.548],
    ["sp", -23.551, -46.633], ["se", -10.911, -37.072], ["to", -10.249, -48.324]];
  for (const [uf, lat, lon] of capitais) expect(stateAt(lat, lon), uf).toBe(uf);
});
it("não inventa estado para quem está fora do Brasil", () => {
  for (const [lat, lon] of [[38.72, -9.14], [-34.6, -58.38], [-12.05, -77.04], [40.71, -74]] as const) expect(stateAt(lat, lon)).toBeUndefined();
});
