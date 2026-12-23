import { ACCOUNT_TYPES, PASSWORD_HINT, type AccountType, type RegisterInput, personName } from "@shared/account";
import { formatCnpj, formatCpf } from "@shared/document";
import type { SessionUser } from "@shared/listing";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Alert, Field, invalid } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useTitle } from "@/lib/session";

export function Auth() {
  const [params] = useSearchParams();
  const navigate = useNavigate(), client = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [v, setV] = useState({ name: "", legalName: "", tradeName: "", document: "", email: "", password: "" });
  const [type, setType] = useState<AccountType>("pf");
  const [terms, setTerms] = useState(true);
  const company = type === "pj", login = { email: v.email, password: v.password };
  const account: RegisterInput = company
    ? { accountType: "pj", ...login, terms: terms as true, legalName: v.legalName, tradeName: v.tradeName, document: v.document }
    : { accountType: "pf", ...login, terms: terms as true, name: v.name, document: v.document };
  useTitle(creating ? "Criar conta" : "Entrar");
  const back = params.get("volta") ?? "/";
  const send = useMutation({
    mutationFn: () => api<{ user: SessionUser }>(creating ? "/auth/register" : "/auth/login", "POST", creating ? account : login),
    onSuccess: ({ user }) => {
      client.clear();
      client.setQueryData(["me"], user);
      navigate(/^\/(?![/\\])/.test(back) ? back : "/", { replace: true });
    },
  });
  const errors = send.error instanceof ApiError ? send.error.fields : {};
  const input = (key: keyof typeof v, label: string, o: { type?: string; autoComplete: string; hint?: string; optional?: boolean; format?: (s: string) => string; tidy?: (s: string) => string; numeric?: boolean }) => (
    <Field id={key} label={label} error={errors[key]} hint={o.hint} optional={o.optional}>
      <input id={key} type={o.type ?? "text"} autoComplete={o.autoComplete} inputMode={o.numeric ? "numeric" : undefined} required={!o.optional} className="input" value={v[key]}
        onChange={e => setV({ ...v, [key]: o.format ? o.format(e.target.value) : e.target.value })} onBlur={o.tidy && (() => setV(p => ({ ...p, [key]: o.tidy!(p[key]) })))} {...invalid(key, errors[key])} />
    </Field>
  );
  return (
    <div className="mx-auto max-w-md px-4 pt-14">
      <h1 className="display text-4xl">{creating ? "Criar conta" : "Entrar"}</h1>
      <p className="mt-2 text-muted">{creating ? "Uma conta só para alugar e para anunciar." : "Para anunciar, favoritar e conversar com anunciantes."}</p>
      <form className="mt-8 space-y-5" onSubmit={e => { e.preventDefault(); send.mutate(); }}>
        {creating && <>
          <fieldset><legend className="mb-1.5 font-medium">Tipo de conta</legend>
            <div className="grid grid-cols-2 gap-2">{ACCOUNT_TYPES.map(t => (
              <label key={t.id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-field px-3 has-checked:border-sky has-checked:bg-raised has-focus-visible:outline-2 has-focus-visible:outline-sky">
                <input type="radio" name="accountType" className="size-4 accent-brand" checked={type === t.id} onChange={() => { setType(t.id); setV({ ...v, document: "" }); send.reset(); }} />{t.label}
              </label>
            ))}</div>
          </fieldset>
          {company ? <>
            {input("document", "CNPJ", { autoComplete: "off", format: formatCnpj })}
            {input("legalName", "Razão social", { autoComplete: "organization" })}
            {input("tradeName", "Nome fantasia", { autoComplete: "off", optional: true, hint: "É como os outros vão ver a empresa. Em branco, aparece a razão social." })}
          </> : <>
            {input("name", "Nome", { autoComplete: "name", tidy: personName, hint: "É como os outros vão ver você." })}
            {input("document", "CPF", { autoComplete: "off", numeric: true, format: formatCpf, hint: "Nunca aparece nos anúncios." })}
          </>}
        </>}
        {input("email", "E-mail", { type: "email", autoComplete: "email" })}
        {input("password", "Senha", { type: "password", autoComplete: creating ? "new-password" : "current-password", hint: creating ? PASSWORD_HINT : undefined })}
        {creating && <div>
          <label className="flex cursor-pointer items-start gap-3 py-1">
            <input type="checkbox" required checked={terms} onChange={e => setTerms(e.target.checked)} className="mt-0.5 size-6 shrink-0 accent-brand" {...invalid("terms", errors.terms)} />
            <span>Li e concordo com os <Link to="/termos" target="_blank" className="link">Termos de Uso</Link> e a <Link to="/privacidade" target="_blank" className="link">Política de Privacidade</Link>, tenho 18 anos ou mais, e declaro que os dados são meus e que não uso conta de terceiros.</span>
          </label>
          {errors.terms && <p id="terms-error" className="text-danger">{errors.terms}</p>}
        </div>}
        {send.isError && <Alert>{send.error.message}</Alert>}
        <button className="btn-primary w-full" disabled={send.isPending}>{creating ? "Criar conta" : "Entrar"}</button>
      </form>
      {!creating && <p className="mt-4"><Link to="/recuperar-senha" className="link inline-flex min-h-11 items-center">Esqueci minha senha</Link></p>}
      <p className="mt-6 text-muted">{creating ? "Já tem conta?" : "Ainda não tem conta?"}{" "}
        <button type="button" className="link min-h-8 font-medium" onClick={() => { setCreating(!creating); send.reset(); }}>{creating ? "Entrar" : "Criar conta"}</button></p>
    </div>
  );
}
