import { brDate, type Notice } from "@shared/listing";
import { Bell, BellOff, CircleCheck, CircleX, Handshake, Star, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Modal } from "@/components/ui";

const KIND: Record<Notice["kind"], [LucideIcon, (n: Notice) => string]> = {
  confirm: [Handshake, n => `${n.other} pediu para você confirmar o aluguel`],
  confirmed: [CircleCheck, n => `${n.other} confirmou o aluguel`],
  declined: [CircleX, n => `${n.other} ainda não confirmou: revejam o combinado`],
  review: [Star, n => `O aluguel terminou. Avalie ${n.other}`],
};
const detail = (n: Notice) => [n.listingTitle, n.kind !== "declined" && n.quantity > 1 && `${n.units.toLocaleString("pt-BR")} ${n.units === 1 ? "unidade" : "unidades"}`,
  n.rentFrom && n.rentTo && `de ${brDate(n.rentFrom)} a ${brDate(n.rentTo)}`].filter(Boolean).join(", ");

/** Sino do topo. O número some quando a pessoa resolve o que o aviso pede. */
export function Notices({ list }: { list: Notice[] }) {
  const [open, setOpen] = useState(false);
  const n = list.length;
  return <>
    <button type="button" onClick={() => setOpen(true)} aria-label={n ? `Notificações: ${n} ${n === 1 ? "nova" : "novas"}` : "Notificações"}
      className="relative flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-raised">
      <Bell className="size-6" strokeWidth={1.75} aria-hidden />
      {n > 0 && <span aria-hidden className="absolute right-0.5 top-0.5 min-w-5 rounded-full bg-[#d3202a] px-1 text-center text-xs font-bold leading-5 text-white">{n > 9 ? "9+" : n}</span>}
    </button>
    {open && <Modal title="Notificações" onClose={() => setOpen(false)}>
      {n ? <ul>{list.map(x => { const [Icon, text] = KIND[x.kind]; return (
        <li key={`${x.kind}-${x.conversationId}`}><Link to={`/conversas/${x.conversationId}`} onClick={() => setOpen(false)} className="flex gap-3 border-b border-line px-5 py-4 hover:bg-raised focus-visible:-outline-offset-2">
          <Icon className="mt-0.5 size-5 shrink-0 text-sky" aria-hidden /><span className="min-w-0"><span className="block font-medium">{text(x)}</span><span className="block break-words text-sm text-muted">{detail(x)}</span></span></Link></li>
      ); })}</ul> : <p className="flex items-center gap-3 px-5 py-8 text-muted"><BellOff className="size-5 shrink-0" aria-hidden />Nenhuma notificação por aqui.</p>}
    </Modal>}
  </>;
}
