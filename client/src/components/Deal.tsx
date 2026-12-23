import { brDate, type ConversationSummary } from "@shared/listing";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, Handshake, Star } from "lucide-react";
import { useState } from "react";
import { Alert, Field, invalid, isoToday, Modal, UnitsInput } from "@/components/ui";
import { api, ApiError } from "@/lib/api";

const WORDS = ["Péssimo", "Ruim", "Regular", "Bom", "Excelente"];

function ReviewForm({ c, onDone }: { c: ConversationSummary; onDone: () => Promise<unknown> }) {
  const [rating, setRating] = useState(0), [comment, setComment] = useState("");
  const send = useMutation({ mutationFn: () => api(`/conversations/${c.id}/review`, "POST", { rating, comment }), onSuccess: onDone });
  const errors = send.error instanceof ApiError ? send.error.fields : {};
  return (
    <form className="space-y-5 p-5" onSubmit={e => { e.preventDefault(); send.mutate(); }}>
      <fieldset><legend className="font-medium">Como foi com {c.other.name}?</legend>
        <div className="mt-2 flex">
          {WORDS.map((word, i) => (
            <label key={word} className="cursor-pointer rounded-md p-1.5 has-focus-visible:outline-2 has-focus-visible:outline-sky">
              <input type="radio" name="nota" required className="sr-only" checked={rating === i + 1} onChange={() => setRating(i + 1)} />
              <Star className={`size-9 ${i < rating ? "fill-sky text-sky" : "text-field"}`} strokeWidth={1.5} aria-hidden /><span className="sr-only">{i + 1} de 5, {word}</span>
            </label>
          ))}
        </div>
        <p className="min-h-6 text-sky" aria-hidden>{WORDS[rating - 1] ?? <span className="text-muted">Toque nas estrelas</span>}</p>
      </fieldset>
      <Field id="comentario" label="Conte como foi" optional error={errors.comment} hint="Fica público no perfil da pessoa, com o seu nome. Não escreva telefone nem endereço.">
        <textarea id="comentario" rows={4} maxLength={500} className="input" value={comment} onChange={e => setComment(e.target.value)} {...invalid("comentario", errors.comment)} /></Field>
      {send.isError && <Alert>{send.error.message}</Alert>}
      <button className="btn-primary w-full" disabled={send.isPending}>Enviar avaliação</button>
    </form>
  );
}

function PeriodForm({ c, onDone }: { c: ConversationSummary; onDone: () => Promise<unknown> }) {
  const today = isoToday(), [from, setFrom] = useState(today), [to, setTo] = useState(""), [units, setUnits] = useState("1");
  const send = useMutation({ mutationFn: () => api(`/conversations/${c.id}/deal`, "POST", { from, to, units: Number(units) }), onSuccess: onDone });
  const errors = send.error instanceof ApiError ? send.error.fields : {};
  return (
    <form className="space-y-5 p-5" onSubmit={e => { e.preventDefault(); send.mutate(); }}>
      <p>{c.quantity > 1 ? "Informe o período e quantas unidades vocês combinaram." : "Informe o período combinado."} {c.other.name} vai conferir e confirmar.</p>
      <div className="grid grid-cols-2 gap-3">
        <Field id="de" label="Retirada" error={errors.from}><input id="de" type="date" required min={today} className="input" value={from} onChange={e => { setFrom(e.target.value); if (to && to < e.target.value) setTo(""); }} {...invalid("de", errors.from)} /></Field>
        <Field id="ate" label="Devolução" error={errors.to}><input id="ate" type="date" required min={from || today} className="input" value={to} onChange={e => setTo(e.target.value)} {...invalid("ate", errors.to)} /></Field>
      </div>
      {c.quantity > 1 && <Field id="unidades" label="Unidades" error={errors.units} hint={`No máximo ${c.quantity.toLocaleString("pt-BR")}, a quantidade publicada no anúncio.`}>
        <UnitsInput id="unidades" max={c.quantity} value={units} onChange={setUnits} error={errors.units} /></Field>}
      <p className="text-sm text-muted">Depois que os dois confirmarem, o anúncio não pode ser excluído até a data da devolução.</p>
      {send.isError && <Alert>{send.error.message}</Alert>}
      <button className="btn-primary w-full" disabled={send.isPending}>Enviar para confirmar</button>
    </form>
  );
}

