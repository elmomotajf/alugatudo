import { CATEGORIES } from "@shared/categories";
import type { SearchResult } from "@shared/listing";
import { regionsOf, STATES, stateName } from "@shared/regions";
import { useQuery } from "@tanstack/react-query";
import { CircleHelp, PackageOpen, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BrazilMap, useCounts } from "@/components/BrazilMap";
import { CategoryIcon } from "@/components/CategoryIcon";
import { CategoryStrip } from "@/components/CategoryStrip";
import { ListingCard } from "@/components/ListingCard";
import { PlaceButton } from "@/components/PlacePicker";
import { SearchBox } from "@/components/SearchBox";
import { Alert, Empty, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { firstAsk, locateState } from "@/lib/geo";
import { inPlace, loadPlace, placeParams, savePlace } from "@/lib/place";
import { useTitle } from "@/lib/session";

export function Home() {
  useTitle("Alugue qualquer coisa perto de você");
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [place, setPlace] = useState(loadPlace);
  const counts = useCounts().data;
  const local = new URLSearchParams(placeParams(place));
  const recent = useQuery({ queryKey: ["listings", `${local}`], queryFn: () => api<SearchResult>(`/listings?${local}`) });
  const href = (extra: Record<string, string>) => `/buscar?${new URLSearchParams({ ...placeParams(place), ...extra })}`;
  const search = () => navigate(href(q.trim() ? { q: q.trim() } : {}));
  const pickState = (uf: string) => { savePlace({ uf }); setPlace({ uf }); };
  const uf = place.uf;
  // Primeira visita, sem lugar escolhido: pergunta onde a pessoa está. Recusa ou falha não atrapalham, ela segue vendo o Brasil todo.
  useEffect(() => {
    if (loadPlace().uf || !firstAsk()) return;
    locateState().then(found => {
      // Quem escolheu um lugar enquanto o navegador perguntava fica com o que escolheu.
      if (loadPlace().uf) return;
      savePlace({ uf: found });
      setPlace({ uf: found });
    }, () => {});
  }, []);

  return <>
    <section className="mx-auto grid max-w-7xl items-center gap-x-12 gap-y-10 px-4 pb-14 pt-10 lg:grid-cols-[1.15fr_1fr] lg:pt-14">
      <div className="min-w-0">
        <h1 className="display text-6xl leading-[0.92] sm:text-8xl">Alugue qualquer coisa</h1>
        <p className="mt-5 max-w-lg text-lg text-muted">Do carro à betoneira, da câmera às cadeiras da festa. Encontre perto de você e combine direto com o dono.</p>
        <form role="search" className="panel relative z-20 mt-8 flex flex-wrap items-center gap-2 p-2 sm:flex-nowrap"
          onSubmit={e => { e.preventDefault(); search(); }}>
          {/* No celular a lista abre logo abaixo da linha do campo, sem tapar o botão Buscar. */}
          <SearchBox listClass="top-14 sm:top-full" value={q} onChange={setQ} onPick={s => navigate(href(s.params))} onSearch={search} className="min-h-12 w-full rounded-md bg-transparent px-3 text-lg" />
          <PlaceButton value={place} onChange={setPlace} className="rounded-md px-3 hover:bg-raised max-sm:order-1 max-sm:w-full sm:max-w-56 sm:border-l sm:border-line" />
          <button className="btn-primary min-h-12 px-4 sm:px-6"><Search className="size-5" aria-hidden />Buscar</button>
        </form>
        <Link to="/como-funciona" className="link mt-4 inline-flex min-h-11 items-center gap-2 text-lg"><CircleHelp className="size-5" aria-hidden />Ver como o app funciona</Link>
      </div>
      <div className="mx-auto w-full max-w-lg max-lg:hidden"><BrazilMap value={uf} onPick={pickState} /></div>
    </section>

    <CategoryStrip href={href} />

    <section aria-labelledby="cat">
      <div className="mx-auto max-w-7xl px-4 py-10">
        <h2 id="cat" className="display text-3xl">Categorias</h2>
        <ul className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
          {CATEGORIES.filter(c => c.id !== "outros").map(c => (
            <li key={c.id}>
              <Link to={href({ categoria: c.id })} className="flex h-full min-h-28 flex-col justify-between gap-4 bg-panel p-4 transition-colors hover:bg-raised focus-visible:-outline-offset-2">
                <CategoryIcon id={c.id} className="size-8 text-sky" /><span className="font-medium leading-tight">{c.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>

    <section aria-labelledby="rec" className="mx-auto max-w-7xl px-4 pt-12">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="rec" className="display text-3xl">Recentes {inPlace(place)}</h2>
        <Link to={href({})} className="link">Ver todos</Link>
      </div>
      <div className="mt-5">
        {recent.isPending ? <Spinner /> : recent.isError ? <Alert>{recent.error.message}</Alert> : recent.data.items.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {recent.data.items.slice(0, 8).map(l => <li key={l.id} className="grid"><ListingCard listing={l} /></li>)}
          </ul>
        ) : (
          <Empty icon={PackageOpen} title={`Nada anunciado ${inPlace(place)} ainda`}>
            <p>Seja a primeira pessoa a anunciar aqui.</p><Link to="/anunciar" className="btn-primary mt-4">Anunciar grátis</Link>
          </Empty>
        )}
      </div>
    </section>

    <section aria-labelledby="reg" className="mx-auto max-w-7xl px-4 pt-14">
      <h2 id="reg" className="display text-3xl">{uf ? `${stateName(uf)} por região` : "Escolha seu estado"}</h2>
      {uf && <button type="button" className="link mt-1 min-h-8" onClick={() => { savePlace({}); setPlace({}); }}>Trocar de estado</button>}
      <ul className="mt-4 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {uf ? regionsOf(uf).map(r => (
          <li key={r.id} className="border-b border-line">
            <Link to={`/buscar?uf=${uf}&regiao=${r.id}`} className="flex min-h-14 items-center justify-between gap-4 py-2 hover:text-sky">
              <span>{r.name}<span className="block text-sm text-muted">DDD {r.ddd}</span></span>
              <span className="tabular-nums text-muted">{counts?.get(r.id) ?? 0}<span className="sr-only"> anúncios</span></span>
            </Link>
          </li>
        )) : STATES.map(s => (
          <li key={s.uf} className="border-b border-line"><button type="button" onClick={() => pickState(s.uf)} className="min-h-12 w-full text-left hover:text-sky">{s.name}</button></li>
        ))}
      </ul>
    </section>
  </>;
}
