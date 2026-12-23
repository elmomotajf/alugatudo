import { normalize, type City, type Neighborhood } from "@shared/listing";
import { regionById, REGIONS, regionsOf, STATES, stateName } from "@shared/regions";
import { ChevronLeft, ChevronRight, LocateFixed, MapPin, Search } from "lucide-react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { locateState } from "@/lib/geo";
import { cityPlace, placeLabel, savePlace, useCities, type Place } from "@/lib/place";
import { Alert, Modal, Spinner } from "./ui";

const Row = ({ onClick, children, sub, more }: { onClick: () => void; children: string; sub?: string; more?: boolean }) => (
  <li>
    <button type="button" onClick={onClick} className="flex min-h-12 w-full items-center justify-between gap-3 px-5 py-2 text-left hover:bg-raised focus-visible:-outline-offset-2">
      <span>{children}{sub && <span className="block text-sm text-muted">{sub}</span>}</span>
      {more && <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />}
    </button>
  </li>
);

const Results = ({ title, children }: { title: string; children: ReactNode[] }) => children.length > 0 && (
  <section aria-label={title}><h3 className="px-5 pt-3 text-sm text-muted">{title}</h3><ul>{children}</ul></section>
);

/** Campo único: estado, região (nome ou DDD), cidade, bairro com anúncio ou CEP. */
function Suggestions({ text, cityOnly, onPick, onOpen }: {
  text: string; cityOnly?: boolean; onPick: (p: Place) => void; onOpen: (uf: string, regiao?: string) => void;
}) {
  const [term, setTerm] = useState(text);
  useEffect(() => { const t = setTimeout(() => setTerm(text), 200); return () => clearTimeout(t); }, [text]);
  const cep = /^\d{5}-?\d{3}$/.test(term) ? term.replace("-", "") : "";
  const byCep = useQuery({
    queryKey: ["cep", cep], enabled: Boolean(cep), retry: false, staleTime: Infinity,
    queryFn: () => api<{ city: City; neighborhood: string }>(`/locations/cep/${cep}`),
  });
  const byName = useQuery({
    queryKey: ["suggest", term], enabled: /[a-z]/i.test(normalize(term)) && term.length > 1, staleTime: 60_000,
    queryFn: () => api<{ cities: City[]; neighborhoods: Neighborhood[] }>(`/locations/suggest?q=${encodeURIComponent(term)}`),
  });
  const q = normalize(text);
  const states = STATES.filter(s => normalize(s.name).includes(q) || s.uf === q);
  const regions = REGIONS.filter(r => r.ddd === q || (q.length > 1 && normalize(r.name).includes(q))).slice(0, 5);
  const cities = byCep.data ? [byCep.data.city] : byName.data?.cities ?? [];
  const hoods = cityOnly ? [] : byCep.data ? (byCep.data.neighborhood ? [{ name: byCep.data.neighborhood, city: byCep.data.city }] : []) : byName.data?.neighborhoods ?? [];
  const where = (c: City) => `${c.name}, ${c.regionId.slice(0, 2).toUpperCase()}`;
  const error = byCep.error ?? byName.error;
  const waiting = term !== text || byCep.isFetching || byName.isFetching;
  return (
    <div className="pb-3">
      <Results title="Estado">{states.map(s => <Row key={s.uf} more onClick={() => onOpen(s.uf)}>{s.name}</Row>)}</Results>
      <Results title="Cidade">{cities.map(c => <Row key={c.id} sub={regionById(c.regionId)?.name} onClick={() => onPick(cityPlace(c))}>{where(c)}</Row>)}</Results>
      <Results title="Bairro">{hoods.map(h => <Row key={`${h.city.id}-${h.name}`} sub={where(h.city)} onClick={() => onPick(cityPlace(h.city, h.name))}>{h.name}</Row>)}</Results>
      <Results title="Região">{regions.map(r => <Row key={r.id} more={cityOnly} sub={`${stateName(r.uf)}, DDD ${r.ddd}`}
        onClick={() => (cityOnly ? onOpen(r.uf, r.id) : onPick({ uf: r.uf, regiao: r.id }))}>{r.name}</Row>)}</Results>
      {error ? <div className="p-5"><Alert>{error.message}</Alert></div>
        : !(states.length || regions.length || cities.length || hoods.length) && (waiting ? <Spinner /> : <p className="px-5 py-6 text-muted">Nada encontrado com “{text}”.</p>)}
    </div>
  );
}

