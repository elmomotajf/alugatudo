import { accountBadge } from "@shared/account";
import type { SearchResult } from "@shared/listing";
import type { Profile as ProfileData } from "@shared/profile";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { MailCheck } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { ListingCard, when } from "@/components/ListingCard";
import { AvatarZoom, monthYear, profilePath, Rating, Stars, Verified } from "@/components/Person";
import { ReportButton } from "@/components/ReportButton";
import { Alert, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useTitle } from "@/lib/session";

function Listings({ id }: { id: string }) {
  const q = useInfiniteQuery({
    queryKey: ["listings", "dono", id], initialPageParam: 1,
    queryFn: ({ pageParam }) => api<SearchResult>(`/listings?dono=${id}&pagina=${pageParam}`),
    getNextPageParam: last => (last.page < last.pages ? last.page + 1 : undefined),
  });
  if (q.isPending) return <Spinner />;
  if (q.isError) return <Alert>{q.error.message}</Alert>;
  const items = q.data.pages.flatMap(p => p.items);
  if (!items.length) return <p className="text-muted">Nenhum anúncio no ar agora.</p>;
  return <>
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">{items.map(l => <li key={l.id} className="grid"><ListingCard listing={l} /></li>)}</ul>
    {q.hasNextPage && <button type="button" className="btn-ghost mt-5" disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>Mostrar mais anúncios</button>}
  </>;
}

export function Profile() {
  const { id = "" } = useParams();
  const q = useQuery({ queryKey: ["profile", id], queryFn: () => api<{ profile: ProfileData }>(`/users/${encodeURIComponent(id)}`).then(r => r.profile) });
  useTitle(q.data ? q.data.name : "Perfil");
  if (q.isPending) return <Spinner />;
  if (q.isError) return <div className="mx-auto max-w-xl px-4 pt-10"><Alert>{q.error.message}</Alert></div>;
  const p = q.data;
  return (
    <div className="mx-auto max-w-7xl px-4 pt-10">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <AvatarZoom name={p.name} photo={p.photo} className="size-28 text-5xl" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <h1 className="break-words text-3xl font-semibold">{p.name}</h1>
          <p><Rating p={p} /></p>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            {p.verified && <Verified />}
            {p.emailVerified && <span className="inline-flex items-center gap-1 text-sm text-muted"><MailCheck className="size-4" aria-hidden />E-mail confirmado</span>}
          </p>
          <p className="text-muted">{accountBadge(p.accountType)}, na AlugaTudo desde {monthYear(p.since)}</p>
          {p.bio && <p className="max-w-2xl whitespace-pre-line break-words pt-2">{p.bio}</p>}
        </div>
        {p.mine ? <Link to="/conta" className="btn-ghost">Editar perfil</Link> : <ReportButton target={{ userId: p.id }} label="Denunciar perfil" className="text-muted" />}
      </header>
      <section aria-labelledby="anuncios" className="mt-12">
        <h2 id="anuncios" className="display mb-5 text-3xl">Anúncios{p.listings > 0 && ` (${p.listings})`}</h2>
        <Listings id={p.id} />
      </section>
      <section aria-labelledby="avaliacoes" className="mt-12 max-w-3xl">
        <h2 id="avaliacoes" className="display text-3xl">Avaliações{p.reviews > 0 && ` (${p.reviews})`}</h2>
        {p.list.length ? <>
          {p.reviews > p.list.length && <p className="mt-1 text-muted">As {p.list.length} mais recentes.</p>}
          <ul>{p.list.map(r => (
            <li key={r.id} className="border-b border-line py-5">
              <p className="flex flex-wrap items-center gap-x-3"><Stars value={r.rating} />
                {r.authorId ? <Link to={profilePath(r.authorId)} className="link font-medium">{r.authorName}</Link> : <span className="text-muted">Conta indisponível</span>}
                <span className="text-sm text-muted">{when(r.createdAt)}</span></p>
              {r.comment && <p className="mt-2 whitespace-pre-line break-words">{r.comment}</p>}
              <p className="mt-1 text-sm text-muted">{r.asOwner ? "Como anunciante" : "Como cliente"}, em {r.listingTitle}</p>
              {!r.mine && <ReportButton target={{ reviewId: r.id }} label="Denunciar avaliação" className="-ml-4 text-sm text-muted" />}
            </li>
          ))}</ul>
        </> : <p className="mt-3 text-muted">As avaliações aparecem aqui depois de um negócio confirmado pelos dois lados.</p>}
      </section>
    </div>
  );
}
