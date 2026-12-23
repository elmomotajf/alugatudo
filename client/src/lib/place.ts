import type { City } from "@shared/listing";
import { regionById, stateName } from "@shared/regions";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";

/** Recorte de lugar, do mais amplo ao mais específico. Os nomes são os da URL. */
export type Place = { uf?: string; regiao?: string; cidade?: number; cidadeNome?: string; bairro?: string };

export const placeLabel = (p: Place) =>
  p.cidadeNome && p.uf ? `${p.bairro ? `${p.bairro}, ` : ""}${p.cidadeNome}, ${p.uf.toUpperCase()}`
    : p.regiao ? regionById(p.regiao)?.name ?? "Região" : p.uf ? stateName(p.uf) : "Todo o Brasil";

/** Para o meio de frases: "em todo o Brasil", "em Juiz de Fora, MG". */
export const inPlace = (p: Place) => (p.uf ? `em ${placeLabel(p)}` : "em todo o Brasil");

export const placeParams = (p: Place): Record<string, string> => ({
  ...(p.uf && { uf: p.uf }), ...(p.regiao && { regiao: p.regiao }), ...(p.cidade && { cidade: String(p.cidade) }),
  ...(p.cidade && p.bairro && { bairro: p.bairro }),
});

export const cityPlace = (c: City, bairro?: string): Place => ({ uf: c.regionId.slice(0, 2), regiao: c.regionId, cidade: c.id, cidadeNome: c.name, ...(bairro && { bairro }) });

const KEY = "lugar";
export function loadPlace(): Place {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}; } catch { return {}; }
}
export function savePlace(p: Place) {
  // Navegação privada pode recusar o armazenamento; lembrar o lugar é só conveniência.
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* sem armazenamento */ }
}

export const useCities = (uf?: string) => useQuery({
  queryKey: ["cities", uf],
  queryFn: () => api<{ cities: City[] }>(`/locations/cities?uf=${uf}`).then(r => r.cities),
  enabled: Boolean(uf),
  staleTime: Infinity,
});
