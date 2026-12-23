import { listingPath } from "@shared/listing";
import { reasonLabel, type Report } from "@shared/moderation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { IdentityReview } from "@/components/IdentityReview";
import { HistoryButton } from "@/components/ListingHistory";
import { profilePath } from "@/components/Person";
import { when } from "@/components/ListingCard";
import { Alert, Empty, Field, invalid, Modal, Spinner } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useRequiredUser, useTitle } from "@/lib/session";

const OUTCOME = { dismissed: "Sem irregularidade", listing_removed: "Anúncio removido", review_removed: "Avaliação removida", user_suspended: "Conta suspensa" };
const KIND = {
  listing: ["Anúncio", "Texto do anúncio quando foi denunciado"], conversation: ["Conversa", "Mensagens quando foi denunciada"],
  review: ["Avaliação", "Avaliação denunciada"], profile: ["Perfil", "Perfil quando foi denunciado"],
} as const;
const ACTIONS = {
  remove_listing: { title: "Remover anúncio", text: "Sai do ar, e o dono não consegue reativar. Todas as denúncias deste anúncio serão resolvidas." },
  suspend_user: { title: "Suspender conta", text: "A pessoa é desconectada, não entra mais e os anúncios dela são pausados. Todas as denúncias contra ela serão resolvidas." },
};

function ReportCard({ r }: { r: Report }) {
  const client = useQueryClient();
  const [action, setAction] = useState<keyof typeof ACTIONS>(), [note, setNote] = useState("");
  const onSuccess = () => { setAction(undefined); return client.invalidateQueries(); };
  const resolve = useMutation({ mutationFn: (body: object) => api(`/admin/reports/${r.id}/resolve`, "POST", body), onSuccess });
  const restore = useMutation({ mutationFn: (path: string) => api(`/admin/${path}/restore`, "POST"), onSuccess });
  const errors = resolve.error instanceof ApiError ? resolve.error.fields : {};
  const open = (a: keyof typeof ACTIONS) => { resolve.reset(); setNote(""); setAction(a); };
  return (
    <article className="panel p-4 sm:p-5" aria-label={`Denúncia ${r.id}`}>
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
        <h2 className="font-semibold">{reasonLabel(r.reason)}</h2>
        <p className="text-sm text-muted">{KIND[r.kind][0]}, {when(r.createdAt)}</p>
      </div>
      {r.details && <p className="mt-2 whitespace-pre-line break-words">{r.details}</p>}
      <dl className="mt-3 space-y-1 text-sm">
        <div><dt className="inline text-muted">Denunciado: </dt><dd className="inline">{r.reportedId ? <Link className="link" to={profilePath(r.reportedId)}>{r.reportedName}</Link> : "conta excluída"}{r.reportedSuspended && " (suspenso)"}{r.otherReports > 0 && `, com mais ${r.otherReports} ${r.otherReports === 1 ? "denúncia" : "denúncias"}`}</dd></div>
        <div><dt className="inline text-muted">Quem denunciou: </dt><dd className="inline">{r.reporterName ?? "conta excluída"}</dd></div>
        {r.listingId && r.listingTitle && <div><dt className="inline text-muted">Anúncio: </dt><dd className="inline"><Link className="link" to={listingPath({ id: r.listingId, title: r.listingTitle })}>{r.listingTitle}</Link>{r.listingStatus === "paused" ? " (pausado)" : r.listingStatus === "removed" ? " (removido)" : ""}</dd></div>}
        {r.outcome && <div><dt className="inline text-muted">Decisão: </dt><dd className="inline">{OUTCOME[r.outcome]}, por {r.resolvedBy ?? "conta excluída"}, {when(r.resolvedAt!)}</dd></div>}
      </dl>
      <details className="mt-3"><summary className="link min-h-11 cursor-pointer py-2">{KIND[r.kind][1]}</summary>
        <p className="max-h-80 overflow-y-auto whitespace-pre-line break-words rounded-md bg-bg p-3 text-sm">{r.evidence}</p></details>
      <div className="mt-3 flex flex-wrap gap-2">
        {r.reportedId && <HistoryButton path={`/admin/users/${r.reportedId}/listing-history`} label="Alterações nos anúncios" title={`Anúncios de ${r.reportedName}`} className="btn-ghost" />}
        {!r.outcome && <>
          <button type="button" className="btn-ghost" disabled={resolve.isPending} onClick={() => resolve.mutate({ action: "dismiss" })}>Sem irregularidade</button>
          {r.reviewId && <button type="button" className="btn-ghost text-danger" disabled={resolve.isPending} onClick={() => resolve.mutate({ action: "remove_review" })}>Remover avaliação</button>}
          {r.listingId && r.listingStatus !== "removed" && <button type="button" className="btn-ghost text-danger" onClick={() => open("remove_listing")}>Remover anúncio</button>}
          {r.reportedId && !r.reportedSuspended && <button type="button" className="btn-ghost text-danger" onClick={() => open("suspend_user")}>Suspender conta</button>}
        </>}
        {r.listingStatus === "removed" && <button type="button" className="btn-ghost" disabled={restore.isPending} onClick={() => restore.mutate(`listings/${r.listingId}`)}>Liberar anúncio</button>}
        {r.reportedSuspended && <button type="button" className="btn-ghost" disabled={restore.isPending} onClick={() => restore.mutate(`users/${r.reportedId}`)}>Reativar conta</button>}
      </div>
      {!action && (resolve.error ?? restore.error) && <div className="mt-3"><Alert>{(resolve.error ?? restore.error)!.message}</Alert></div>}
      {action && <Modal title={ACTIONS[action].title} onClose={() => setAction(undefined)}>
        <form className="space-y-4 p-5" onSubmit={e => { e.preventDefault(); resolve.mutate({ action, note }); }}>
          <p>{ACTIONS[action].text}</p>
          <Field id="nota" label="Motivo" error={errors.note} hint="A pessoa denunciada vai ler este texto. Não diga quem denunciou.">
            <textarea id="nota" rows={3} maxLength={500} required className="input" value={note} onChange={e => setNote(e.target.value)} {...invalid("nota", errors.note)} /></Field>
          {resolve.isError && <Alert>{resolve.error.message}</Alert>}
          <button className="btn-ghost w-full border-danger text-danger" disabled={resolve.isPending}>{ACTIONS[action].title}</button>
        </form>
      </Modal>}
    </article>
  );
}

