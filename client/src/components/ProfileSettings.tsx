import type { SessionUser } from "@shared/listing";
import type { IdentityPart } from "@shared/profile";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Camera, Check, Clock, IdCard, ScanFace } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Avatar } from "@/components/Person";
import { Alert, invalid } from "@/components/ui";
import { api, ApiError, uploadPhoto } from "@/lib/api";
import { shrinkPhoto } from "@/lib/photo";

const useRefreshMe = () => { const client = useQueryClient(); return () => client.invalidateQueries({ queryKey: ["me"] }); };

function FileButton({ label, className, disabled, onFile, children }: { label: string; className: string; disabled?: boolean; onFile: (f: File) => void; children: ReactNode }) {
  return (
    <label className={`${className} cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-sky has-disabled:opacity-60`}>
      <input type="file" accept="image/*" aria-label={label} disabled={disabled} className="sr-only" onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onFile(f); }} />
      {children}
    </label>
  );
}

export function PhotoSettings({ user }: { user: SessionUser }) {
  const refresh = useRefreshMe();
  const send = useMutation({ mutationFn: async (f: File) => uploadPhoto(await shrinkPhoto(f), "/profile/photo", "PUT"), onSuccess: refresh });
  const remove = useMutation({ mutationFn: () => api("/profile/photo", "DELETE"), onSuccess: refresh });
  const busy = send.isPending || remove.isPending, error = send.error ?? remove.error;
  return (
    <div className="mt-6">
      <div className="flex items-center gap-4">
        <Avatar name={user.name} photo={user.photo} className="size-24 text-4xl" />
        <div className="flex flex-wrap gap-2">
          <FileButton label="Escolher foto do perfil" className="btn-ghost" disabled={busy || !user.emailVerified} onFile={f => { remove.reset(); send.mutate(f); }}><Camera className="size-5" aria-hidden />{send.isPending ? "Enviando" : user.photo ? "Trocar foto" : "Colocar foto"}</FileButton>
          {user.photo && <button type="button" className="btn text-muted hover:bg-raised" disabled={busy} onClick={() => { send.reset(); remove.mutate(); }}>Remover</button>}
        </div>
      </div>
      {error && <div className="mt-3"><Alert>{error.message}</Alert></div>}
    </div>
  );
}

const PARTS: { id: IdentityPart; title: string; hint: string; icon: typeof IdCard }[] = [
  { id: "document", title: "Foto do documento", hint: "RG ou CNH, com o nome, o CPF e a sua foto aparecendo.", icon: IdCard },
  { id: "selfie", title: "Foto sua com o documento", hint: "Seu rosto e o documento na mão, em lugar claro.", icon: ScanFace },
];

export function IdentitySettings({ user }: { user: SessionUser }) {
  const refresh = useRefreshMe();
  const [sent, setSent] = useState<IdentityPart[]>([]), [consent, setConsent] = useState(false), [open, setOpen] = useState(false);
  const upload = useMutation({
    mutationFn: async ({ part, file }: { part: IdentityPart; file: File }) => { await uploadPhoto(await shrinkPhoto(file), `/profile/identity/${part}`, "PUT"); return part; },
    onSuccess: part => setSent(s => [...s.filter(p => p !== part), part]),
  });
  const send = useMutation({ mutationFn: () => api("/profile/identity", "POST", { consent }), onSuccess: () => { setSent([]); setConsent(false); setOpen(false); return refresh(); } });
  const cancel = useMutation({ mutationFn: () => api("/profile/identity", "DELETE"), onSuccess: () => { setSent([]); setConsent(false); setOpen(false); return refresh(); } });
  const errors = send.error instanceof ApiError ? send.error.fields : {};
  const error = upload.error ?? send.error ?? cancel.error;
  return (
    <section aria-labelledby="identidade" className="mt-12">
      <h2 id="identidade" className="text-xl font-semibold">Confirmar identidade</h2>
      {user.identity === "approved" ? <p className="mt-3 flex gap-2"><BadgeCheck className="size-6 shrink-0 text-sky" aria-hidden />Identidade confirmada. O selo aparece no seu perfil e nos seus anúncios.</p>
        : user.identity === "pending" ? <>
          <p className="mt-3 flex gap-2" role="status"><Clock className="size-6 shrink-0 text-sky" aria-hidden />Recebemos suas fotos. Avisaremos por e-mail quando terminar a conferência.</p>
          <button type="button" className="btn-ghost mt-4" disabled={cancel.isPending} onClick={() => cancel.mutate()}>Desistir e apagar as fotos</button>
        </> : <>
          {user.identity === "rejected" && <div className="mt-3"><Alert>Não conseguimos confirmar. {user.identityNote}</Alert></div>}
          <p className="mt-3 text-muted">É opcional. Quem confirma ganha um selo no perfil, e as pessoas se sentem mais seguras para fechar negócio.</p>
          {!open ? <button type="button" className="btn-ghost mt-4" disabled={!user.emailVerified} onClick={() => setOpen(true)}><IdCard className="size-5" aria-hidden />Quero confirmar</button> : (
            <form className="mt-4 space-y-4" onSubmit={e => { e.preventDefault(); send.mutate(); }}>
              {PARTS.map(({ id, title, hint, icon: Icon }) => {
                const done = sent.includes(id), busy = upload.isPending && upload.variables.part === id;
                return (
                  <div key={id} className="flex flex-wrap items-center gap-3 border-b border-line pb-4">
                    {done ? <Check className="size-8 shrink-0 text-sky" aria-hidden /> : <Icon className="size-8 shrink-0 text-sky" strokeWidth={1.5} aria-hidden />}
                    <p className="min-w-0 flex-1 basis-48"><span className="font-medium">{title}</span><span className="block text-sm text-muted" role="status">{done ? "Foto recebida" : hint}</span></p>
                    <FileButton label={title} className="btn-ghost" disabled={upload.isPending} onFile={file => upload.mutate({ part: id, file })}>{busy ? "Enviando" : done ? "Trocar" : "Escolher foto"}</FileButton>
                  </div>
                );
              })}
              <label className="flex cursor-pointer items-start gap-3">
                <input type="checkbox" required checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-0.5 size-6 shrink-0 accent-brand" {...invalid("consent", errors.consent)} />
                <span>Autorizo a equipe do AlugaTudo a ver estas fotos só para confirmar minha identidade. Elas ficam em área restrita e são apagadas assim que a análise terminar.</span>
              </label>
              <div className="flex flex-wrap gap-2">
                <button className="btn-primary" disabled={send.isPending || upload.isPending || sent.length < PARTS.length}>Enviar para análise</button>
                <button type="button" className="btn-ghost" disabled={cancel.isPending} onClick={() => cancel.mutate()}>Cancelar</button>
              </div>
            </form>
          )}
        </>}
      {error && <div className="mt-3"><Alert>{error.message}</Alert></div>}
    </section>
  );
}
