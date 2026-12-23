import { LoaderCircle, X, type LucideIcon } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { OUTDATED } from "@/lib/api";

export const Spinner = ({ label = "Carregando" }: { label?: string }) => (
  <div role="status" className="flex items-center justify-center gap-2 py-16 text-muted">
    <LoaderCircle className="size-5 animate-spin" aria-hidden /> {label}
  </div>
);

export const Alert = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="rounded-md border border-danger/50 bg-danger/10 px-3 py-2 text-danger">{children}
    {children === OUTDATED && <button type="button" className="btn-ghost mt-2 flex" onClick={() => location.reload()}>Recarregar</button>}</p>
);

export function Empty({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="panel flex flex-col items-center gap-3 px-6 py-14 text-center">
      <Icon className="size-9 text-sky" strokeWidth={1.5} aria-hidden />
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="max-w-md text-muted">{children}</div>
    </div>
  );
}

/** <dialog> nativo: já traz foco preso, Esc e camada superior. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onClose={onClose}
      onClick={e => { if (e.target === ref.current) ref.current?.close(); }}
      className="panel m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-hidden p-0 text-ink max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none">
      <div className="flex max-h-[85dvh] flex-col">
        <div className="flex items-center justify-between border-b border-line py-2 pl-5 pr-2">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Fechar" className="btn px-3 hover:bg-raised"><X className="size-5" /></button>
        </div>
        <div className="min-h-0 overflow-y-auto">{children}</div>
      </div>
    </dialog>
  );
}

export function Field({ id, label, error, hint, optional, children }: {
  id: string; label: string; error?: string; hint?: ReactNode; optional?: boolean; children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}{optional && <span className="font-normal text-muted"> (opcional)</span>}
      </label>
      {children}
      {error ? <p id={`${id}-erro`} className="mt-1 text-sm text-danger">{error}</p> : hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  );
}
export const invalid = (id: string, error?: string) =>
  error ? { "aria-invalid": true as const, "aria-describedby": `${id}-erro` } : {};

/** Hoje, no aparelho da pessoa, em AAAA-MM-DD. */
export const isoToday = () => new Date().toLocaleDateString("en-CA");

/** Quantidade de unidades: não passa do que o anunciante tem, mesmo digitando. */
export function UnitsInput({ id, max, value, onChange, error }: { id: string; max: number; value: string; onChange: (v: string) => void; error?: string }) {
  return <input id={id} type="number" inputMode="numeric" min={1} max={max} step={1} required className="input" value={value}
    onChange={e => { const v = e.target.value.replace(/\D/g, ""); onChange(v && String(Math.min(Number(v), max))); }} {...invalid(id, error)} />;
}

/** Dinheiro em centavos: digitar 1, 5, 0 vira 0,01 → 0,15 → 1,50, como nos apps de banco. */
export function MoneyInput({ id, value, onChange, error, label }: {
  id: string; value: number | null; onChange: (v: number | null) => void; error?: string; label?: string;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden>R$</span>
      <input id={id} aria-label={label} inputMode="numeric" autoComplete="off" placeholder="0,00" className="input pl-10 tabular-nums"
        value={value ? (value / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 }) : ""}
        onChange={e => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 10)) || null)} {...invalid(id, error)} />
    </div>
  );
}

export const formatPhone = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length < 3) return d;
  const cut = d.length > 10 ? 7 : 6;
  return `(${d.slice(0, 2)}) ${d.slice(2, cut)}${d.length > cut ? `-${d.slice(cut)}` : ""}`;
};
