import { PASSWORD_HINT } from "@shared/account";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Alert, Field, invalid, Spinner } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useTitle } from "@/lib/session";

const errorsOf = (e: Error | null) => (e instanceof ApiError ? e.fields : {});

export function ForgotPassword() {
  useTitle("Recuperar senha");
  const [email, setEmail] = useState("");
  const send = useMutation({ mutationFn: () => api("/auth/forgot", "POST", { email }) });
  const errors = errorsOf(send.error);
  return (
    <div className="mx-auto max-w-md px-4 pt-14">
      <h1 className="display text-4xl">Recuperar senha</h1>
      {send.isSuccess ? <div role="status" className="mt-4 space-y-3">
        <p>Se existir uma conta com <strong className="break-all">{email.trim()}</strong>, o link para criar uma nova senha chega em alguns minutos.</p>
        <p className="text-muted">Ele vale por 1 hora. Não chegou? Olhe a caixa de spam e confira se o e-mail está certo.</p>
        <button type="button" className="btn-ghost" onClick={() => send.reset()}>Usar outro e-mail</button>
      </div> : <>
        <p className="mt-2 text-muted">Informe o e-mail da conta. Enviaremos um link para você criar uma nova senha.</p>
        <form className="mt-8 space-y-5" onSubmit={e => { e.preventDefault(); send.mutate(); }}>
          <Field id="email" label="E-mail" error={errors.email}><input id="email" type="email" autoComplete="email" required className="input" value={email} onChange={e => setEmail(e.target.value)} {...invalid("email", errors.email)} /></Field>
          {send.isError && <Alert>{send.error.message}</Alert>}
          <button className="btn-primary w-full" disabled={send.isPending}>Enviar link</button>
        </form>
      </>}
      <p className="mt-6"><Link to="/entrar" className="link inline-flex min-h-11 items-center">Voltar para entrar</Link></p>
    </div>
  );
}

export function NewPassword() {
  useTitle("Criar nova senha");
  const token = useLocation().hash.slice(1), client = useQueryClient();
  const [password, setPassword] = useState("");
  const save = useMutation({
    mutationFn: () => api("/auth/reset", "POST", { token, password }),
    // A troca encerra todas as sessões, inclusive a deste navegador.
    onSuccess: () => { client.clear(); client.setQueryData(["me"], null); },
  });
  const errors = errorsOf(save.error);
  const again = <Link to="/recuperar-senha" className="btn-ghost mt-6">Pedir outro link</Link>;
  return (
    <div className="mx-auto max-w-md px-4 pt-14">
      <h1 className="display text-4xl">Criar nova senha</h1>
      {save.isSuccess ? <div role="status" className="mt-4">
        <p>Senha trocada. Todos os aparelhos foram desconectados.</p>
        <Link to="/entrar" className="btn-primary mt-6">Entrar com a nova senha</Link>
      </div> : !token ? <><p className="mt-4">Este link está incompleto. Abra o do e-mail de novo ou peça outro.</p>{again}</> : <>
        <form className="mt-8 space-y-5" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
          <Field id="password" label="Nova senha" error={errors.password} hint={PASSWORD_HINT}>
            <input id="password" type="password" autoComplete="new-password" required className="input" value={password} onChange={e => setPassword(e.target.value)} {...invalid("password", errors.password)} /></Field>
          {save.isError && <Alert>{save.error.message}</Alert>}
          <button className="btn-primary w-full" disabled={save.isPending}>Salvar nova senha</button>
        </form>
        {save.isError && !errors.password && again}
      </>}
    </div>
  );
}

export function ConfirmPage() {
  useTitle("Confirmar e-mail");
  const token = useLocation().hash.slice(1), client = useQueryClient();
  const { mutate, isSuccess, error } = useMutation({
    mutationFn: () => api("/auth/confirm", "POST", { token }),
    // A sessão pode ter sido pedida antes da confirmação e voltar depois dela, já velha.
    onSuccess: async () => { await client.cancelQueries({ queryKey: ["me"] }); await client.invalidateQueries({ queryKey: ["me"] }); },
  });
  useEffect(() => { mutate(); }, [mutate]);
  return (
    <div className="mx-auto max-w-md px-4 pt-14">
      <h1 className="display text-4xl">Confirmar e-mail</h1>
      {isSuccess ? <div role="status" className="mt-4"><p>E-mail confirmado. Agora você já pode anunciar e conversar.</p>
        <div className="mt-6 flex flex-wrap gap-3"><Link to="/anunciar" className="btn-primary">Anunciar grátis</Link><Link to="/buscar" className="btn-ghost">Buscar anúncios</Link></div></div>
        : error ? <div className="mt-4 space-y-6"><Alert>{error.message}</Alert><Link to="/conta" className="btn-ghost">Pedir outro link</Link></div>
        : <Spinner label="Confirmando" />}
    </div>
  );
}
