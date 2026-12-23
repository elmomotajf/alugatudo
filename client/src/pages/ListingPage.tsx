import { Picture } from "../components/Picture";
import { categoryById, subcategoryById } from "@shared/categories";
import { brDate, brl, estimate, listingPath, mainPrice, monthlyTotal, PERIODS, stockLabel, type ListingCard as Card, type ListingDetail } from "@shared/listing";
import { regionById, regionsOf, stateName } from "@shared/regions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, MapPin, MessageCircle, PackageX, Pencil, Phone, Share2, ShieldCheck, Truck } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FavoriteButton, ListingCard, Thumb, when } from "@/components/ListingCard";
import { PersonPanel } from "@/components/Person";
import { ReportButton } from "@/components/ReportButton";
import { HistoryButton } from "@/components/ListingHistory";
import { PhoneReveal } from "@/components/PhoneReveal";
import { Alert, Empty, Field, isoToday, Spinner, UnitsInput } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoginPath, useSession, useTitle } from "@/lib/session";

export const listingId = (slug = "") => Number(/(\d+)$/.exec(slug)?.[1] ?? 0);
export const useListing = (id: number) => useQuery({
  queryKey: ["listing", id], enabled: id > 0,
  queryFn: () => api<{ listing: ListingDetail }>(`/listings/${id}`).then(r => r.listing),
});

function Gallery({ l }: { l: ListingDetail }) {
  const [i, setI] = useState(0);
  const n = l.photos.length, go = (d: number) => setI((i + d + n) % n);
  if (!n) return <Thumb src={null} category={l.category} className="aspect-4/3 rounded-lg sm:aspect-21/9" />;
  const arrow = "absolute top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-bg/80 hover:bg-raised";
  return (
    <div>
      <div className="relative overflow-hidden rounded-lg bg-panel">
        <Picture src={l.photos[i]!.url} alt={`${l.title}, foto ${i + 1} de ${n}`} className="aspect-4/3 w-full object-contain" />
        {n > 1 && <>
          <button type="button" aria-label="Foto anterior" onClick={() => go(-1)} className={`${arrow} left-3`}><ChevronLeft /></button>
          <button type="button" aria-label="Próxima foto" onClick={() => go(1)} className={`${arrow} right-3`}><ChevronRight /></button>
        </>}
      </div>
      {n > 1 && <ul className="mt-2 flex gap-2 overflow-x-auto p-1">{l.photos.map((p, k) => (
        <li key={p.id}><button type="button" aria-label={`Ver foto ${k + 1}`} aria-current={k === i} onClick={() => setI(k)}
          className={`block size-18 overflow-hidden rounded-md border-2 ${k === i ? "border-sky" : "border-transparent"}`}><Picture src={p.thumb} alt="" className="size-full object-cover" /></button></li>
      ))}</ul>}
    </div>
  );
}

function Contact({ l }: { l: ListingDetail }) {
  const { user } = useSession();
  const login = useLoginPath(), navigate = useNavigate(), client = useQueryClient();
  const [from, setFrom] = useState(isoToday), [to, setTo] = useState("");
  const [custom, setCustom] = useState<string>();
  const [typed, setTyped] = useState("1");
  const many = l.quantity > 1, units = many ? Number(typed) : 1, enough = units >= 1;
  const days = from && to ? Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)) : 0;
  const valid = Boolean(days && to >= from);
  const unit = valid && enough ? estimate(l, days) : null, total = unit && unit * units;
  const what = many && enough ? ` ${units.toLocaleString("pt-BR")} ${units === 1 ? "unidade" : "unidades"}` : "";
  const text = custom ?? (valid ? `Olá! Tenho interesse em alugar${what} de ${brDate(from)} a ${brDate(to)}. Está disponível?` : `Olá! Tenho interesse em alugar${what}. Está disponível?`);

  const send = useMutation({
    mutationFn: () => api<{ id: number }>("/conversations", "POST", { listingId: l.id, body: text }),
    onSuccess: r => { void client.invalidateQueries({ queryKey: ["conversations"] }); void client.invalidateQueries({ queryKey: ["listing"] }); navigate(`/conversas/${r.id}`); },
  });

  return (
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (user) send.mutate(); else navigate(login); }}>
      <div className="grid grid-cols-2 gap-3">
        <Field id="retirada" label={l.category === "imoveis" ? "Entrada" : "Retirada"}><input id="retirada" type="date" min={isoToday()} value={from} onChange={e => { setFrom(e.target.value); if (to && to < e.target.value) setTo(""); }} className="input" /></Field>
        <Field id="devolucao" label={l.category === "imoveis" ? "Saída" : "Devolução"}><input id="devolucao" type="date" min={from || isoToday()} value={to} onChange={e => setTo(e.target.value)} className="input" /></Field>
      </div>
      {many && <Field id="quantas" label="Quantidade"
        hint={`No máximo ${l.quantity.toLocaleString("pt-BR")}${l.available < l.quantity ? `, e ${l.available.toLocaleString("pt-BR")} ${l.available === 1 ? "está livre" : "estão livres"} agora` : ""}.`}>
        <UnitsInput id="quantas" max={l.quantity} value={typed} onChange={setTyped} /></Field>}
      {total !== null && (
        <p data-testid="estimativa" className="flex items-baseline justify-between gap-3 border-y border-line py-3">
          <span>{days} {days === 1 ? "diária" : "diárias"}{many && `, ${units.toLocaleString("pt-BR")} ${units === 1 ? "unidade" : "unidades"}`}<span className="block text-sm text-muted">{units > 1 && unit ? `${brl(unit)} por unidade` : "Estimativa"}{l.deposit ? ", sem a caução" : ""}{l.condoFee || l.iptu ? ", sem condomínio e IPTU" : ""}</span></span>
          <strong className="text-xl tabular-nums">{brl(total)}</strong>
        </p>
      )}
      <Field id="mensagem" label="Mensagem"><textarea id="mensagem" rows={3} maxLength={2000} required value={text} onChange={e => setCustom(e.target.value)} className="input" /></Field>
      {send.isError && <Alert>{send.error.message}</Alert>}
      <button className="btn-primary w-full" disabled={send.isPending}><MessageCircle className="size-5" aria-hidden />{user ? "Enviar mensagem" : "Entrar para enviar mensagem"}</button>
      {l.hasPhone && (l.dealt ? <PhoneReveal listing={l} />
        : <p className="flex items-center gap-2 text-sm text-muted"><Phone className="size-4 shrink-0 text-sky" aria-hidden />O WhatsApp do anunciante aparece quando os dois confirmarem o aluguel na conversa.</p>)}
    </form>
  );
}

