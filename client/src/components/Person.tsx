import { accountBadge } from "@shared/account";
import type { Person } from "@shared/profile";
import { BadgeCheck, Star } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Modal } from "@/components/ui";

export const profilePath = (id: string) => `/perfil/${id}`;
export const monthYear = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

export function Avatar({ name, photo, className = "size-12 text-xl" }: { name: string; photo: string | null; className?: string }) {
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-raised font-semibold text-sky ${className}`} aria-hidden>
      {photo ? <img src={photo} alt="" className="size-full object-cover" /> : name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
/** Foto do perfil que abre maior ao tocar. Usa o mesmo arquivo da miniatura. */
export function AvatarZoom({ name, photo, className }: { name: string; photo: string | null; className?: string }) {
  const [open, setOpen] = useState(false);
  if (!photo) return <Avatar name={name} photo={photo} className={className} />;
  return <>
    <button type="button" aria-label={`Ampliar foto de ${name}`} onClick={() => setOpen(true)} className="shrink-0 cursor-zoom-in self-start rounded-full hover:opacity-90"><Avatar name={name} photo={photo} className={className} /></button>
    {open && <Modal title={name} onClose={() => setOpen(false)}><img src={photo} alt={`Foto de ${name}`} className="mx-auto w-full max-w-md object-contain p-5" /></Modal>}
  </>;
}
export const Verified = () => <span className="inline-flex items-center gap-1 text-sm text-sky"><BadgeCheck className="size-4 shrink-0" aria-hidden />Identidade confirmada</span>;

export const Stars = ({ value, className = "size-4" }: { value: number; className?: string }) => (
  <span className="inline-flex gap-0.5" role="img" aria-label={`${value} de 5 estrelas`}>
    {[1, 2, 3, 4, 5].map(n => <Star key={n} className={`${className} ${n <= Math.round(value) ? "fill-sky text-sky" : "text-field"}`} strokeWidth={1.75} aria-hidden />)}
  </span>
);
export const Rating = ({ p }: { p: Pick<Person, "rating" | "reviews"> }) => p.rating === null
  ? <span className="text-sm text-muted">Ainda sem avaliações</span>
  : <span className="inline-flex items-center gap-1.5 text-sm"><Star className="size-4 fill-sky text-sky" aria-hidden /><span><span className="sr-only">Nota </span>{p.rating.toLocaleString("pt-BR", { minimumFractionDigits: 1 })} <span className="text-muted">({p.reviews} {p.reviews === 1 ? "avaliação" : "avaliações"})</span></span></span>;

export const PersonPanel = ({ p }: { p: Person }) => (
  <Link to={profilePath(p.id)} className="panel flex items-center gap-3 p-4 hover:border-field">
    <Avatar name={p.name} photo={p.photo} className="size-14 text-2xl" />
    <span className="min-w-0">
      <span className="block break-words font-medium">{p.name}</span>
      <Rating p={p} />
      {p.verified && <span className="block"><Verified /></span>}
      <span className="block text-sm text-muted">{accountBadge(p.accountType)}, na AlugaTudo desde {monthYear(p.since)}</span>
      <span className="link block text-sm">Ver perfil</span>
    </span>
  </Link>
);
