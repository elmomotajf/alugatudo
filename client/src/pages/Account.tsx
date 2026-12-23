import type { SessionUser } from "@shared/listing";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Heart, LayoutList, LogOut, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ConfirmEmail } from "@/components/ConfirmEmail";
import { Alert, Field, formatPhone, invalid, Spinner } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useRequiredUser, useTitle } from "@/lib/session";

function Profile({ user }: { user: SessionUser }) {
  const client = useQueryClient(), navigate = useNavigate();
  const [name, setName] = useState(user.name), [phone, setPhone] = useState(formatPhone(user.phone ?? ""));
  const save = useMutation({
    mutationFn: () => api<{ user: SessionUser }>("/auth/me", "PATCH", { name, phone }),
    onSuccess: r => { client.setQueryData(["me"], r.user); },
  });
  const logout = useMutation({
    mutationFn: () => api("/auth/logout", "POST"),
    onSuccess: () => { navigate("/"); client.clear(); client.setQueryData(["me"], null); },
  });
  const errors = save.error instanceof ApiError ? save.error.fields : {};
  const row = "flex min-h-14 w-full items-center gap-3 border-b border-line text-left hover:text-sky";
  return <>
    {!user.emailVerified && <div className="mt-6"><ConfirmEmail user={user} /></div>}
    <nav aria-label="Sua conta" className="mt-6">
      <Link to="/meus-anuncios" className={row}><LayoutList className="size-5 text-sky" strokeWidth={1.75} aria-hidden />Meus anúncios<ChevronRight className="ml-auto size-4 text-muted" aria-hidden /></Link>
      <Link to="/favoritos" className={row}><Heart className="size-5 text-sky" strokeWidth={1.75} aria-hidden />Favoritos<ChevronRight className="ml-auto size-4 text-muted" aria-hidden /></Link>
      {user.admin && <Link to="/moderacao" className={row}><ShieldAlert className="size-5 text-sky" strokeWidth={1.75} aria-hidden />Moderação{user.openReports > 0 && ` (${user.openReports} em aberto)`}<ChevronRight className="ml-auto size-4 text-muted" aria-hidden /></Link>}
    </nav>
    <form className="mt-10 space-y-5" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
      <h2 className="text-xl font-semibold">Seus dados</h2>
      <dl className="text-muted">
        <div><dt className="inline">E-mail: </dt><dd className="inline text-ink">{user.email}</dd></div>
        {user.legalName && <div><dt className="inline">Razão social: </dt><dd className="inline text-ink">{user.legalName}</dd></div>}
        {user.document && <div><dt className="inline">{user.accountType === "pj" ? "CNPJ" : "CPF"}: </dt><dd className="inline text-ink">{user.document}</dd></div>}
      </dl>
      <Field id="name" label={user.accountType === "pj" ? "Nome fantasia" : "Nome"} error={errors.name}><input id="name" autoComplete="name" className="input" value={name} onChange={e => setName(e.target.value)} {...invalid("name", errors.name)} /></Field>
      <Field id="phone" label="Telefone ou WhatsApp" optional error={errors.phone} hint="Já vem preenchido nos próximos anúncios.">
        <input id="phone" type="tel" autoComplete="tel-national" className="input" value={phone} onChange={e => setPhone(formatPhone(e.target.value))} {...invalid("phone", errors.phone)} /></Field>
      {save.isError && <Alert>{save.error.message}</Alert>}
      <div className="flex items-center gap-4"><button className="btn-primary" disabled={save.isPending}>Salvar dados</button><span role="status" className="text-sky">{save.isSuccess && "Dados salvos"}</span></div>
    </form>
    <p className="mt-6"><Link to="/recuperar-senha" className="link inline-flex min-h-11 items-center">Trocar a senha por e-mail</Link></p>
    <button type="button" className="btn-ghost mt-8" disabled={logout.isPending} onClick={() => logout.mutate()}><LogOut className="size-5" aria-hidden />Sair da conta</button>
  </>;
}

export function Account() {
  useTitle("Sua conta");
  const user = useRequiredUser();
  return <div className="mx-auto max-w-xl px-4 pt-10"><h1 className="display text-4xl">Sua conta</h1>{user ? <Profile user={user} /> : <Spinner />}</div>;
}
