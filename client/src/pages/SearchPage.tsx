import { ACCOUNT_TYPES } from "@shared/account";
import { CATEGORIES, categoryById, subcategoryById, type AttrDef } from "@shared/categories";
import { PERIODS, searchParams, type SearchResult } from "@shared/listing";
import { regionById, regionsOf, stateName, ZONES } from "@shared/regions";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronLeft, ChevronRight, SearchX, SlidersHorizontal } from "lucide-react";
import { suggestSearch } from "@shared/search-suggest";
import { useEffect, useId, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ListingCard } from "@/components/ListingCard";
import { PlaceButton } from "@/components/PlacePicker";
import { Alert, Empty, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { inPlace, placeParams, useCities, type Place } from "@/lib/place";
import { useTitle } from "@/lib/session";

type Changes = Record<string, string | string[]>;

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <fieldset className="border-t border-line py-5 first:border-0 first:pt-0"><legend className="float-left mb-2 w-full font-semibold">{title}</legend><div className="clear-both space-y-3">{children}</div></fieldset>
);

function Select({ label, value, onChange, options, all }: {
  label: string; value: string; onChange: (v: string) => void; options: (string | [string, string])[]; all: string;
}) {
  const id = useId();
  return (
    <div><label htmlFor={id} className="mb-1 block text-sm text-muted">{label}</label>
      <select id={id} className="input" value={value} onChange={e => onChange(e.target.value)}>
        <option value="">{all}</option>
        {options.map(o => { const [id, name] = Array.isArray(o) ? o : [o, o]; return <option key={id} value={id}>{name}</option>; })}
      </select>
    </div>
  );
}

function Range({ min = "", max = "", onApply, labels, placeholder }: {
  min?: string; max?: string; onApply: (min: string, max: string) => void; labels: [string, string]; placeholder?: string;
}) {
  const [a, setA] = useState(min), [b, setB] = useState(max);
  useEffect(() => { setA(min); setB(max); }, [min, max]);
  return (
    <form className="flex items-end gap-2" onSubmit={e => { e.preventDefault(); onApply(a, b); }}>
      {([[labels[0], a, setA], [labels[1], b, setB]] as const).map(([label, v, set]) => (
        <label key={label} className="min-w-0 flex-1"><span className="mb-1 block text-sm text-muted">{label}</span>
          <input className="input tabular-nums" inputMode="numeric" placeholder={placeholder} value={v} onChange={e => set(e.target.value.replace(/\D/g, "").slice(0, 7))} /></label>
      ))}
      <button className="btn-ghost px-3">Aplicar</button>
    </form>
  );
}

/** Um campo da categoria. Começa aberto se já filtra algo ou se é dos primeiros. */
function AttrFilter({ def, params, update, first }: { def: AttrDef; params: URLSearchParams; update: (c: Changes) => void; first: boolean }) {
  const key = `a_${def.key}`, chosen = params.getAll(key);
  const [min, max] = [params.get(`${key}_min`) ?? "", params.get(`${key}_max`) ?? ""];
  const [open] = useState(first || chosen.length > 0 || Boolean(min || max));
  const label = def.unit ? `${def.label} (${def.unit})` : def.label;
  return (
    <details open={open} className="group border-t border-line pt-2 first:border-0 first:pt-0">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 font-medium [&::-webkit-details-marker]:hidden">
        {label}<ChevronDown className="size-4 text-muted group-open:rotate-180" aria-hidden />
      </summary>
      <div role="group" aria-label={label} className="max-h-64 overflow-y-auto p-1 pb-2">
        {def.type === "number"
          ? <Range labels={["De", "Até"]} min={min} max={max} onApply={(a, b) => update({ [`${key}_min`]: a, [`${key}_max`]: b })} />
          : def.options!.map(o => (
            <label key={o} className="flex min-h-10 items-center gap-3">
              <input type="checkbox" className="size-5 shrink-0 accent-brand" checked={chosen.includes(o)}
                onChange={e => update({ [key]: e.target.checked ? [...chosen, o] : chosen.filter(x => x !== o) })} />{o}
            </label>
          ))}
      </div>
    </details>
  );
}

