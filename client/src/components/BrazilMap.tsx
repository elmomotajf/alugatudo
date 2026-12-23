import { REGIONS, stateName } from "@shared/regions";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "@/lib/api";
import map from "@/lib/brazil-map.json";

export const useCounts = () => useQuery({
  queryKey: ["counts"],
  queryFn: () => api<{ counts: { regionId: string; count: number }[] }>("/locations/counts")
    .then(r => new Map(r.counts.map(c => [c.regionId, c.count]))),
  staleTime: 60_000,
});

/** Só ponteiro: quem usa teclado ou leitor de tela tem a lista de estados logo ao lado. */
export function BrazilMap({ value, onPick }: { value?: string; onPick: (uf: string) => void }) {
  const [hover, setHover] = useState<string>();
  const counts = useCounts().data;
  const total = (uf: string) => REGIONS.filter(r => r.uf === uf).reduce((n, r) => n + (counts?.get(r.id) ?? 0), 0);
  const shown = hover ?? value;
  return (
    <div className="relative">
      <svg viewBox="0 0 496 492" className="w-full" aria-hidden onPointerLeave={() => setHover(undefined)}>
        {map.map(s => (
          <path key={s.uf} d={s.d} onClick={() => onPick(s.uf)} onPointerEnter={() => setHover(s.uf)}
            strokeWidth={1} strokeLinejoin="round" data-uf={s.uf}
            className={`cursor-pointer stroke-bg transition-colors ${s.uf === shown ? "fill-brand" : total(s.uf) ? "fill-[#2d59ab]" : "fill-raised"}`} />
        ))}
      </svg>
      <p className="pointer-events-none absolute bottom-[8%] left-0" aria-hidden>
        {shown && <>
          <span className="display block text-2xl leading-tight">{stateName(shown)}</span>
          <span className="text-muted">{total(shown).toLocaleString("pt-BR")} {total(shown) === 1 ? "anúncio" : "anúncios"}</span>
        </>}
      </p>
    </div>
  );
}
