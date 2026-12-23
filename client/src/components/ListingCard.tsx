import { Picture } from "./Picture";
import { brl, listingPath, mainPrice, monthlyTotal, stockLabel, type ListingCard as Card, type PeriodId } from "@shared/listing";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Heart, ImageOff, Images, Truck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useLoginPath, useSession } from "@/lib/session";

export function Thumb({ src, category, alt = "", className = "" }: { src: string | null; category: string; alt?: string; className?: string }) {
  return (
    <div className={`flex items-center justify-center overflow-hidden bg-raised ${className}`}>
      {src ? <Picture src={src} alt={alt} loading="lazy" className="size-full object-cover" /> : <ImageOff className="size-1/4 max-h-10 text-muted" strokeWidth={1.5} aria-label={alt ? "Sem foto" : undefined} aria-hidden={!alt} />}
    </div>
  );
}

export function FavoriteButton({ listing, className = "" }: { listing: Pick<Card, "id" | "favorite" | "title">; className?: string }) {
  const { user } = useSession();
  const login = useLoginPath(), navigate = useNavigate(), client = useQueryClient();
  const toggle = useMutation({
    mutationFn: (next: boolean) => api(`/listings/${listing.id}/favorite`, next ? "PUT" : "DELETE"),
    // Todas as telas que mostram este coração releem o servidor antes de a mutação terminar.
    onSuccess: () => Promise.all(["favorites", "listings", "listing"].map(k => client.invalidateQueries({ queryKey: [k], refetchType: "all" }))),
  });
  const on = toggle.isPending ? toggle.variables : listing.favorite;
  return (
    <button type="button" aria-pressed={on} aria-label={`Favoritar ${listing.title}`} disabled={toggle.isPending}
      onClick={() => (user ? toggle.mutate(!on) : navigate(login))}
      className={`flex size-11 items-center justify-center rounded-full bg-bg/80 text-ink hover:bg-raised ${className}`}>
      <Heart className={`size-5 ${on ? "fill-sky text-sky" : ""}`} strokeWidth={1.75} aria-hidden />
    </button>
  );
}

export const when = (iso: string) => {
  const d = new Date(iso), now = new Date();
  return d.toDateString() === now.toDateString() ? `Hoje, ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`
    : d.toLocaleDateString("pt-BR", { day: "numeric", month: "short", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
};

export function Price({ listing, period, className = "text-xl" }: { listing: Card; period?: PeriodId; className?: string }) {
  const p = mainPrice(listing, period);
  return p && <p className={`font-semibold tabular-nums ${className}`}>{brl(p.cents)}<span className="text-base font-normal text-muted">/{p.label}</span></p>;
}

/** Em grade na home; em linha (foto à esquerda) na busca e nos favoritos, como nos classificados. */
export function ListingCard({ listing: l, period, row }: { listing: Card; period?: PeriodId; row?: boolean }) {
  return (
    <article className={`panel group relative overflow-hidden transition-colors hover:border-field ${row ? "flex" : ""}`}>
      <div className={`relative shrink-0 ${row ? "w-32 sm:w-56" : ""}`}>
        <Thumb src={l.thumb} category={l.category} className={row ? "h-full min-h-36" : "aspect-4/3"} />
        {l.photoCount > 1 && <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded bg-bg/80 px-1.5 py-0.5 text-sm"><Images className="size-3.5" aria-hidden />{l.photoCount}<span className="sr-only"> fotos</span></span>}
      </div>
      <div className={`flex min-w-0 flex-1 flex-col gap-1 p-3 sm:p-4 ${row ? "pr-13 sm:pr-14" : ""}`}>
        <h3 className="line-clamp-2 leading-snug">
          <Link to={listingPath(l)} className="after:absolute after:inset-0 group-hover:underline underline-offset-4">{l.title}</Link>
        </h3>
        <Price listing={l} period={period} />
        {monthlyTotal(l) && <p className="text-sm text-muted tabular-nums">{brl(monthlyTotal(l)!)}/mês com condomínio e IPTU</p>}
        {l.delivery && <p className="flex items-center gap-1.5 text-sm text-sky"><Truck className="size-4" strokeWidth={1.75} aria-hidden />Entrega no local</p>}
        {stockLabel(l) && <p className="text-sm text-sky">{stockLabel(l)}</p>}
        <p className="mt-auto pt-1 text-sm text-muted">
          <span className="block truncate">{l.neighborhood}, {l.city}, {l.uf.toUpperCase()}</span>{when(l.createdAt)}
        </p>
      </div>
      <FavoriteButton listing={l} className="absolute right-1.5 top-1.5 z-1" />
    </article>
  );
}
