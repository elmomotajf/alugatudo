import { CircleHelp, CirclePlus, Heart, House, LayoutList, MessageCircle, Search, ShieldAlert, UserRound, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Notices } from "@/components/Notices";
import { SearchBox } from "@/components/SearchBox";
import { outdated } from "@/lib/api";
import { loadPlace, placeParams } from "@/lib/place";
import { useSession } from "@/lib/session";

const Logo = () => (
  <Link to="/" aria-label="AlugaTudo, página inicial" className="display flex shrink-0 items-center gap-2 text-2xl tracking-wider">
    <img src="/favicon.svg" alt="" className="size-8" /><span className="max-sm:sr-only">AlugaTudo</span>
  </Link>
);

function HeaderSearch() {
  const [params] = useSearchParams();
  const navigate = useNavigate(), { pathname } = useLocation();
  const onSearch = pathname === "/buscar";
  const [q, setQ] = useState(params.get("q") ?? "");
  useEffect(() => setQ(params.get("q") ?? ""), [params]);
  const search = () => {
    const next = onSearch ? new URLSearchParams(params) : new URLSearchParams(placeParams(loadPlace()));
    next.delete("pagina");
    if (q.trim()) next.set("q", q.trim()); else next.delete("q");
    navigate(`/buscar?${next}`);
  };
  // A sugestão começa uma busca nova: do que já estava filtrado, só o lugar continua.
  const here = Object.fromEntries([...params].filter(([k]) => ["uf", "regiao", "cidade", "zona", "bairro"].includes(k)));
  return (
    <form role="search" className="relative min-w-0 flex-1 md:max-w-md" onSubmit={e => { e.preventDefault(); search(); }}>
      <SearchBox value={q} onChange={setQ} onSearch={search} className="input pr-12"
        onPick={s => navigate(`/buscar?${new URLSearchParams({ ...(onSearch ? here : placeParams(loadPlace())), ...s.params })}`)} />
      <button aria-label="Buscar" className="absolute right-0 top-0 flex size-11 items-center justify-center text-sky"><Search className="size-5" /></button>
    </form>
  );
}

const Badge = ({ n, label = "não lidas" }: { n?: number; label?: string }) => (n ? <span className="rounded-full bg-brand px-1.5 text-sm font-semibold leading-5 text-white">{n}<span className="sr-only"> {label}</span></span> : null);

function BottomLink({ to, icon: Icon, label, badge }: { to: string; icon: LucideIcon; label: string; badge?: number }) {
  return (
    <NavLink to={to} end={to === "/"} className={({ isActive }) => `relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs ${isActive ? "text-sky" : "text-muted"}`}>
      <Icon className="size-6" strokeWidth={1.75} aria-hidden />{label}
      <span className="absolute left-1/2 top-0.5 ml-1.5"><Badge n={badge} /></span>
    </NavLink>
  );
}

export function Layout() {
  const { user, loading } = useSession();
  const { pathname, search } = useLocation();
  const checked = useRef(Date.now());
  // Ao trocar de página, quem ficou com o site aberto durante uma publicação passa para a versão nova. É o momento em que nada digitado se perde.
  useEffect(() => {
    if (Date.now() - checked.current < 60_000) return;
    checked.current = Date.now();
    void outdated().then(old => { if (old) location.reload(); });
  }, [pathname]);
  // No passo a passo de anunciar, o rodapé é a barra de progresso com Voltar e Continuar.
  const wizard = pathname === "/anunciar" && search.includes("etapa=");
  const nav = "hidden min-h-11 items-center gap-2 rounded-md px-3 hover:bg-raised lg:flex";
  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollRestoration />
      <a href="#conteudo" className="btn-primary fixed left-4 top-2 z-50 -translate-y-20 focus:translate-y-0">Ir para o conteúdo</a>
      <header className="sticky top-0 z-30 border-b border-line bg-bg">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
          <Logo />
          {pathname !== "/" && <HeaderSearch />}
          <nav aria-label="Principal" className="ml-auto flex items-center gap-1">
            <NavLink to="/como-funciona" className={`${nav} ${user ? "lg:hidden xl:flex" : ""}`}><CircleHelp className="size-5" strokeWidth={1.75} aria-hidden />Ver como o app funciona</NavLink>
            {user && <>
              <NavLink to="/meus-anuncios" className={nav}><LayoutList className="size-5" strokeWidth={1.75} aria-hidden />Meus anúncios</NavLink>
              <NavLink to="/conversas" className={nav}><MessageCircle className="size-5" strokeWidth={1.75} aria-hidden />Conversas<Badge n={user.unread} /></NavLink>
              <NavLink to="/favoritos" className={nav} aria-label="Favoritos"><Heart className="size-5" strokeWidth={1.75} aria-hidden /></NavLink>
              {user.admin && <NavLink to="/moderacao" className={nav}><ShieldAlert className="size-5" strokeWidth={1.75} aria-hidden /><span className="sr-only">Moderação</span><Badge n={user.openReports} label="denúncias abertas" /></NavLink>}
              <NavLink to="/conta" className={nav}><UserRound className="size-5" strokeWidth={1.75} aria-hidden />{user.name.split(" ")[0]}</NavLink>
            </>}
            {user && <Notices list={user.notices} />}
            {!user && !loading && <Link to="/entrar" className="btn hover:bg-raised">Entrar</Link>}
            <Link to="/anunciar" className="btn-primary hidden lg:inline-flex">Anunciar grátis</Link>
          </nav>
        </div>
      </header>
      {user && !user.emailVerified && !["/conta", "/anunciar", "/confirmar-email"].includes(pathname) && <p className="border-b border-line bg-raised px-4 py-2 text-center">
        Confirme seu e-mail para anunciar e conversar. <Link to="/conta" className="link">Ver como</Link></p>}
      <main id="conteudo" className="flex-1"><Outlet /></main>
      {!wizard && <><footer className="mt-16 border-t border-line pb-24 lg:pb-0">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-x-8 gap-y-2 px-4 py-6 text-muted">
          <p>AlugaTudo. O combinado, a entrega e o pagamento são feitos direto com o anunciante.</p>
          <p>Desconfie de quem pede sinal antes de você ver o item.</p>
          <nav aria-label="Institucional" className="flex w-full flex-wrap gap-x-6">
            {[["/como-funciona", "Ver como o app funciona"], ["/seguranca", "Segurança"], ["/termos", "Termos de Uso"], ["/privacidade", "Privacidade"], ["/cookies", "Cookies"]].map(([to, label]) => <Link key={to} to={to!} className="link inline-flex min-h-11 items-center">{label}</Link>)}
          </nav>
        </div>
      </footer>
      <nav aria-label="Atalhos" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] lg:hidden">
        <BottomLink to="/" icon={House} label="Início" />
        <BottomLink to="/buscar" icon={Search} label="Buscar" />
        <BottomLink to="/anunciar" icon={CirclePlus} label="Anunciar" />
        <BottomLink to="/conversas" icon={MessageCircle} label="Conversas" badge={user?.unread} />
        <BottomLink to="/conta" icon={UserRound} label="Conta" />
      </nav></>}
    </div>
  );
}
