import { EXAMPLES, suggestSearch, type Suggestion } from "@shared/search-suggest";
import { Search } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { CategoryIcon } from "./CategoryIcon";

/** Campo de busca que mostra, enquanto a pessoa digita, o que ela provavelmente quer. Vai dentro de um <form> com `relative`. */
export function SearchBox({ value, onChange, onPick, onSearch, className, listClass = "top-full" }: {
  value: string; onChange: (q: string) => void; onPick: (s: Suggestion) => void; onSearch: () => void; className: string; listClass?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false), [active, setActive] = useState(-1);
  const typed = value.trim();
  const found = useMemo(() => (typed ? suggestSearch(typed) : EXAMPLES), [typed]);
  const count = found.length + (typed ? 1 : 0);
  const shown = open && count > 0;
  const choose = (i: number) => { setOpen(false); setActive(-1); if (found[i]) { onChange(""); onPick(found[i]); } else onSearch(); };
  const row = (i: number) => ({
    id: `${id}-${i}`, role: "option", "aria-selected": i === active, onClick: () => choose(i),
    className: `flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 text-lg hover:bg-raised ${i === active ? "bg-raised" : ""}`,
  });
  return (
    <div className="min-w-0 flex-1">
      <input type="search" role="combobox" aria-label="O que você quer alugar?" placeholder="O que você quer alugar?" autoComplete="off" enterKeyHint="search"
        aria-expanded={shown} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={shown && active >= 0 ? `${id}-${active}` : undefined}
        value={value} className={className}
        onChange={e => { onChange(e.target.value); setActive(-1); setOpen(true); }}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onBlur={() => setOpen(false)}
        onKeyDown={e => {
          // O navegador apagaria o texto; com a lista aberta, Esc só a fecha.
          if (e.key === "Escape" && shown) { e.preventDefault(); setOpen(false); setActive(-1); }
          if ((e.key === "ArrowDown" || e.key === "ArrowUp") && count) {
            e.preventDefault(); setOpen(true);
            setActive(a => (e.key === "ArrowDown" ? (a + 1) % count : (a <= 0 ? count : a) - 1));
          }
          if (e.key === "Enter") { if (shown && active >= 0) { e.preventDefault(); choose(active); } else setOpen(false); }
        }} />
      {shown && (
        // Segurar o mousedown mantém o foco no campo: sem isso ele fecha antes do clique.
        <div onMouseDown={e => e.preventDefault()} className={`absolute inset-x-0 z-40 mt-2 max-h-[60vh] overflow-y-auto rounded-lg border border-field bg-panel py-2 text-left shadow-2xl ${listClass}`}>
          {!typed && <p className="px-4 pb-1 pt-1 text-muted" id={`${id}-t`}>Toque em um exemplo ou escreva o que precisa</p>}
          <ul id={`${id}-list`} role="listbox" aria-label="Sugestões">
            {found.map((s, i) => (
              <li key={`${s.label}-${s.where}`} {...row(i)}>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-raised"><CategoryIcon id={s.category} className="size-6 text-sky" /></span>
                <span className="min-w-0"><span className="block font-semibold leading-tight">{s.label}</span><span className="block text-base leading-tight text-muted">em {s.where}</span></span>
              </li>
            ))}
            {typed && <li key="texto" {...row(found.length)}>
              <span className="flex size-11 shrink-0 items-center justify-center"><Search className="size-6 text-sky" aria-hidden /></span>
              <span className="min-w-0 break-words">Procurar “{typed}” em tudo</span>
            </li>}
          </ul>
        </div>
      )}
    </div>
  );
}
