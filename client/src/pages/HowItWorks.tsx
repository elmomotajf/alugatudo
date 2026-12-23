import { brl } from "@shared/listing";
import { CalendarDays, Camera, Handshake, MapPin, MessageCircle, Search, Star, Tag, Truck, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { CategoryIcon } from "@/components/CategoryIcon";
import { Modal } from "@/components/ui";
import { EXAMPLES, SHARE_CREDITS, type Example } from "@/lib/examples";
import { useTitle } from "@/lib/session";

const RENT: [LucideIcon, string, string][] = [
  [Search, "Procure", "Escreva o que precisa e escolha a sua cidade. Não precisa de conta para olhar."],
  [MessageCircle, "Converse", "Crie a conta grátis e mande uma mensagem ao dono pelo site."],
  [Handshake, "Combine", "Acertem data, valor e entrega. O pagamento é direto entre vocês, depois de ver o item."],
  [Star, "Avalie", "Quando o aluguel termina, vocês têm 14 dias para dar uma nota um ao outro."],
];
const OWN: [LucideIcon, string, string][] = [
  [Camera, "Tire fotos", "Até 3 fotos do item, em lugar claro."],
  [Tag, "Diga o preço", "Por hora, dia, semana ou mês. Você escolhe."],
  [CalendarDays, "Publique", "O anúncio é grátis e aparece na busca da sua cidade."],
  [MessageCircle, "Responda", "Quem se interessar fala com você em Conversas."],
];

const Tagged = () => <span className="absolute left-2 top-2 rounded bg-bg/90 px-2 py-0.5 text-sm font-semibold">Exemplo</span>;

function Steps({ items }: { items: typeof RENT }) {
  return <ol className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">{items.map(([Icon, title, text], i) => (
    <li key={title} className="flex gap-3 lg:block"><Icon className="size-9 shrink-0 text-sky" strokeWidth={1.5} aria-hidden />
      <div className="lg:mt-3"><h3 className="text-lg font-semibold">{i + 1}. {title}</h3><p className="text-muted">{text}</p></div></li>
  ))}</ol>;
}

function Detail({ e }: { e: Example }) {
  return (
    <div className="space-y-4 p-5">
      <div className="relative"><img src={e.photo} alt={e.alt} className="aspect-4/3 w-full rounded-md bg-bg object-cover" /><Tagged /></div>
      <p className="text-3xl font-semibold tabular-nums">{brl(e.price)}<span className="text-lg font-normal text-muted">/{e.period}</span></p>
      <p>{e.description}</p>
      <ul className="space-y-1 text-muted">
        <li className="flex items-center gap-2"><MapPin className="size-4 text-sky" aria-hidden />{e.place}</li>
        <li className="flex items-center gap-2"><Truck className="size-4 text-sky" aria-hidden />{e.delivery ? "Entrega no local, a combinar" : "Retirada com o anunciante"}</li>
      </ul>
      <p className="border-t border-line pt-4 text-muted">Em um anúncio de verdade, aqui ficam o botão para mandar mensagem e o perfil do dono. Este item não está para alugar.</p>
      <Link to={`/buscar?categoria=${e.category}`} className="btn-primary w-full">Ver anúncios reais desta categoria</Link>
    </div>
  );
}

/** Os exemplos vivem só nesta página: não passam pelo banco nem aparecem na busca. */
export function HowItWorks() {
  useTitle("Ver como o app funciona");
  const [open, setOpen] = useState<Example>();
  return (
    <div className="mx-auto max-w-7xl px-4 pt-10">
      <h1 className="display text-5xl">Ver como o app funciona</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted">O AlugaTudo junta quem precisa de uma coisa por uns dias com quem tem essa coisa parada em casa.</p>
      <section aria-labelledby="quero" className="mt-10"><h2 id="quero" className="display text-3xl">Quero alugar</h2><Steps items={RENT} /></section>
      <section aria-labelledby="tenho" className="mt-12"><h2 id="tenho" className="display text-3xl">Tenho algo para alugar</h2><Steps items={OWN} />
        <Link to="/anunciar" className="btn-primary mt-6">Anunciar grátis</Link></section>
      <section aria-labelledby="exemplos" className="mt-14">
        <h2 id="exemplos" className="display text-3xl">Exemplos de anúncios</h2>
        <p className="mt-2 max-w-2xl text-muted">São inventados, só para você ver como fica. Toque em um para abrir. Nenhum deles aparece na busca.</p>
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">{EXAMPLES.map(e => (
          <li key={e.title} className="grid"><button type="button" onClick={() => setOpen(e)} className="panel flex flex-col overflow-hidden text-left transition-colors hover:border-field">
            <span className="relative block w-full"><img src={e.photo} alt="" loading="lazy" className="aspect-4/3 w-full object-cover" /><Tagged /></span>
            <span className="flex flex-1 flex-col gap-1 p-3 sm:p-4"><span className="font-medium leading-snug">{e.title}</span>
              <span className="text-xl font-semibold tabular-nums">{brl(e.price)}<span className="text-base font-normal text-muted">/{e.period}</span></span>
              <span className="mt-auto flex items-center gap-1.5 text-sm text-muted"><CategoryIcon id={e.category} className="size-4 shrink-0" />{e.place}</span></span>
          </button></li>
        ))}</ul>
        <details className="mt-6 text-sm text-muted"><summary className="min-h-11 cursor-pointer py-2">Créditos das fotos</summary>
          <ul className="space-y-1">{EXAMPLES.map(e => <li key={e.title}>{e.title}: <a href={e.source} target="_blank" rel="noreferrer" className="link">{e.author}</a>, {e.licenseUrl ? <a href={e.licenseUrl} target="_blank" rel="noreferrer" className="link">{e.license}</a> : e.license}. Foto reduzida e recortada.</li>)}</ul>
          <p className="mt-4"><a href="/compartilhar.jpg" className="link">Imagem de divulgação do site</a>: montagem sob <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br" target="_blank" rel="noreferrer" className="link">CC BY-SA 4.0</a>, com as fotos recortadas e a placa do carro trocada. As marcas são dos seus donos e não têm ligação com o AlugaTudo.</p>
          <ul className="space-y-1">{SHARE_CREDITS.map(c => <li key={c.title}>{c.title}: <a href={c.source} target="_blank" rel="noreferrer" className="link">{c.author}</a>, <a href={c.licenseUrl} target="_blank" rel="noreferrer" className="link">{c.license}</a>.</li>)}</ul></details>
      </section>
      {open && <Modal title={open.title} onClose={() => setOpen(undefined)}><Detail e={open} /></Modal>}
    </div>
  );
}
