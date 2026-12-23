import { CATEGORIES } from "@shared/categories";

const KNOWN = new Set(CATEGORIES.map(c => c.id));

/** Foto real da categoria, sempre redonda. O nome ao lado já diz o que é, por isso o `alt` vazio. */
export function CategoryPhoto({ id, className = "" }: { id: string; className?: string }) {
  return <img src={`/categorias/${KNOWN.has(id) ? id : "outros"}.webp`} alt="" width={144} height={144} loading="lazy" className={`shrink-0 rounded-full bg-raised object-cover ${className}`} />;
}
