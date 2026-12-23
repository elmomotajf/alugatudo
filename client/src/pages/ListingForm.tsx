import { Picture } from "../components/Picture";
import { CATEGORIES, categoryById, subcategoryById } from "@shared/categories";
import { listingExample } from "@shared/listing-examples";
import { brl, DESCRIPTION_MAX, listingInput, listingPath, mainPrice, MAX_PHOTOS, PERIODS, TITLE_MAX, type Attrs, type City, type ListingDetail, type ListingInput, type Photo, type SessionUser } from "@shared/listing";
import { ZONES } from "@shared/regions";
import { suggestAttrs, suggestSubcategory } from "@shared/suggest";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, ImagePlus, LoaderCircle, MapPin, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CategoryIcon } from "@/components/CategoryIcon";
import { PlaceButton } from "@/components/PlacePicker";
import { Alert, Field, formatPhone, invalid, MoneyInput, Spinner } from "@/components/ui";
import { api, ApiError, uploadPhoto } from "@/lib/api";
import { shrinkPhoto } from "@/lib/photo";
import { cityPlace, placeLabel, type Place } from "@/lib/place";
import { ConfirmEmail } from "@/components/ConfirmEmail";
import { useRequiredUser, useTitle } from "@/lib/session";
import { listingId, useListing } from "./ListingPage";

type Draft = Omit<ListingInput, "cityId" | "images" | "attrs"> & { attrs: Attrs; place: Place };
type Item = { key: string; photo?: Photo; error?: string; name: string };

const blank = (user: SessionUser): Draft => ({
  category: "", subcategory: "", title: "", description: "", attrs: {}, quantity: 1, priceHour: null, priceDay: null, priceWeek: null,
  priceMonth: null, deposit: null, condoFee: null, iptu: null, delivery: false, cep: "", place: {}, zone: null, neighborhood: "", phone: formatPhone(user.phone ?? ""),
});
const fromListing = (l: ListingDetail): Draft => ({
  ...l, cep: l.cep ?? "", phone: formatPhone(l.phone ?? ""), place: { uf: l.uf, regiao: l.regionId, cidade: l.cityId, cidadeNome: l.city },
});

