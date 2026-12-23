import { PASSWORD_HINT } from "@shared/account";
import { company } from "@shared/company";
import { contactProblem } from "@shared/contact-filter";
import type { SessionUser } from "@shared/listing";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Heart, LayoutList, LogOut, ShieldAlert, UserRound } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { profilePath } from "@/components/Person";
import { IdentitySettings, PhotoSettings } from "@/components/ProfileSettings";
import { ConfirmEmail } from "@/components/ConfirmEmail";
import { Alert, Field, formatPhone, invalid, Spinner } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useRequiredUser, useTitle } from "@/lib/session";

function Security({ email }: { email: string }) {
  const [current, setCurrent] = useState(""), [password, setPassword] = useState("");
  const save = useMutation({
    mutationFn: () => api("/auth/password", "POST", { current, password }),
    onSuccess: () => { setCurrent(""); setPassword(""); },
  });
  const errors = save.error instanceof ApiError ? save.error.fields : {};
  return (
    <form className="mt-12 space-y-5" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
      <h2 className="text-xl font-semibold">Trocar a senha</h2>
      {/* Diz ao gerenciador de senhas de qual conta é a senha nova. */}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <Field id="current" label="Senha atual" error={errors.current}><input id="current" type="password" autoComplete="current-password" required className="input" value={current} onChange={e => setCurrent(e.target.value)} {...invalid("current", errors.current)} /></Field>
      <Field id="password" label="Nova senha" error={errors.password} hint={PASSWORD_HINT}><input id="password" type="password" autoComplete="new-password" required className="input" value={password} onChange={e => setPassword(e.target.value)} {...invalid("password", errors.password)} /></Field>
      {save.isError && <Alert>{save.error.message}</Alert>}
      <div className="flex flex-wrap items-center gap-4"><button className="btn-primary" disabled={save.isPending}>Trocar senha</button><span role="status" className="text-sky">{save.isSuccess && "Senha trocada. Os outros aparelhos foram desconectados."}</span></div>
      <p><Link to="/recuperar-senha" className="link inline-flex min-h-11 items-center">Não lembro a senha atual</Link></p>
    </form>
  );
}

function Profile({ user }: { user: SessionUser }) {
  const client = useQueryClient(), navigate = useNavigate();
  const [phone, setPhone] = useState(formatPhone(user.phone ?? "")), [bio, setBio] = useState(user.bio ?? "");
  const save = useMutation({
    mutationFn: () => api<{ user: SessionUser }>("/auth/me", "PATCH", { phone, bio }),
    onSuccess: r => { client.setQueryData(["me"], r.user); void client.invalidateQueries({ queryKey: ["profile"] }); },
  });
  const logout = useMutation({
    mutationFn: (path: "/auth/logout" | "/auth/logout-all") => api(path, "POST"),
    onSuccess: () => { navigate("/"); client.clear(); client.setQueryData(["me"], null); },
  });
  const errors = save.error instanceof ApiError ? save.error.fields : {};
  const bioError = contactProblem(bio) ?? errors.bio;
  const row = "flex min-h-14 w-full items-center gap-3 border-b border-line text-left hover:text-sky";
  return <>
    {!user.emailVerified && <div className="mt-6"><ConfirmEmail user={user} /></div>}
    <PhotoSettings user={user} />
    <nav aria-label="Sua conta" className="mt-6">
      <Link to={profilePath(user.id)} className={row}><UserRound className="size-5 text-sky" strokeWidth={1.75} aria-hidden />Ver meu perfil<ChevronRight className="ml-auto size-4 text-muted" aria-hidden /></Link>
      <Link to="/meus-anuncios" className={row}><LayoutList className="size-5 text-sky" strokeWidth={1.75} aria-hidden />Meus anúncios<ChevronRight className="ml-auto size-4 text-muted" aria-hidden /></Link>
      <Link to="/favoritos" className={row}><Heart className="size-5 text-sky" strokeWidth={1.75} aria-hidden />Favoritos<ChevronRight className="ml-auto size-4 text-muted" aria-hidden /></Link>
      {user.admin && <Link to="/moderacao" className={row}><ShieldAlert className="size-5 text-sky" strokeWidth={1.75} aria-hidden />Moderação{user.openReports > 0 && ` (${user.openReports} em aberto)`}<ChevronRight className="ml-auto size-4 text-muted" aria-hidden /></Link>}
    </nav>
    <form className="mt-10 space-y-5" onSubmit={e => { e.preventDefault(); if (contactProblem(bio)) document.getElementById("bio")?.focus(); else save.mutate(); }}>
      <h2 className="text-xl font-semibold">Seus dados</h2>
      <dl className="text-muted">
        <div><dt className="inline">{user.accountType === "pj" ? "Nome fantasia" : "Nome"}: </dt><dd className="inline text-ink">{user.name}</dd></div>
        <div><dt className="inline">E-mail: </dt><dd className="inline text-ink">{user.email}</dd></div>
        {user.legalName && <div><dt className="inline">Razão social: </dt><dd className="inline text-ink">{user.legalName}</dd></div>}
        {user.document && <div><dt className="inline">{user.accountType === "pj" ? "CNPJ" : "CPF"}: </dt><dd className="inline text-ink">{user.document}</dd></div>}
      </dl>
      <p className="text-sm text-muted">Estes dados não mudam por aqui. Se algum estiver errado, escreva para {company("privacyEmail")}.</p>
      <Field id="phone" label="Telefone ou WhatsApp" optional error={errors.phone} hint="Já vem preenchido nos próximos anúncios. Lá, só aparece para quem já mandou mensagem para você.">
        <input id="phone" type="tel" autoComplete="tel-national" className="input" value={phone} onChange={e => setPhone(formatPhone(e.target.value))} {...invalid("phone", errors.phone)} /></Field>
      <Field id="bio" label="Sobre você" optional error={bioError} hint="Aparece no seu perfil. Telefone, chave Pix, e-mail e links são bloqueados.">
        <textarea id="bio" rows={3} maxLength={500} className="input" value={bio} onChange={e => setBio(e.target.value)} {...invalid("bio", bioError)} /></Field>
      {save.isError && <Alert>{save.error.message}</Alert>}
      <div className="flex items-center gap-4"><button className="btn-primary" disabled={save.isPending}>Salvar dados</button><span role="status" className="text-sky">{save.isSuccess && "Dados salvos"}</span></div>
    </form>
    <IdentitySettings user={user} />
    <Security email={user.email} />
    {logout.isError && <div className="mt-8"><Alert>{logout.error.message}</Alert></div>}
    <div className="mt-8 flex flex-wrap gap-3">
      <button type="button" className="btn-ghost" disabled={logout.isPending} onClick={() => logout.mutate("/auth/logout")}><LogOut className="size-5" aria-hidden />Sair da conta</button>
      <button type="button" className="btn-ghost" disabled={logout.isPending} onClick={() => logout.mutate("/auth/logout-all")}>Sair de todos os aparelhos</button>
    </div>
  </>;
}

export function Account() {
  useTitle("Sua conta");
  const user = useRequiredUser();
  return <div className="mx-auto max-w-xl px-4 pt-10"><h1 className="display text-4xl">Sua conta</h1>{user ? <Profile user={user} /> : <Spinner />}</div>;
}
