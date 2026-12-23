import { listingPath, type ChatMessage, type ConversationSummary } from "@shared/listing";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, MessagesSquare, SendHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Thumb, when } from "@/components/ListingCard";
import { Deal } from "@/components/Deal";
import { Avatar, profilePath } from "@/components/Person";
import { HistoryButton } from "@/components/ListingHistory";
import { PhoneReveal } from "@/components/PhoneReveal";
import { ReportButton } from "@/components/ReportButton";
import { Alert, Empty, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useRequiredUser, useTitle } from "@/lib/session";

function Thread({ id }: { id: string }) {
  const client = useQueryClient();
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const q = useQuery({
    queryKey: ["conversation", id], refetchInterval: 4000,
    queryFn: () => api<{ conversation: ConversationSummary; messages: ChatMessage[] }>(`/conversations/${id}`),
  });
  const send = useMutation({
    mutationFn: (body: string) => api(`/conversations/${id}/messages`, "POST", { body }),
    onSuccess: () => { setText(""); return Promise.all([client.invalidateQueries({ queryKey: ["conversation", id] }), client.invalidateQueries({ queryKey: ["conversations"] })]); },
  });
  const last = q.data?.messages.at(-1)?.id;
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
    // Abrir a conversa marca como lida: atualiza a lista e o contador do topo.
    if (last) { void client.invalidateQueries({ queryKey: ["conversations"] }); void client.invalidateQueries({ queryKey: ["me"] }); }
  }, [last, client]);
  if (q.isError && !q.data) return <div className="p-4"><Alert>{q.error.message}</Alert></div>;
  if (!q.data) return <Spinner />;
  const { conversation: c, messages } = q.data;
  const submit = () => { if (text.trim() && !send.isPending) send.mutate(text.trim()); };
  return <>
    <div className="flex items-center gap-3 border-b border-line p-3">
      <Link to="/conversas" aria-label="Voltar às conversas" className="btn px-2 md:hidden"><ChevronLeft /></Link>
      <Link to={profilePath(c.other.id)} tabIndex={-1} aria-hidden><Avatar name={c.other.name} photo={c.other.photo} /></Link>
      <div className="min-w-0 flex-1"><h1 className="font-semibold"><Link to={profilePath(c.other.id)} className="hover:underline">{c.other.name}</Link></h1><Link to={listingPath({ id: c.listingId, title: c.listingTitle })} className="link block truncate text-sm">{c.listingTitle}</Link></div>
      <ReportButton target={{ conversationId: c.id }} label="Denunciar" className="shrink-0 px-3 text-sm text-muted" />
    </div>
    {c.changed.length > 0 && <p role="status" className="border-b border-line bg-raised px-3 py-2 text-sm">O anunciante alterou este anúncio depois que vocês começaram a conversar: {c.changed.join(", ")}. <HistoryButton path={`/listings/${c.listingId}/history`} label="Ver o que mudou" title="Alterações no anúncio" className="link" /></p>}
    <Deal c={c} />
    {c.hasPhone && (c.deal === "done" ? <PhoneReveal listing={{ id: c.listingId, title: c.listingTitle }} className="border-b border-line p-3" />
      : <p className="border-b border-line px-3 py-2 text-sm text-muted">O WhatsApp do anunciante aparece quando os dois confirmarem o aluguel.</p>)}
    <div role="log" aria-label="Mensagens" className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
      {messages.map(m => (
        <div key={m.id} className={`w-fit max-w-[80%] rounded-lg px-3 py-2 ${m.mine ? "ml-auto bg-brand text-white" : "bg-raised"}`}>
          <p className="whitespace-pre-line break-words"><span className="sr-only">{m.mine ? "Você: " : `${c.other.name}: `}</span>{m.body}</p>
          <p className={`text-right text-xs ${m.mine ? "text-white" : "text-muted"}`}>{when(m.createdAt)}</p>
        </div>
      ))}
      <div ref={end} />
    </div>
    {send.isError && <Alert>{send.error.message}</Alert>}
    <form className="flex items-end gap-2 border-t border-line p-3" onSubmit={e => { e.preventDefault(); submit(); }}>
      <textarea aria-label="Mensagem" placeholder="Escreva uma mensagem" rows={1} maxLength={2000} value={text} onChange={e => setText(e.target.value)} className="input resize-none"
        onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }} />
      <button aria-label="Enviar" className="btn-primary px-3" disabled={send.isPending || !text.trim()}><SendHorizontal className="size-5" /></button>
    </form>
  </>;
}

export function Chat() {
  useTitle("Conversas");
  const { id } = useParams();
  const user = useRequiredUser();
  const q = useQuery({
    queryKey: ["conversations"], enabled: Boolean(user), refetchInterval: 15_000,
    queryFn: () => api<{ conversations: ConversationSummary[] }>("/conversations").then(r => r.conversations),
  });
  if (!user) return <Spinner />;
  return (
    <div className="mx-auto max-w-6xl px-4 pt-6">
      <h1 className={`display mb-4 text-4xl ${id ? "max-md:hidden" : ""}`}>Conversas</h1>
      {q.isError ? <Alert>{q.error.message}</Alert> : !q.data ? <Spinner /> : !q.data.length && !id
        ? <Empty icon={MessagesSquare} title="Nenhuma conversa ainda">Quando você falar com um anunciante, ou alguém se interessar pelo seu anúncio, a conversa aparece aqui.</Empty>
        : (
          <div className="panel grid h-[calc(100dvh-13rem)] min-h-96 overflow-hidden md:grid-cols-[20rem_1fr]">
            <ul className={`overflow-y-auto border-line md:border-r ${id ? "max-md:hidden" : ""}`}>
              {q.data.map(c => (
                <li key={c.id}><Link to={`/conversas/${c.id}`} aria-current={String(c.id) === id ? "page" : undefined}
                  className={`flex gap-3 border-b border-line p-3 hover:bg-raised focus-visible:-outline-offset-2 ${String(c.id) === id ? "bg-raised" : ""}`}>
                  <Thumb src={c.thumb} category={c.category} className="size-14 shrink-0 rounded-md" />
                  <span className="min-w-0 flex-1"><span className="flex justify-between gap-2"><span className="truncate font-medium">{c.other.name}</span><span className="shrink-0 text-sm text-muted">{when(c.lastAt)}</span></span>
                    <span className="block truncate text-sm text-sky">{c.listingTitle}</span>
                    <span className={`block truncate text-sm ${c.unread ? "font-semibold" : "text-muted"}`}>{c.lastMessage}</span></span>
                </Link></li>
              ))}
            </ul>
            <section aria-label="Conversa" className={`flex min-h-0 min-w-0 flex-col ${id ? "" : "max-md:hidden"}`}>
              {id ? <Thread key={id} id={id} /> : <p className="m-auto text-muted">Escolha uma conversa ao lado.</p>}
            </section>
          </div>
        )}
    </div>
  );
}
