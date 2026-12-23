import type { IdentityRequest } from "@shared/profile";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { useState } from "react";
import { when } from "@/components/ListingCard";
import { Alert, Empty, Field, invalid, Spinner } from "@/components/ui";
import { api, ApiError } from "@/lib/api";

function Request({ r }: { r: IdentityRequest }) {
  const client = useQueryClient(), [rejecting, setRejecting] = useState(false), [note, setNote] = useState("");
  const decide = useMutation({ mutationFn: (body: object) => api(`/admin/identities/${r.userId}`, "POST", body), onSuccess: () => client.invalidateQueries() });
  const errors = decide.error instanceof ApiError ? decide.error.fields : {};
  const photo = (part: "document" | "selfie", label: string) => {
    const src = `/api/admin/identities/${r.userId}/${part}`;
    return <a href={src} target="_blank" rel="noreferrer" className="block"><img src={src} alt={`${label} de ${r.name}`} className="h-64 w-full rounded-md bg-bg object-contain" /><span className="link text-sm">{label}: ver em tamanho grande</span></a>;
  };
  return (
    <article className="panel p-4 sm:p-5" aria-label={`Identidade de ${r.name}`}>
      <div className="flex flex-wrap justify-between gap-x-4"><h2 className="break-words font-semibold">{r.name}</h2><p className="text-sm text-muted">{when(r.sentAt)}</p></div>
      <p>{r.legalName && <>{r.legalName}, </>}{r.accountType === "pj" ? "CNPJ" : "CPF"} {r.document}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">{photo("document", "Documento")}{photo("selfie", "Selfie")}</div>
      <p className="mt-3 text-sm text-muted">Confira se o nome e o número batem com o documento e se o rosto é o mesmo. As fotos são apagadas depois da decisão.</p>
      {rejecting ? (
        <form className="mt-3 space-y-3" onSubmit={e => { e.preventDefault(); decide.mutate({ action: "reject", note }); }}>
          <Field id={`motivo-${r.userId}`} label="O que a pessoa precisa corrigir" error={errors.note}><textarea id={`motivo-${r.userId}`} rows={2} maxLength={300} required className="input" value={note} onChange={e => setNote(e.target.value)} {...invalid(`motivo-${r.userId}`, errors.note)} /></Field>
          <div className="flex flex-wrap gap-2"><button className="btn-ghost text-danger" disabled={decide.isPending}>Recusar</button><button type="button" className="btn-ghost" onClick={() => setRejecting(false)}>Voltar</button></div>
        </form>
      ) : <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn-primary" disabled={decide.isPending} onClick={() => decide.mutate({ action: "approve" })}>Confirmar identidade</button><button type="button" className="btn-ghost text-danger" onClick={() => setRejecting(true)}>Não confirmar</button></div>}
      {decide.isError && <div className="mt-3"><Alert>{decide.error.message}</Alert></div>}
    </article>
  );
}

export function IdentityReview() {
  const q = useQuery({ queryKey: ["identities"], queryFn: () => api<{ requests: IdentityRequest[] }>("/admin/identities").then(r => r.requests) });
  if (q.isError) return <Alert>{q.error.message}</Alert>;
  if (!q.data) return <Spinner />;
  return q.data.length ? <ul className="space-y-3">{q.data.map(r => <li key={r.userId}><Request r={r} /></li>)}</ul>
    : <Empty icon={BadgeCheck} title="Nenhuma identidade para conferir">Quando alguém pedir o selo, aparece aqui.</Empty>;
}