/** Os dois confirmam que fecharam negócio; terminado o aluguel, cada um tem 14 dias para avaliar o outro. */
export function Deal({ c }: { c: ConversationSummary }) {
  const client = useQueryClient(), [open, setOpen] = useState(false), [dates, setDates] = useState(false);
  const period = c.rentFrom && c.rentTo ? `${c.quantity > 1 ? `: ${c.units.toLocaleString("pt-BR")} ${c.units === 1 ? "unidade" : "unidades"}` : ""}, de ${brDate(c.rentFrom)} a ${brDate(c.rentTo)}` : "";
  const refresh = () => Promise.all([client.invalidateQueries({ queryKey: ["conversation"] }), client.invalidateQueries({ queryKey: ["profile"] }), client.invalidateQueries({ queryKey: ["listing"] }), client.invalidateQueries({ queryKey: ["listings"] }), client.invalidateQueries({ queryKey: ["me"] })]);
  const deal = useMutation({ mutationFn: (method: "POST" | "DELETE") => api(`/conversations/${c.id}/deal`, method, method === "POST" ? { from: c.rentFrom, to: c.rentTo, units: c.units } : undefined), onSettled: refresh });
  const act = (method: "POST" | "DELETE", label: string, main = false) =>
    <button type="button" className={`${main ? "btn-primary" : "btn-ghost"} px-3 text-sm`} disabled={deal.isPending} onClick={() => deal.mutate(method)}>{label}</button>;
  return (
    <div className="border-b border-line bg-bg/40 px-3 py-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <span className="flex min-w-0 flex-1 basis-44 items-center gap-2" role="status">
          {c.deal === "done" ? <CircleCheck className="size-5 shrink-0 text-sky" aria-hidden /> : <Handshake className="size-5 shrink-0 text-sky" aria-hidden />}
          {c.deal === "none" ? "Combinaram o aluguel?" : c.deal === "mine" ? `Esperando ${c.other.name} confirmar o negócio${period}.` : c.deal === "theirs" ? `${c.other.name} disse que vocês fecharam negócio${period}. É isso mesmo?`
            : c.reviewed ? `Negócio confirmado${period}. Você já avaliou.` : `Negócio confirmado pelos dois${period}.${c.reviewState === "open" ? ` Avalie até ${brDate(c.reviewUntil!)}.` : c.reviewState === "wait" ? ` A avaliação abre em ${brDate(c.reviewFrom!)}.` : " O prazo para avaliar terminou."}`}
        </span>
        {c.deal === "none" && <button type="button" className="btn-ghost px-3 text-sm" onClick={() => setDates(true)}>Fechamos negócio</button>}
        {c.deal === "mine" && act("DELETE", "Cancelar")}
        {c.deal === "theirs" && <>{act("DELETE", "Ainda não")}{act("POST", "Sim, confirmar", true)}</>}
        {c.deal === "done" && !c.reviewed && c.reviewState === "open" && <button type="button" className="btn-primary px-3 text-sm" onClick={() => setOpen(true)}><Star className="size-4" aria-hidden />Avaliar</button>}
      </div>
      {deal.isError && <div className="mt-2"><Alert>{deal.error.message}</Alert></div>}
      {dates && <Modal title="Período do aluguel" onClose={() => setDates(false)}><PeriodForm c={c} onDone={() => { setDates(false); return refresh(); }} /></Modal>}
      {open && <Modal title="Avaliar" onClose={() => setOpen(false)}><ReviewForm c={c} onDone={() => { setOpen(false); return refresh(); }} /></Modal>}
    </div>
  );
}