function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="btn-ghost" onClick={async () => {
      const url = location.href;
      // Cancelar a folha de compartilhamento também rejeita; não é erro.
      if (navigator.share) return void navigator.share({ title, url }).catch(() => {});
      await navigator.clipboard?.writeText(url).then(() => setCopied(true), () => {});
    }}><Share2 className="size-5" aria-hidden />{copied ? "Link copiado" : "Compartilhar"}</button>
  );
}

/** Falha ou lista vazia não aparecem: é só um complemento da página. */
function Similar({ id }: { id: number }) {
  const q = useQuery({ queryKey: ["listings", "similar", id], queryFn: () => api<{ items: Card[] }>(`/listings/${id}/similar`).then(r => r.items) });
  if (!q.data?.length) return null;
  return (
    <section aria-labelledby="semelhantes" className="mt-14">
      <h2 id="semelhantes" className="display text-3xl">Anúncios semelhantes</h2>
      <ul className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">{q.data.map(l => <li key={l.id} className="grid"><ListingCard listing={l} /></li>)}</ul>
    </section>
  );
}

export function ListingPage() {
  const id = listingId(useParams().slug);
  const q = useListing(id);
  const l = q.data;
  useTitle(l?.title);
  if (!id || q.isError) return (
    <div className="mx-auto max-w-3xl px-4 pt-10"><Empty icon={PackageX} title="Anúncio indisponível"><p>{q.error?.message ?? "Confira o endereço."}</p><Link to="/buscar" className="btn-primary mt-4">Ver outros anúncios</Link></Empty></div>
  );
  if (!l) return <Spinner />;
  const category = categoryById(l.category), sub = subcategoryById(l.category, l.subcategory);
  const main = mainPrice(l)!;
  const lists = (sub?.attrs ?? []).flatMap(a => { const v = l.attrs[a.key]; return Array.isArray(v) && v.length ? [[a.label, v] as const] : []; });
  const details: [string, string][] = (sub?.attrs ?? []).filter(a => a.type !== "multi" && l.attrs[a.key]).map(a => [a.label, `${l.attrs[a.key]}${a.unit ? ` ${a.unit}` : ""}`]);
  if (l.quantity > 1) details.push(["Disponível agora", l.available < l.quantity ? `${l.available.toLocaleString("pt-BR")} de ${l.quantity.toLocaleString("pt-BR")}` : l.quantity.toLocaleString("pt-BR")]);
  const crumbs: [string, string][] = [
    [stateName(l.uf), `uf=${l.uf}`],
    ...(regionsOf(l.uf).length > 1 ? [[regionById(l.regionId)!.name, `uf=${l.uf}&regiao=${l.regionId}`] as [string, string]] : []),
    [l.city, `uf=${l.uf}&regiao=${l.regionId}&cidade=${l.cityId}`],
    [category?.name ?? "", `uf=${l.uf}&regiao=${l.regionId}&cidade=${l.cityId}&categoria=${l.category}`],
  ];
  return (
    <div className="mx-auto max-w-7xl px-4 pt-5">
      <nav aria-label="Caminho" className="text-sm"><ol className="flex flex-wrap items-center gap-x-1">
        {crumbs.map(([label, qs], i) => <li key={qs} className="flex items-center gap-1">{i > 0 && <ChevronRight className="size-3.5 text-muted" aria-hidden />}<Link className="link py-1" to={`/buscar?${qs}`}>{label}</Link></li>)}
      </ol></nav>
      {l.status === "paused" && <p className="panel mt-3 px-4 py-3">Este anúncio está pausado. {l.mine ? "Só você consegue ver." : "Você vê porque é da moderação."}</p>}
      {l.status === "removed" && <p className="panel mt-3 px-4 py-3">Removido pela moderação: {l.removedReason}</p>}
      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_23rem]">
        <div className="min-w-0">
          <Gallery key={l.id} l={l} />
          <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1 basis-80">
              <h1 className="break-words text-3xl font-semibold leading-tight">{l.title}</h1>
              <p className="mt-2 flex items-center gap-1.5 text-muted"><MapPin className="size-4 shrink-0" aria-hidden />{l.neighborhood}{l.zone && `, ${l.zone}`}, {l.city}, {l.uf.toUpperCase()}</p>
              <p className="mt-1 text-sm text-muted">Publicado: {when(l.createdAt)}</p>
              {l.editedAt && <p className="text-sm text-muted">Editado: {when(l.editedAt)}. <HistoryButton path={`/listings/${l.id}/history`} label="Ver o que mudou" title="Alterações no anúncio" className="link py-1" /></p>}
            </div>
            <div className="flex gap-2"><ShareButton title={l.title} />{!l.mine && <FavoriteButton listing={l} className="border border-line" />}</div>
          </div>
          {details.length > 0 && <section aria-labelledby="det" className="mt-8">
            <h2 id="det" className="display text-2xl">Detalhes</h2>
            <dl className="mt-2 grid gap-x-8 sm:grid-cols-2">{details.map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-line py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl>
          </section>}
          {lists.map(([label, items]) => <section key={label} aria-label={label} className="mt-8">
            <h2 className="display text-2xl">{label}</h2>
            <ul className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-2">{items.map(x => <li key={x} className="flex items-center gap-2"><Check className="size-4 shrink-0 text-sky" aria-hidden />{x}</li>)}</ul>
          </section>)}
          <section aria-labelledby="desc" className="mt-8">
            <h2 id="desc" className="display text-2xl">Descrição</h2>
            <p className="mt-2 max-w-prose whitespace-pre-line break-words leading-relaxed">{l.description}</p>
          </section>
        </div>
        <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="panel p-5">
            <p className="text-3xl font-semibold tabular-nums">{brl(main.cents)}<span className="text-lg font-normal text-muted">/{main.label}{l.quantity > 1 && " por unidade"}</span></p>
            <dl className="mt-3 text-muted">
              {PERIODS.filter(p => l[p.field] && p.label !== main.label).map(p => <div key={p.id} className="flex justify-between py-1"><dt>Por {p.label}</dt><dd className="tabular-nums text-ink">{brl(l[p.field]!)}</dd></div>)}
              {([["Condomínio", l.condoFee], ["IPTU por mês", l.iptu]] as const).map(([k, v]) => v && <div key={k} className="flex justify-between py-1"><dt>{k}</dt><dd className="tabular-nums text-ink">{brl(v)}</dd></div>)}
              {monthlyTotal(l) && <div className="my-1 flex justify-between border-y border-line py-2 font-semibold text-ink"><dt>Total previsto por mês</dt><dd className="tabular-nums">{brl(monthlyTotal(l)!)}</dd></div>}
              {l.deposit && <div className="flex justify-between py-1"><dt>Caução (garantia)</dt><dd className="tabular-nums text-ink">{brl(l.deposit)}</dd></div>}
            </dl>
            {l.category !== "imoveis" && <p className="mt-2 flex items-center gap-2 text-sm"><Truck className="size-4 text-sky" strokeWidth={1.75} aria-hidden />{l.delivery ? "Entrega no local, a combinar" : "Retirada com o anunciante"}</p>}
            {stockLabel(l) && <p className="mt-3 border-t border-line pt-3 text-sky">{stockLabel(l)}{!l.available && !l.mine && <span className="block text-sm text-muted">Você pode combinar outra data com o anunciante.</span>}</p>}
            <div className="mt-5">{l.mine
              ? <Link to={`${listingPath(l)}/editar`} className="btn-primary w-full"><Pencil className="size-5" aria-hidden />Editar anúncio</Link>
              : <Contact key={l.id} l={l} />}</div>
          </div>
          <PersonPanel p={l.owner} />
          <p className="flex gap-3 px-1 text-sm text-muted"><ShieldCheck className="size-5 shrink-0 text-sky" strokeWidth={1.75} aria-hidden /><span>Veja o item pessoalmente, registre o estado dele em fotos e faça um contrato simples antes de pagar. <Link to="/seguranca" className="link">Mais dicas</Link></span></p>
          {!l.mine && l.status === "active" && <ReportButton target={{ listingId: l.id }} label="Denunciar anúncio" className="w-full text-muted" />}
        </aside>
      </div>
      <Similar id={l.id} />
    </div>
  );
}
