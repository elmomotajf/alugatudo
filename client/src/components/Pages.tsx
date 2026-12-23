import { ChevronLeft, ChevronRight } from "lucide-react";

/** Primeira, última e as vizinhas da atual; 0 marca o pulo. */
export function pageList(page: number, pages: number): number[] {
  const keep = [...new Set([1, page - 1, page, page + 1, pages])].filter(n => n >= 1 && n <= pages).sort((a, b) => a - b);
  return keep.flatMap((n, i) => { const gap = n - (keep[i - 1] ?? 0); return gap === 2 ? [n - 1, n] : gap > 2 ? [0, n] : [n]; });
}
export function Pages({ page, pages, onPage }: { page: number; pages: number; onPage: (n: number) => void }) {
  return (
    <nav aria-label="Páginas" className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
      <button type="button" aria-label="Página anterior" className="btn-ghost px-3" disabled={page <= 1} onClick={() => onPage(page - 1)}><ChevronLeft className="size-5" aria-hidden /><span className="max-sm:hidden">Anterior</span></button>
      {pageList(page, pages).map((n, i) => n === 0 ? <span key={`pulo${i}`} className="px-1 text-muted" aria-hidden>…</span>
        : <button key={n} type="button" aria-label={`Página ${n}`} aria-current={n === page ? "page" : undefined} className={`${n === page ? "btn-primary" : "btn hover:bg-raised"} min-w-11 px-2 tabular-nums`} onClick={() => n !== page && onPage(n)}>{n}</button>)}
      <button type="button" aria-label="Próxima página" className="btn-ghost px-3" disabled={page >= pages} onClick={() => onPage(page + 1)}><span className="max-sm:hidden">Próxima</span><ChevronRight className="size-5" aria-hidden /></button>
    </nav>
  );
}