export function Moderation() {
  useTitle("Moderação");
  const user = useRequiredUser(), [params] = useSearchParams();
  const resolved = params.get("situacao") === "resolvidas", identities = params.get("situacao") === "identidades";
  const q = useQuery({
    queryKey: ["reports", resolved], enabled: Boolean(user?.admin) && !identities,
    queryFn: () => api<{ reports: Report[]; total: number }>(`/admin/reports${resolved ? "?situacao=resolvidas" : ""}`),
  });
  if (!user) return <Spinner />;
  const tab = (on: boolean) => `btn ${on ? "bg-raised" : "text-muted hover:bg-raised"}`;
  return (
    <div className="mx-auto max-w-4xl px-4 pt-10">
      <h1 className="display text-4xl">Moderação</h1>
      {!user.admin ? <p className="mt-4 text-muted">Esta área é restrita à equipe de moderação.</p> : <>
        <nav aria-label="Situação" className="mb-5 mt-4 flex gap-2">
          <Link to="/moderacao" className={tab(!resolved && !identities)} aria-current={resolved || identities ? undefined : "page"}>Abertas</Link>
          <Link to="/moderacao?situacao=resolvidas" className={tab(resolved)} aria-current={resolved ? "page" : undefined}>Resolvidas</Link>
          <Link to="/moderacao?situacao=identidades" className={tab(identities)} aria-current={identities ? "page" : undefined}>Identidades</Link>
        </nav>
        {identities ? <IdentityReview /> : q.isError ? <Alert>{q.error.message}</Alert> : !q.data ? <Spinner /> : q.data.reports.length ? <>
          {q.data.total > q.data.reports.length && <p className="mb-3 text-muted">Mostrando {q.data.reports.length} de {q.data.total}, {resolved ? "das mais recentes" : "das mais antigas"}.</p>}
          <ul className="space-y-3">{q.data.reports.map(r => <li key={r.id}><ReportCard r={r} /></li>)}</ul>
        </> : <Empty icon={ShieldCheck} title={resolved ? "Nenhuma denúncia resolvida" : "Nenhuma denúncia aberta"}>{resolved ? "As decisões ficam guardadas aqui por 1 ano." : "Quando alguém denunciar um anúncio, uma conversa, um perfil ou uma avaliação, aparece aqui."}</Empty>}
      </>}
    </div>
  );
}
