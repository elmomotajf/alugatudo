import type { SessionUser } from "@shared/listing";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Alert, Field, invalid } from "@/components/ui";
import { api, ApiError } from "@/lib/api";

function useCountdown(until: number) {
  const [now, setNow] = useState(Date.now);
  const left = Math.max(0, Math.ceil((until - now) / 1000)), running = left > 0;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return Math.min(left, 60);
}

/** Reenvia o link de confirmação e deixa corrigir um e-mail digitado errado. */
export function ConfirmEmail({ user }: { user: SessionUser }) {
  const client = useQueryClient();
  const [email, setEmail] = useState(user.email), [editing, setEditing] = useState(false);
  const send = useMutation({
    mutationFn: () => api<{ user: SessionUser }>("/auth/confirm/send", "POST", { email }),
    onSuccess: r => { client.setQueryData(["me"], r.user); setEditing(false); },
  });
  // A espera vem do servidor, então continua certa ao recarregar a página ou abrir em outra tela.
  const wait = useCountdown((client.getQueryState(["me"])?.dataUpdatedAt ?? 0) + user.emailWait * 1000);
  const waiting = wait > 0 && (!editing || email.trim().toLowerCase() === user.email);
  const errors = send.error instanceof ApiError ? send.error.fields : {};
  return (
    <section aria-label="Confirmação de e-mail" className="panel space-y-4 px-4 py-4">
      <div><h2 className="text-lg font-semibold">Confirme seu e-mail</h2>
        <p className="text-muted">Enviamos um link para <strong className="break-all text-ink">{user.email}</strong>. Abra-o para anunciar, conversar e ver telefones. Não chegou? Olhe a caixa de spam.</p></div>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (!waiting) send.mutate(); }}>
        {editing && <Field id="new-email" label="E-mail correto" error={errors.email}><input id="new-email" type="email" autoComplete="email" required className="input" value={email} onChange={e => setEmail(e.target.value)} {...invalid("new-email", errors.email)} /></Field>}
        {send.isError && <Alert>{send.error.message}</Alert>}
        {send.isSuccess && !editing && <p role="status" className="text-sky">Link enviado. Ele chega em alguns minutos.</p>}
        <div className="flex flex-wrap gap-3">
          <button className="btn-primary" disabled={send.isPending || waiting}>{waiting ? `Enviar de novo em ${wait} s` : editing ? "Salvar e enviar" : "Enviar de novo"}</button>
          {!editing && <button type="button" className="btn-ghost" onClick={() => { send.reset(); setEditing(true); }}>Corrigir e-mail</button>}
        </div>
      </form>
    </section>
  );
}
