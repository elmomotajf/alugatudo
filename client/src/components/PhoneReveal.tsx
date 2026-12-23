import { listingPath } from "@shared/listing";
import { useMutation } from "@tanstack/react-query";
import { Phone } from "lucide-react";
import { Alert, formatPhone } from "@/components/ui";
import { api } from "@/lib/api";

/** WhatsApp do anunciante. O servidor só entrega a quem já mandou mensagem sobre este anúncio. */
export function PhoneReveal({ listing, className = "" }: { listing: { id: number; title: string }; className?: string }) {
  const phone = useMutation({ mutationFn: () => api<{ phone: string }>(`/listings/${listing.id}/phone`).then(r => r.phone) });
  const text = `Olá! Conversamos no AlugaTudo sobre este anúncio:\n${location.origin}${listingPath(listing)}`;
  return <div className={className}>
    {phone.data ? (
      <div className="grid grid-cols-2 gap-2">
        <a href={`https://wa.me/55${phone.data}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" className="btn-primary px-2">Abrir WhatsApp</a>
        <a href={`tel:+55${phone.data}`} className="btn-ghost px-2">{formatPhone(phone.data)}</a>
      </div>
    ) : <button type="button" className="btn-ghost w-full" disabled={phone.isPending} onClick={() => phone.mutate()}><Phone className="size-5" aria-hidden />Ver WhatsApp do anunciante</button>}
    {phone.isError && <Alert>{phone.error.message}</Alert>}
  </div>;
}