export function SearchPage() {
  const [urlParams, setParams] = useSearchParams();
  // O roteador troca a URL numa transição; sem isto a caixa marcada pisca e dois toques rápidos perdem o primeiro.
  const [pending, setPending] = useState<URLSearchParams>();
  useEffect(() => setPending(undefined), [urlParams]);
  const params = pending ?? urlParams;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const p = searchParams.parse(Object.fromEntries(params));
  const cities = useCities(p.uf);
  const place: Place = { uf: p.uf, regiao: p.regiao, cidade: p.cidade, cidadeNome: cities.data?.find(c => c.id === p.cidade)?.name, bairro: p.bairro };

  /** Altera filtros; string vazia remove. Qualquer mudança volta à primeira página. */
  const update = (changes: Changes, page = false) => {
    const next = new URLSearchParams(params);
    if (!page) next.delete("pagina");
    for (const [k, v] of Object.entries(changes)) {
      next.delete(k);
      for (const x of [v].flat()) if (x) next.append(k, x);
    }
    setPending(next);
    setParams(next, { preventScrollReset: !page });
  };
  const clearAttrs = () => Object.fromEntries(["taxas", ...params.keys()].filter(k => k === "taxas" || k.startsWith("a_")).map(k => [k, ""]));
  const setPlace = (v: Place) => update({ uf: "", regiao: "", cidade: "", zona: "", bairro: "", ...placeParams(v) });

  const query = `${params}`;
  const result = useQuery({ queryKey: ["listings", query], queryFn: () => api<SearchResult>(`/listings?${query}`), placeholderData: keepPreviousData });
  const hoods = useQuery({
    queryKey: ["neighborhoods", p.cidade], enabled: Boolean(p.cidade),
    queryFn: () => api<{ neighborhoods: { name: string; count: number }[] }>(`/locations/neighborhoods?cidade=${p.cidade}`).then(r => r.neighborhoods),
  });

  const category = categoryById(p.categoria), sub = subcategoryById(p.categoria, p.sub);
  const what = p.q ? `“${p.q}”` : sub?.name ?? category?.name ?? "Tudo para alugar";
  useTitle(`${what} ${inPlace(place)}`);
  const crumbs: [string, Place][] = [["Brasil", {}]];
  if (p.uf) crumbs.push([stateName(p.uf), { uf: p.uf }]);
  // Estado de uma região só (Rondônia, Acre…): repetir o nome não ajuda.
  if (p.regiao && p.uf && regionsOf(p.uf).length > 1) crumbs.push([regionById(p.regiao)?.name ?? "Região", { uf: p.uf, regiao: p.regiao }]);
  if (p.cidade) crumbs.push([place.cidadeNome ?? "Cidade", { ...place, bairro: undefined }]);
  if (p.cidade && p.bairro) crumbs.push([p.bairro, place]);
  const hrefFor = (v: Place) => {
    const next = new URLSearchParams(params);
    for (const k of ["uf", "regiao", "cidade", "zona", "bairro", "pagina"]) next.delete(k);
    for (const [k, val] of Object.entries(placeParams(v))) next.set(k, val);
    return `/buscar?${next}`;
  };
  const active = [...params.keys()].filter(k => !["q", "ordem", "pagina", "uf", "regiao", "cidade", "bairro"].includes(k)).length;
  const filterable = sub?.attrs?.filter(a => a.type !== "text") ?? [];
  const zones = p.cidade ? ZONES[p.cidade] : undefined;
  const data = result.data;
  const near = p.q ? suggestSearch(p.q, 4).filter(s => s.params.q !== p.q) : [];

  return (
    <div className="mx-auto max-w-7xl px-4 pt-5">
      <nav aria-label="Localização" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-x-1">
          {crumbs.map(([label, v], i) => (
            <li key={label + i} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3.5" aria-hidden />}
              {i === crumbs.length - 1 ? <span aria-current="page">{label}</span> : <Link to={hrefFor(v)} className="link py-1">{label}</Link>}
            </li>
          ))}
        </ol>
      </nav>
      <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">{what} <span className="font-normal text-muted">{inPlace(place)}</span></h1>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside aria-label="Filtros">
          <button type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)} className="btn-ghost w-full lg:hidden">
            <SlidersHorizontal className="size-5" aria-hidden />{filtersOpen ? "Ocultar filtros" : "Filtros"}{active > 0 && ` (${active})`}
          </button>
          <div className={`max-lg:mt-4 ${filtersOpen ? "" : "max-lg:hidden"}`}>
            <Group title="Localização">
              <PlaceButton value={place} onChange={setPlace} className="input" />
              {zones && <Select label="Zona" all="Todas" value={p.zona ?? ""} options={zones} onChange={zona => update({ zona })} />}
              {hoods.data && hoods.data.length > 0 && <Select label="Bairro" all="Todos" value={p.bairro ?? ""} onChange={bairro => update({ bairro })}
                options={hoods.data.map(h => [h.name, `${h.name} (${h.count})`])} />}
            </Group>
            <Group title="Categoria">
              <Select label="Categoria" all="Todas" value={p.categoria ?? ""} options={CATEGORIES.map(c => [c.id, c.name])}
                onChange={categoria => update({ ...clearAttrs(), sub: "", categoria })} />
              {category && <Select label="Tipo" all="Todos" value={p.sub ?? ""} options={category.subs.map(s => [s.id, s.name])}
                onChange={v => update({ ...clearAttrs(), sub: v })} />}
            </Group>
            {filterable.length > 0 && <Group title="Características"><div key={`${p.categoria}/${p.sub}`}>
              {filterable.map((a, i) => <AttrFilter key={a.key} def={a} params={params} update={update} first={i < 3} />)}
            </div></Group>}
            <Group title="Preço">
              <Select label="Cobrado por" all="Qualquer período" value={p.periodo ?? ""} options={PERIODS.map(x => [x.id, x.label])} onChange={periodo => update({ periodo, taxas: "" })} />
              <Range labels={["Mínimo", "Máximo"]} placeholder="R$" min={p.min?.toString()} max={p.max?.toString()} onApply={(min, max) => update({ min, max })} />
              {sub?.fees && <label className="flex min-h-11 items-center gap-3">
                <input type="checkbox" className="size-5 accent-brand" checked={Boolean(p.taxas)} onChange={e => update(e.target.checked ? { taxas: "1", periodo: "mes" } : { taxas: "" })} />
                Somar condomínio e IPTU
              </label>}
              {!p.periodo && <p className="text-sm text-muted">Sem período escolhido, a faixa vale para a diária.</p>}
            </Group>
            <Group title="Retirada">
              <label className="flex min-h-11 items-center gap-3">
                <input type="checkbox" className="size-5 accent-brand" checked={Boolean(p.entrega)} onChange={e => update({ entrega: e.target.checked ? "1" : "" })} />
                Entrega no local
              </label>
            </Group>
            <Group title="Anunciante">
              <Select label="Tipo de anunciante" all="Todos" value={p.anunciante ?? ""} options={ACCOUNT_TYPES.map(t => [t.id, t.badge])} onChange={anunciante => update({ anunciante })} />
            </Group>
            {active > 0 && <button type="button" className="btn-ghost w-full" onClick={() => setParams({ ...placeParams(place), ...(p.q && { q: p.q }) })}>Limpar filtros</button>}
          </div>
        </aside>

        <section aria-label="Resultados" aria-busy={result.isFetching}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-muted">{data ? `${data.total.toLocaleString("pt-BR")} ${data.total === 1 ? "anúncio" : "anúncios"}` : "Buscando"}</p>
            <label className="flex items-center gap-2"><span className="text-sm text-muted">Ordenar</span>
              <select className="input w-auto" value={p.ordem ?? ""} onChange={e => update({ ordem: e.target.value })}>
                <option value="">Mais recentes</option><option value="menor">Menor preço</option><option value="maior">Maior preço</option>
              </select>
            </label>
          </div>
          {result.isError ? <Alert>{result.error.message}</Alert> : !data ? <Spinner /> : data.items.length === 0 ? (
            <Empty icon={SearchX} title="Nenhum anúncio com esses filtros">
              <p>Amplie a região ou tire algum filtro.</p>
              {near.length > 0 && <><p className="mt-4 text-ink">Você procura por:</p><ul className="mt-2 flex flex-wrap justify-center gap-2">
                {near.map(s => <li key={s.label + s.where}><Link to={`/buscar?${new URLSearchParams({ ...placeParams(place), ...s.params })}`} className="btn-ghost"><CategoryIcon id={s.category} className="size-5" />{s.label}</Link></li>)}
              </ul></>}
              {crumbs.length > 1 && <Link to={hrefFor(crumbs.at(-2)![1])} className="btn-ghost mt-4">Buscar em {crumbs.at(-2)![0]}</Link>}
            </Empty>
          ) : (
            <ul className={`space-y-3 ${result.isPlaceholderData ? "opacity-60" : ""}`}>{data.items.map(l => <li key={l.id}><ListingCard row listing={l} period={p.periodo} /></li>)}</ul>
          )}
          {data && data.pages > 1 && (
            <nav aria-label="Páginas" className="mt-8 flex items-center justify-center gap-4">
              <button type="button" className="btn-ghost" disabled={data.page <= 1} onClick={() => update({ pagina: `${data.page - 1}` }, true)}><ChevronLeft className="size-4" aria-hidden />Anterior</button>
              <span className="tabular-nums text-muted">{data.page} de {data.pages}</span>
              <button type="button" className="btn-ghost" disabled={data.page >= data.pages} onClick={() => update({ pagina: `${data.page + 1}` }, true)}>Próxima<ChevronRight className="size-4" aria-hidden /></button>
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
