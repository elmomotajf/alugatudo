import { CATEGORIES } from "@shared/categories";
import { Pause, Play } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { CategoryIcon } from "./CategoryIcon";

/** Faixa que passa sozinha. A segunda cópia só emenda a volta: leitor de tela e teclado a ignoram. */
export function CategoryStrip({ href }: { href: (extra: Record<string, string>) => string }) {
  const [paused, setPaused] = useState(false);
  return (
    <nav aria-label="Categorias em destaque" className="strip relative border-y border-line bg-panel" data-paused={paused || undefined}>
      <div className="strip-view">
        <div className="strip-track">
          {[false, true].map(copy => (
            <ul key={String(copy)} className={`flex shrink-0 ${copy ? "strip-copy" : ""}`} aria-hidden={copy || undefined}>
              {CATEGORIES.map(c => (
                <li key={c.id}>
                  <Link to={href({ categoria: c.id })} tabIndex={copy ? -1 : undefined} className="flex min-h-16 items-center gap-3 whitespace-nowrap px-6 font-medium transition-colors hover:bg-raised focus-visible:-outline-offset-2">
                    <CategoryIcon id={c.id} className="size-7 text-sky" />{c.name}
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
      <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? "Continuar a animação das categorias" : "Pausar a animação das categorias"}
        className="strip-pause absolute inset-y-0 right-0 flex w-12 items-center justify-center border-l border-line bg-panel text-muted hover:text-ink">
        {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
      </button>
    </nav>
  );
}