const Section = ({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) => (
  <section className="border-t border-line py-8">
    <h2 className="text-xl font-semibold">{title}</h2>{hint && <p className="mt-1 text-muted">{hint}</p>}
    <div className="mt-5 space-y-5">{children}</div>
  </section>
);

function CategoryStep({ onPick }: { onPick: (category: string, sub: string) => void }) {
  const [open, setOpen] = useState<string>();
  return (
    <ul className="panel mt-6 divide-y divide-line">
      {CATEGORIES.map(c => (
        <li key={c.id}>
          <button type="button" aria-expanded={open === c.id} onClick={() => (c.subs.length === 1 ? onPick(c.id, c.subs[0]!.id) : setOpen(open === c.id ? undefined : c.id))}
            className="flex min-h-14 w-full items-center gap-4 px-4 text-left font-medium hover:bg-raised focus-visible:-outline-offset-2">
            <CategoryIcon id={c.id} className="size-6 text-sky" />{c.name}
          </button>
          {open === c.id && <ul className="pb-3">{c.subs.map(s => (
            <li key={s.id}><button type="button" onClick={() => onPick(c.id, s.id)} className="min-h-11 w-full pl-14 pr-4 text-left text-muted hover:bg-raised hover:text-ink focus-visible:-outline-offset-2">{s.name}</button></li>
          ))}</ul>}
        </li>
      ))}
    </ul>
  );
}

/** Primeira tela do anúncio novo: clicar já avança. */
function CategoryCards({ onPick }: { onPick: (category: string) => void }) {
  return (
    <ul className="mt-8 grid gap-3 sm:grid-cols-2">
      {CATEGORIES.map(c => (
        <li key={c.id}>
          <button type="button" onClick={() => onPick(c.id)} className="panel flex size-full min-h-20 items-center gap-4 p-4 text-left hover:border-sky hover:bg-raised">
            <CategoryIcon id={c.id} className="size-8 shrink-0 text-sky" />
            <span><span className="block font-semibold">{c.name}</span><span className="block text-sm text-muted">{c.subs.length > 1 ? c.subs.slice(0, 3).map(s => s.name).join(", ") : "O que não coube nas demais"}</span></span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const STEPS = [
  { id: "titulo", question: "Como vai ser o título do anúncio?", hint: "Diga o que é, a marca e o tamanho. Usamos o título para adiantar os próximos campos.", fields: ["title"] },
  { id: "fotos", question: "Agora adicione as fotos", hint: "A primeira é a capa. Mostre o item inteiro, os acessórios e qualquer marca de uso.", fields: ["images"] },
  { id: "caracteristicas", question: "Conte os detalhes", hint: "Só os campos sem “opcional” são obrigatórios.", fields: ["category", "subcategory", "attrs", "quantity"] },
  { id: "descricao", question: "Descreva e diga onde está", hint: "O anúncio mostra só o bairro e a cidade. O CEP não aparece para ninguém.", fields: ["description", "cep", "cityId", "zone", "neighborhood"] },
  { id: "preco", question: "Hora de definir o preço", hint: "Preencha os períodos que você aceita. Se alugar várias unidades, informe o preço de cada uma.",
    fields: ["priceHour", "priceDay", "priceWeek", "priceMonth", "deposit", "condoFee", "iptu", "delivery"] },
  { id: "contato", question: "Confira e publique", hint: "", fields: ["phone"] },
] as const;
const stepOf = (field: string) => STEPS.findIndex(s => (s.fields as readonly string[]).includes(field.split(".")[0]!));

function Photos({ items, setItems, error }: { items: Item[]; setItems: (fn: (v: Item[]) => Item[]) => void; error?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [extra, setExtra] = useState(false);
  async function add(files: File[]) {
    setExtra(files.length > MAX_PHOTOS - items.length);
    const queue = files.slice(0, MAX_PHOTOS - items.length).map(file => ({ file, key: crypto.randomUUID() }));
    // Calculado já: o React roda a função do setItems depois, quando a fila pode estar vazia.
    const added: Item[] = queue.map(q => ({ key: q.key, name: q.file.name }));
    setItems(v => [...v, ...added]);
    const patch = (key: string, p: Partial<Item>) => setItems(v => v.map(i => (i.key === key ? { ...i, ...p } : i)));
    // Três por vez: rápido o bastante sem sufocar uma conexão de celular.
    await Promise.all([0, 1, 2].map(async () => {
      for (let q = queue.shift(); q; q = queue.shift()) {
        const { key, file } = q;
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
          patch(key, { error: /\.hei[cf]$/i.test(file.name) ? "HEIC não é aceito. Salve como JPG" : "Use JPG, PNG ou WebP" }); continue;
        }
        if (file.size > 40 * 1024 * 1024) { patch(key, { error: "Passa de 40 MB" }); continue; }
        await shrinkPhoto(file).then(small => uploadPhoto<{ photo: Photo }>(small)).then(r => patch(key, { photo: r.photo }), e => patch(key, { error: (e as Error).message }));
      }
    }));
  }
  const move = (i: number, d: number) => setItems(v => { const n = [...v]; [n[i], n[i + d]] = [n[i + d]!, n[i]!]; return n; });
  const tool = "flex size-11 items-center justify-center hover:text-sky disabled:opacity-30";
  return (
    <div>
      <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="Escolher fotos"
        onChange={e => { void add([...(e.target.files ?? [])]); e.target.value = ""; }} />
      {extra && <p role="status" className="mb-3 text-muted">São no máximo {MAX_PHOTOS} fotos por anúncio. As que passaram do limite não foram incluídas.</p>}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); void add([...e.dataTransfer.files]); }}>
        {items.map((it, i) => (
          <li key={it.key} data-testid="foto" className={`panel overflow-hidden ${it.error ? "border-danger" : ""}`}>
            <div className="relative flex aspect-square items-center justify-center bg-raised p-2 text-center text-sm">
              {it.photo ? <Picture src={it.photo.thumb} alt={`Foto ${i + 1}`} className="absolute inset-0 size-full object-cover" />
                : it.error ? <span role="alert" className="text-danger">{it.error}<span className="block break-all text-muted">{it.name}</span></span>
                  : <LoaderCircle className="size-6 animate-spin text-sky" aria-label="Enviando" />}
              {i === 0 && it.photo && <span className="absolute left-2 top-2 rounded bg-bg/85 px-2 py-0.5">Capa</span>}
            </div>
            <div className="flex justify-between">
              <button type="button" className={tool} disabled={i === 0} aria-label={`Mover foto ${i + 1} para antes`} onClick={() => move(i, -1)}><ArrowLeft className="size-4" /></button>
              <button type="button" className={tool} aria-label={`Remover foto ${i + 1}`} onClick={() => setItems(v => v.filter(x => x.key !== it.key))}><Trash2 className="size-4" /></button>
              <button type="button" className={tool} disabled={i === items.length - 1} aria-label={`Mover foto ${i + 1} para depois`} onClick={() => move(i, 1)}><ArrowRight className="size-4" /></button>
            </div>
          </li>
        ))}
        {items.length < MAX_PHOTOS && <li>
          <button type="button" onClick={() => input.current?.click()} className="flex size-full min-h-40 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-field text-sky hover:bg-raised">
            <ImagePlus className="size-7" strokeWidth={1.5} aria-hidden />Adicionar fotos<span className="text-sm text-muted">{items.length} de {MAX_PHOTOS}</span>
          </button>
        </li>}
      </ul>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}

function Editor({ user, listing }: { user: SessionUser; listing?: ListingDetail }) {
  const navigate = useNavigate(), client = useQueryClient();
  const [params] = useSearchParams();
  const step = STEPS.findIndex(s => s.id === params.get("etapa"));
  const [d, setD] = useState<Draft>(() => (listing ? fromListing(listing) : blank(user)));
  // Enquanto o servidor não tem onde guardar fotos, dá para anunciar sem elas.
  const noPhotos = useQuery({ queryKey: ["status"], queryFn: () => api<{ photos: boolean }>("/status"), staleTime: Infinity }).data?.photos === false;
  const [items, setItems] = useState<Item[]>(() => (listing?.photos ?? []).map(photo => ({ key: photo.id, photo, name: "" })));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [cepNote, setCepNote] = useState("");
  /** O que veio do título e o anunciante ainda não mexeu. */
  const [auto, setAuto] = useState<{ subcategory: string; attrs: Record<string, string> }>({ subcategory: "", attrs: {} });
  const form = useRef<HTMLFormElement>(null), heading = useRef<HTMLHeadingElement>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD(p => ({ ...p, [k]: v }));
  const category = categoryById(d.category), sub = subcategoryById(d.category, d.subcategory);

  const save = useMutation({
    mutationFn: (body: ListingInput) => (listing ? api<{ id: number }>(`/listings/${listing.id}`, "PUT", body) : api<{ id: number }>("/listings", "POST", body)),
    onSuccess: async ({ id }) => { await client.invalidateQueries(); navigate(listingPath({ id, title: d.title }), { replace: !listing }); },
    onError: e => { if (e instanceof ApiError) showErrors(e.fields); },
  });
  // Leva o foco ao primeiro campo com erro, na ordem em que aparece na tela.
  useEffect(() => { if (Object.keys(errors).length) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [errors]);
  // Etapa nova: o leitor de tela anuncia a pergunta.
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [step]);
  const dirty = !listing && !save.isSuccess && Boolean(d.title || items.length);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const uploading = items.some(i => !i.photo && !i.error), last = step === STEPS.length - 1;
  const goTo = (i: number) => navigate(i < 0 ? "/anunciar" : `/anunciar?etapa=${STEPS[i]!.id}`);
  /** No passo a passo, volta à primeira etapa que tem erro. */
  function showErrors(next: Record<string, string>) {
    setErrors(next);
    const first = Math.min(...Object.keys(next).map(stepOf).filter(i => i >= 0));
    if (!listing && Number.isFinite(first) && first !== step) goTo(first);
  }

  function check() {
    const { place, ...rest } = d;
    // Atributos de outra categoria (trocada no meio do preenchimento) não vão junto.
    const attrs = Object.fromEntries((sub?.attrs ?? []).map(a => [a.key, d.attrs[a.key] ?? ""]).filter(([, v]) => v!.length));
    const body = { ...rest, attrs, ...(!sub?.fees && { condoFee: null, iptu: null }), cityId: place.cidade as number, images: items.flatMap(i => i.photo?.id ?? []) };
    const found: Record<string, string> = {};
    for (const i of listingInput.safeParse(body).error?.issues ?? []) found[i.path.join(".")] ??= i.message;
    // No passo a passo dá para seguir com a foto ainda subindo; só publicar espera.
    if (uploading && (listing || last)) found.images = "Aguarde o envio das fotos terminar";
    else if (!listing && !noPhotos && !uploading && !body.images.length) found.images = "Adicione pelo menos uma foto para publicar";
    return { body, found };
  }
  function submit() {
    const { body, found } = check();
    save.reset();
    if (listing || last) {
      showErrors(found);
      if (!Object.keys(found).length) save.mutate(body);
      return;
    }
    const here = Object.fromEntries(Object.entries(found).filter(([k]) => stepOf(k) === step));
    setErrors(here);
    if (Object.keys(here).length) return;
    if (step === 0) suggest();
    goTo(step + 1);
  }

  /** Preenche a partir do título só o que está vazio ou que veio de uma sugestão anterior. */
  function suggest(chosen?: string) {
    const subcategory = chosen ?? (d.subcategory && d.subcategory !== auto.subcategory ? d.subcategory : suggestSubcategory(d.category, d.title));
    const found = suggestAttrs(subcategoryById(d.category, subcategory), d.title);
    const attrs = { ...d.attrs };
    for (const [k, v] of Object.entries(auto.attrs)) if (attrs[k] === v) delete attrs[k];
    const applied = Object.fromEntries(Object.entries(found).filter(([k]) => !attrs[k]?.length));
    setD(p => ({ ...p, subcategory, attrs: { ...attrs, ...applied } }));
    setAuto({ subcategory: chosen ? "" : subcategory, attrs: applied });
  }

  async function lookupCep(value: string) {
    set("cep", value);
    setCepNote("");
    if (value.replace(/\D/g, "").length !== 8) return;
    setCepNote("Buscando o endereço");
    try {
      const r = await api<{ city: City; neighborhood: string }>(`/locations/cep/${value.replace(/\D/g, "")}`);
      setD(p => (p.cep !== value ? p : { ...p, zone: null, neighborhood: r.neighborhood || p.neighborhood,
        place: cityPlace(r.city) }));
      setCepNote(placeLabel(cityPlace(r.city, r.neighborhood)));
    } catch (e) { setCepNote((e as Error).message); }
  }

  const zones = d.place.cidade ? ZONES[d.place.cidade] : undefined;

  const changePhotos: typeof setItems = v => { setItems(v); setErrors(({ images: _, ...rest }) => rest); };
  const photos = noPhotos ? <p className="panel px-4 py-3">O envio de fotos ainda não está ligado. Publique sem fotos e adicione depois, em Editar.</p> : <Photos items={items} setItems={changePhotos} error={errors.images} />;
  const example = listingExample(d.category, d.subcategory);
  const titleField = (
    <Field id="title" label="Título" error={errors.title} hint={`${d.title.length} de ${TITLE_MAX}`}>
      <input id="title" maxLength={TITLE_MAX} value={d.title} onChange={e => set("title", e.target.value)} className="input" placeholder={example.title} {...invalid("title", errors.title)} /></Field>
  );
  const descriptionField = (
    <Field id="description" label="Descrição" error={errors.description} hint={`Diga o estado do item, o que vai junto e as regras de uso. ${d.description.length} de ${DESCRIPTION_MAX}`}>
      <textarea id="description" rows={7} maxLength={DESCRIPTION_MAX} value={d.description} onChange={e => set("description", e.target.value)} className="input" placeholder={example.description} {...invalid("description", errors.description)} /></Field>
  );
  const attrFields = sub && <>
    <div className="grid gap-5 sm:grid-cols-2">
      {sub.attrs?.filter(a => a.type !== "multi").map(a => {
        const id = `attr-${a.key}`, error = errors[`attrs.${a.key}`], value = String(d.attrs[a.key] ?? "");
        const onChange = (v: string) => set("attrs", { ...d.attrs, [a.key]: v });
        const hint = value && auto.attrs[a.key] === value ? <span className="flex items-center gap-1.5 text-sky"><Sparkles className="size-3.5" aria-hidden />Sugerido pelo título, confira</span> : undefined;
        return <Field key={id} id={id} label={a.unit ? `${a.label} (${a.unit})` : a.label} optional={!a.required} error={error} hint={hint}>
          {a.type === "select"
            ? <select id={id} className="input" value={value} onChange={e => onChange(e.target.value)} {...invalid(id, error)}><option value="">Selecione</option>{a.options!.map(o => <option key={o}>{o}</option>)}</select>
            : <input id={id} className="input" maxLength={80} inputMode={a.type === "number" ? "decimal" : undefined} value={value} onChange={e => onChange(e.target.value)} {...invalid(id, error)} />}
        </Field>;
      })}
      <Field id="quantity" label="Quantidade" error={errors.quantity} hint="Quantas você tem ao todo. O que estiver alugado o site desconta sozinho.">
        <input id="quantity" inputMode="numeric" className="input" value={d.quantity || ""} onChange={e => set("quantity", Number(e.target.value.replace(/\D/g, "").slice(0, 6)))} {...invalid("quantity", errors.quantity)} /></Field>
    </div>
    {sub.attrs?.filter(a => a.type === "multi").map(a => {
      const chosen = [d.attrs[a.key] ?? []].flat();
      return <fieldset key={a.key}><legend className="mb-1 font-medium">{a.label} <span className="font-normal text-muted">(opcional)</span></legend>
        <div className="grid gap-x-5 sm:grid-cols-2">{a.options!.map(o => (
          <label key={o} className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 shrink-0 accent-brand" checked={chosen.includes(o)}
            onChange={e => set("attrs", { ...d.attrs, [a.key]: e.target.checked ? [...chosen, o] : chosen.filter(x => x !== o) })} />{o}</label>
        ))}</div></fieldset>;
    })}
  </>;
  const priceFields = <>
    <div className="grid gap-5 sm:grid-cols-2">
      {PERIODS.map(p => <Field key={p.id} id={p.field} label={`Por ${p.label}`} error={errors[p.field]}><MoneyInput id={p.field} value={d[p.field]} onChange={v => set(p.field, v)} error={errors[p.field]} /></Field>)}
    </div>
    {sub?.fees && <div className="grid gap-5 sm:grid-cols-2">
      <Field id="condoFee" label="Condomínio por mês" optional error={errors.condoFee}><MoneyInput id="condoFee" value={d.condoFee ?? null} onChange={v => set("condoFee", v)} error={errors.condoFee} /></Field>
      <Field id="iptu" label="IPTU por mês" optional error={errors.iptu}><MoneyInput id="iptu" value={d.iptu ?? null} onChange={v => set("iptu", v)} error={errors.iptu} /></Field>
    </div>}
    <Field id="deposit" label="Caução" optional error={errors.deposit} hint="Valor devolvido no fim do aluguel, se estiver tudo em ordem."><MoneyInput id="deposit" value={d.deposit} onChange={v => set("deposit", v)} error={errors.deposit} /></Field>
    {d.category !== "imoveis" && <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-brand" checked={d.delivery} onChange={e => set("delivery", e.target.checked)} />Entrego no local do cliente</label>}
  </>;
  const placeFields = (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field id="cep" label="CEP" optional error={errors.cep} hint={<span role="status" className="flex items-center gap-1.5">{cepNote && <MapPin className="size-4 shrink-0 text-sky" aria-hidden />}{cepNote || "Preenche a cidade e o bairro para você."}</span>}>
        <input id="cep" inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" className="input" value={d.cep.replace(/\D/g, "").replace(/^(\d{5})(\d)/, "$1-$2")}
          onChange={e => void lookupCep(e.target.value.replace(/\D/g, "").slice(0, 8))} {...invalid("cep", errors.cep)} /></Field>
      <div>
        <p className="mb-1.5 font-medium">Cidade</p>
        <PlaceButton id="cityId" cityOnly value={d.place} onChange={place => setD(p => ({ ...p, place, zone: null }))} className={`input ${errors.cityId ? "border-danger" : ""}`} />
        {errors.cityId && <p className="mt-1 text-sm text-danger">{errors.cityId}</p>}
      </div>
      {zones && <Field id="zone" label="Zona" optional error={errors.zone}><select id="zone" className="input" value={d.zone ?? ""} onChange={e => set("zone", e.target.value || null)}><option value="">Selecione</option>{zones.map(z => <option key={z}>{z}</option>)}</select></Field>}
      <Field id="neighborhood" label="Bairro" error={errors.neighborhood}><input id="neighborhood" maxLength={80} className="input" value={d.neighborhood} onChange={e => set("neighborhood", e.target.value)} {...invalid("neighborhood", errors.neighborhood)} /></Field>
    </div>
  );
  const phoneField = (
    <Field id="phone" label="Telefone ou WhatsApp" optional error={errors.phone} hint="Aparece só para quem confirmar o aluguel com você na conversa. Deixe em branco para atender só pelo chat.">
      <input id="phone" type="tel" autoComplete="tel-national" placeholder="(00) 00000-0000" className="input" value={d.phone ?? ""} onChange={e => set("phone", formatPhone(e.target.value))} {...invalid("phone", errors.phone)} /></Field>
  );
  const problems = <>
    {save.isError && <Alert>{save.error.message}</Alert>}
    {Object.keys(errors).length > 0 && !save.isError && <Alert>Confira os campos destacados para continuar.</Alert>}
  </>;

  if (listing) {
    if (!sub) return (
      <div className="mx-auto max-w-2xl px-4 pt-10">
        <h1 className="display text-4xl sm:text-5xl">Trocar categoria</h1>
        <CategoryStep onPick={(category, subcategory) => { setD(p => ({ ...p, category, subcategory })); window.scrollTo(0, 0); }} />
      </div>
    );
    return (
      <form ref={form} noValidate className="mx-auto max-w-2xl px-4 pt-10" onSubmit={e => { e.preventDefault(); submit(); }}>
        <h1 className="display text-4xl sm:text-5xl">Editar anúncio</h1>
        <p className="mb-8 mt-3 flex flex-wrap items-center gap-x-3 gap-y-1"><CategoryIcon id={d.category} className="size-5 text-sky" />{category!.name}, {sub.name}
          <button type="button" className="link min-h-8" onClick={() => set("subcategory", "")}>Trocar</button></p>
        <Section title="Fotos">{photos}</Section>
        <Section title="Descrição">{titleField}{descriptionField}{attrFields}</Section>
        <Section title="Preço do aluguel" hint={STEPS[4].hint}>{priceFields}</Section>
        <Section title="Localização" hint={STEPS[3].hint}>{placeFields}</Section>
        <Section title="Contato">{phoneField}</Section>
        <div className="space-y-4 border-t border-line pt-6">{problems}<button className="btn-primary min-h-12 w-full text-lg" disabled={save.isPending}>{save.isPending ? "Salvando" : "Salvar alterações"}</button></div>
      </form>
    );
  }

  if (step < 0) return (
    <div className="mx-auto max-w-3xl px-4 pt-10">
      <h1 className="display text-4xl sm:text-5xl">Olá, {user.name.split(" ")[0]}! O que você quer anunciar?</h1><p className="mt-2 text-muted">Escolha a categoria para começar. Anunciar é grátis.</p>
      <CategoryCards onPick={id => { if (id !== d.category) { setD(p => ({ ...p, category: id, subcategory: "", attrs: {} })); setAuto({ subcategory: "", attrs: {} }); } goTo(0); }} />
    </div>
  );
  // Recarregar a página no meio perde o rascunho: recomeça pela categoria.
  if (!category) return <Navigate to="/anunciar" replace />;

  const suggested = Object.entries(auto.attrs).filter(([k, v]) => d.attrs[k] === v).length;
  const price = mainPrice(d), cover = items.find(i => i.photo)?.photo;
  return (
    <form ref={form} noValidate className="mx-auto max-w-2xl px-4 pb-28 pt-8 sm:pt-12" onSubmit={e => { e.preventDefault(); submit(); }}>
      <p className="flex items-center gap-2 text-muted"><CategoryIcon id={d.category} className="size-5 text-sky" />{category.name}{sub && sub.name !== category.name && `, ${sub.name}`}</p>
      <h1 ref={heading} tabIndex={-1} className="mt-2 text-3xl font-semibold outline-none sm:text-4xl">{STEPS[step]!.question}</h1>
      {STEPS[step]!.hint && <p className="mt-2 text-muted">{STEPS[step]!.hint}</p>}
      <div className="mt-8 space-y-6">
        {step === 0 && titleField}
        {step === 1 && photos}
        {step === 2 && <>
          {sub ? category.subs.length > 1 && (
            <div className="panel flex items-center justify-between gap-4 px-4 py-3">
              <p><span className="block text-sm text-muted">{auto.subcategory === d.subcategory ? "Tipo sugerido pelo título" : "Tipo"}</span><span className="font-medium">{sub.name}</span></p>
              <button type="button" className="link min-h-11" onClick={() => set("subcategory", "")}>Trocar tipo</button>
            </div>
          ) : (
            <fieldset><legend className="mb-3 font-medium">Qual destes é o seu item?</legend>
              <ul className="grid gap-2 sm:grid-cols-2">{category.subs.map(s => <li key={s.id}><button type="button" onClick={() => suggest(s.id)} className="btn-ghost w-full justify-start text-left">{s.name}</button></li>)}</ul>
              {errors.subcategory && <p className="mt-2 text-sm text-danger">{errors.subcategory}</p>}
            </fieldset>
          )}
          {suggested > 0 && <p role="status" className="flex items-center gap-2 text-sky"><Sparkles className="size-4 shrink-0" aria-hidden />{suggested === 1 ? "Preenchemos 1 campo" : `Preenchemos ${suggested} campos`} pelo título. Confira antes de continuar.</p>}
          {attrFields}
        </>}
        {step === 3 && <>{descriptionField}{placeFields}</>}
        {step === 4 && priceFields}
        {last && <>
          <section aria-label="Resumo" className="panel flex gap-4 p-4">
            {cover && <Picture src={cover.thumb} alt="" className="size-24 shrink-0 rounded-md object-cover sm:size-32" />}
            <div className="min-w-0"><p className="break-words text-lg font-medium">{d.title}</p>
              {price && <p className="text-xl font-semibold tabular-nums">{brl(price.cents)}<span className="text-base font-normal text-muted">/{price.label}</span></p>}
              <p className="mt-1 text-muted">{placeLabel({ ...d.place, bairro: d.neighborhood })}</p></div>
          </section>
          {phoneField}
        </>}
        {problems}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)]">
        <div role="progressbar" aria-label="Progresso do anúncio" aria-valuemin={0} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-valuetext={`Etapa ${step + 1} de ${STEPS.length}`} className="h-1 bg-raised">
          <div className="h-full bg-sky transition-[width]" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-4 py-3">
          <button type="button" className="btn-ghost" onClick={() => { setErrors({}); goTo(step - 1); }}>Voltar</button>
          <span className="text-sm text-muted" aria-hidden>{step + 1} de {STEPS.length}</span>
          <button className="btn-primary px-6" disabled={save.isPending || (last && uploading)}>{save.isPending ? "Publicando" : last && uploading ? "Enviando fotos" : last ? "Publicar anúncio" : "Continuar"}</button>
        </div>
      </div>
    </form>
  );
}

export function ListingForm() {
  const { slug } = useParams();
  const user = useRequiredUser();
  const q = useListing(slug ? listingId(slug) : 0);
  useTitle(slug ? "Editar anúncio" : "Anunciar grátis");
  if (!user) return <Spinner />;
  if (!slug && !user.emailVerified) return <div className="mx-auto max-w-2xl px-4 pt-10"><h1 className="display mb-6 text-4xl">Anunciar grátis</h1><ConfirmEmail user={user} /></div>;
  if (!slug) return <Editor user={user} />;
  if (q.isError || (q.data && !q.data.mine)) return <div className="mx-auto max-w-2xl px-4 pt-10"><Alert>{q.error?.message ?? "Este anúncio não é seu."}</Alert></div>;
  return q.data ? <Editor user={user} listing={q.data} /> : <Spinner />;
}