/** Digitar busca em tudo; sem digitar, desce por estado → região (DDD) → cidade. Dá para parar em qualquer nível, a menos que `cityOnly`. */
export function PlaceModal({ value, onPick, onClose, cityOnly }: {
  value: Place; onPick: (p: Place) => void; onClose: () => void; cityOnly?: boolean;
}) {
  const [uf, setUf] = useState(value.uf);
  const [regiao, setRegiao] = useState(value.regiao);
  const [text, setText] = useState("");
  const cities = useCities(uf);
  const pick = (p: Place) => { onPick(p); onClose(); };
  const open = (nextUf?: string, nextRegiao?: string) => { setUf(nextUf); setRegiao(nextRegiao); setText(""); };

  // Para anunciar é preciso chegar até a cidade; para buscar, o estado já basta.
  const locate = useMutation({ mutationFn: locateState, onSuccess: found => (cityOnly ? open(found) : pick({ uf: found })) });

  const q = normalize(text.trim());
  const match = (s: string) => normalize(s).includes(q);
  const regions = uf ? regionsOf(uf) : [];
  const found = (cities.data ?? []).filter(c => (!regiao || c.regionId === regiao) && match(c.name))
    .sort((a, b) => Number(normalize(b.name).startsWith(q)) - Number(normalize(a.name).startsWith(q)));
  const showCities = Boolean(regiao || q);

  return (
    <Modal title="Onde você quer alugar?" onClose={onClose}>
      <div className="sticky top-0 z-10 border-b border-line bg-panel px-5 py-3">
        {uf && (
          <button type="button" onClick={() => (regiao ? open(uf) : open())} className="link mb-2 inline-flex min-h-8 items-center gap-1">
            <ChevronLeft className="size-4" aria-hidden /> {regiao ? stateName(uf) : "Todos os estados"}
          </button>
        )}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          {/* key: ao mudar de nível o campo renasce vazio e com foco */}
          <input key={`${uf}-${regiao}`} autoFocus value={text} onChange={e => setText(e.target.value)} className="input pl-9"
            aria-label={uf ? "Buscar cidade" : "Buscar lugar"} placeholder={uf ? `Buscar cidade em ${regiao ? regionById(regiao)?.name : stateName(uf)}` : cityOnly ? "Cidade, estado ou CEP" : "Bairro, cidade, estado ou CEP"} />
        </div>
      </div>
      {!uf && q && <Suggestions text={text.trim()} cityOnly={cityOnly} onPick={pick} onOpen={open} />}
      <ul className="py-2">
        {!uf && !q && <>
          <li>
            <button type="button" disabled={locate.isPending} onClick={() => locate.mutate()} className="flex min-h-12 w-full items-center gap-2 px-5 py-2 text-left text-sky hover:bg-raised focus-visible:-outline-offset-2">
              <LocateFixed className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />{locate.isPending ? "Procurando seu estado" : "Usar minha localização"}
            </button>
            {locate.isError && <div className="px-5 pb-2"><Alert>{locate.error.message}</Alert></div>}
          </li>
          {!cityOnly && <Row onClick={() => pick({})}>Todo o Brasil</Row>}
          {STATES.map(s => <Row key={s.uf} more onClick={() => open(s.uf)}>{s.name}</Row>)}
        </>}
        {uf && !q && !cityOnly && (regiao
          ? <Row onClick={() => pick({ uf, regiao })}>{`Toda a região: ${regionById(regiao)?.name}`}</Row>
          : <Row onClick={() => pick({ uf })}>{`Todo o estado: ${stateName(uf)}`}</Row>)}
        {uf && !showCities && regions.map(r => <Row key={r.id} more sub={`DDD ${r.ddd}`} onClick={() => open(uf, r.id)}>{r.name}</Row>)}
        {uf && showCities && found.map(c => (
          <Row key={c.id} sub={regiao ? undefined : regionById(c.regionId)?.name}
            onClick={() => pick(cityPlace(c))}>{c.name}</Row>
        ))}
      </ul>
      {uf && showCities && cities.isPending && <Spinner />}
      {uf && showCities && cities.isError && <div className="p-5"><Alert>{cities.error.message}</Alert></div>}
      {uf && showCities && cities.isSuccess && !found.length && <p className="px-5 pb-8 text-muted">Nada encontrado com “{text}”.</p>}
    </Modal>
  );
}

export function PlaceButton({ value, onChange, className = "", cityOnly, id }: {
  value: Place; onChange: (p: Place) => void; className?: string; cityOnly?: boolean; id?: string;
}) {
  const [open, setOpen] = useState(false);
  return <>
    <button id={id} type="button" onClick={() => setOpen(true)} className={`flex min-h-11 items-center gap-2 text-left ${className}`}>
      <MapPin className="size-5 shrink-0 text-sky" strokeWidth={1.75} aria-hidden />
      <span className="truncate">{cityOnly && !value.cidade ? "Escolher cidade" : placeLabel(value)}</span>
    </button>
    {open && <PlaceModal value={value} cityOnly={cityOnly} onClose={() => setOpen(false)}
      onPick={p => { if (!cityOnly) savePlace(p); onChange(p); }} />}
  </>;
}
