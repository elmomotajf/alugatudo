import { REPORT_REASONS } from "@shared/moderation";
import { useMutation } from "@tanstack/react-query";
import { Flag } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Field, invalid, Modal } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useLoginPath, useSession } from "@/lib/session";

type Target = { listingId: number } | { conversationId: number } | { reviewId: number } | { userId: string };

function ReportForm({ target, onClose }: { target: Target; onClose: () => void }) {
  const [reason, setReason] = useState(""), [details, setDetails] = useState("");
  const send = useMutation({ mutationFn: () => api("/reports", "POST", { ...target, reason, details }) });
  const errors = send.error instanceof ApiError ? send.error.fields : {};
  if (send.isSuccess) return (
    <div className="p-5" role="status">
      <p className="font-medium">Denúncia recebida</p>
      <p className="mt-2 text-muted">Vamos analisar. A outra pessoa não fica sabendo quem denunciou. Se você perdeu dinheiro, avise seu banco agora e registre um boletim de ocorrência.</p>
      <button type="button" className="btn-primary mt-5 w-full" onClick={onClose}>Fechar</button>
    </div>
  );
  return (
    <form className="space-y-5 p-5" onSubmit={e => { e.preventDefault(); send.mutate(); }}>
      <fieldset><legend className="mb-1.5 font-medium">Qual é o problema?</legend>
        {REPORT_REASONS.map(r => (
          <label key={r.id} className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="radio" name="motivo" required className="size-4 shrink-0 accent-brand" checked={reason === r.id} onChange={() => setReason(r.id)} />{r.label}
          </label>
        ))}
      </fieldset>
      <Field id="detalhes" label="Conte o que aconteceu" optional={reason !== "outro"} error={errors.details}>
        <textarea id="detalhes" rows={4} maxLength={1000} required={reason === "outro"} className="input" value={details} onChange={e => setDetails(e.target.value)} {...invalid("detalhes", errors.details)} />
      </Field>
      {"conversationId" in target && <p className="text-sm text-muted">A equipe vai ler as últimas 30 mensagens desta conversa para analisar.</p>}
      {send.isError && <Alert>{send.error.message}</Alert>}
      <button className="btn-primary w-full" disabled={send.isPending}>Enviar denúncia</button>
    </form>
  );
}

export function ReportButton({ target, label, className = "" }: { target: Target; label: string; className?: string }) {
  const { user } = useSession(), login = useLoginPath(), navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={`btn hover:bg-raised ${className}`} onClick={() => (user ? setOpen(true) : navigate(login))}><Flag className="size-4" aria-hidden />{label}</button>
    {open && <Modal title={label} onClose={() => setOpen(false)}><ReportForm target={target} onClose={() => setOpen(false)} /></Modal>}
  </>;
}
