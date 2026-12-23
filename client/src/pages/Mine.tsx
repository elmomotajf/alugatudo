import { brDate, listingPath, stockLabel, type ListingCard as Card } from "@shared/listing";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, PackagePlus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { ListingCard, Price, Thumb } from "@/components/ListingCard";
import { Alert, Empty, Modal, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useRequiredUser, useTitle } from "@/lib/session";

const useMine = (key: "listings" | "favorites", on: boolean) => useQuery({
  queryKey: [key === "favorites" ? "favorites" : "my-listings"], enabled: on, queryFn: () => api<{ items: Card[] }>(`/me/${key}`).then(r => r.items),
});

function MyRow({ l }: { l: Card }) {
  const client = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const onSuccess = () => client.invalidateQueries();
  const status = useMutation({ mutationFn: () => api(`/listings/${l.id}/status`, "PATCH", { status: l.status === "active" ? "paused" : "active" }), onSuccess });
  const remove = useMutation({ mutationFn: () => api(`/listings/${l.id}`, "DELETE"), onSuccess });
  const error = status.error ?? remove.error;
  return (
    <article className="panel overflow-hidden">
      <div className="flex">
        <Thumb src={l.thumb} category={l.category} className="w-28 shrink-0 sm:w-44" />
        <div className="min-w-0 flex-1 p-4">
          <h2 className="font-medium"><Link to={listingPath(l)} className="hover:underline">{l.title}</Link></h2>
          <Price listing={l} />
          <p className="text-sm text-muted">{l.city}, {l.uf.toUpperCase()}. {l.status === "active" ? "No ar" : l.status === "paused" ? "Pausado" : "Removido"}</p>
          {l.removedReason && <p className="mt-1 text-sm text-danger">Removido pela moderação: {l.removedReason} <Link to="/termos" className="link">Como contestar</Link></p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to={`${listingPath(l)}/editar`} className="btn-ghost">Editar</Link>
            {l.status !== "removed" && <button type="button" className="btn-ghost" disabled={status.isPending} onClick={() => status.mutate()}>{l.status === "active" ? "Pausar" : "Reativar"}</button>}
            {!l.heldUntil && <button type="button" className="btn-ghost text-danger" onClick={() => setConfirm(true)}>Excluir</button>}
          </div>
          {l.quantity > 1 && stockLabel(l) && <p className="mt-1 text-sm text-sky">{stockLabel(l)}</p>}
          {l.heldUntil && <p className="mt-2 text-sm text-muted">{l.rentedUntil ? `${l.quantity > 1 ? "Tem unidades alugadas" : "Alugado"} até ${brDate(l.rentedUntil)}.` : "O cliente ainda pode avaliar este aluguel."} Pode ser excluído depois de {brDate(l.heldUntil)}. Para tirar do ar, use Pausar.</p>}
        </div>
      </div>
      {error && <Alert>{error.message}</Alert>}
      {confirm && <Modal title="Excluir anúncio?" onClose={() => setConfirm(false)}>
        <div className="p-5"><p>“{l.title}”, as fotos e as conversas dele serão apagados. Para só tirar do ar, use Pausar.</p>
          <button type="button" className="btn-ghost mt-5 w-full border-danger text-danger" disabled={remove.isPending} onClick={() => remove.mutate()}>Excluir anúncio</button></div>
      </Modal>}
    </article>
  );
}

export function MyListings() {
  useTitle("Meus anúncios");
  const user = useRequiredUser(), q = useMine("listings", Boolean(user));
  return (
    <div className="mx-auto max-w-4xl px-4 pt-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4"><h1 className="display text-4xl">Meus anúncios</h1><Link to="/anunciar" className="btn-primary">Novo anúncio</Link></div>
      {q.isError ? <Alert>{q.error.message}</Alert> : !q.data ? <Spinner /> : q.data.length
        ? <ul className="space-y-3">{q.data.map(l => <li key={l.id}><MyRow l={l} /></li>)}</ul>
        : <Empty icon={PackagePlus} title="Você ainda não anunciou nada">Aquela furadeira parada no armário pode render uma diária.</Empty>}
    </div>
  );
}

export function Favorites() {
  useTitle("Favoritos");
  const user = useRequiredUser(), q = useMine("favorites", Boolean(user));
  return (
    <div className="mx-auto max-w-4xl px-4 pt-10">
      <h1 className="display mb-6 text-4xl">Favoritos</h1>
      {q.isError ? <Alert>{q.error.message}</Alert> : !q.data ? <Spinner /> : q.data.length
        ? <ul className="space-y-3">{q.data.map(l => <li key={l.id}><ListingCard row listing={l} /></li>)}</ul>
        : <Empty icon={Heart} title="Nenhum favorito">Toque no coração de um anúncio para guardar aqui.</Empty>}
    </div>
  );
}
