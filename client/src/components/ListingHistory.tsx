import { listingPath } from "@shared/listing";
import type { ListingEvent } from "@shared/history";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Alert, Modal, Spinner } from "@/components/ui";
import { api } from "@/lib/api";

const ACTION = { created: "Publicado", edited: "Editado", paused: "Pausado", resumed: "Reativado", deleted: "Excluído" };
const moment = (iso: string) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Botão que abre as mudanças de um anúncio ou, para a moderação, de todos os anúncios de uma pessoa. */
export function HistoryButton({ path, label, title, className }: { path: string; label: string; title: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>
    {open && <Modal title={title} onClose={() => setOpen(false)}><History path={path} titles={path.startsWith("/admin")} /></Modal>}
  </>;
}

function History({ path, titles }: { path: string; titles: boolean }) {
  const q = useQuery({ queryKey: ["history", path], staleTime: 0, queryFn: () => api<{ events: ListingEvent[] }>(path).then(r => r.events) });
  if (q.isError) return <div className="p-5"><Alert>{q.error.message}</Alert></div>;
  if (!q.data) return <Spinner />;
  if (!q.data.length) return <p className="p-5 text-muted">Nenhuma alteração registrada.</p>;
  return <ol className="px-5 pb-5">{q.data.map(e => (
    <li key={e.id} className="border-b border-line py-4 last:border-0">
      <p className="font-medium">{ACTION[e.action]} em {moment(e.createdAt)}</p>
      {titles && <p className="text-sm">{e.action === "deleted" ? e.title : <a className="link" href={listingPath({ id: e.listingId, title: e.title })}>{e.title}</a>}</p>}
      {e.changes.length > 0 && <dl className="mt-2 space-y-3 text-sm">{e.changes.map(c => (
        <div key={c.field}><dt className="text-muted">{c.label}</dt>
          {c.hidden ? <dd>Texto alterado. O texto anterior aparece para quem conversa com o anunciante.</dd> : <>
            <dd className="whitespace-pre-line break-words"><span className="text-muted">Antes: </span>{c.from ?? "não informado"}</dd>
            {e.action !== "deleted" && <dd className="whitespace-pre-line break-words"><span className="text-muted">Depois: </span>{c.to ?? "não informado"}</dd>}</>}
        </div>))}</dl>}
    </li>))}</ol>;
}
