import { categoryById, type AttrDef, type Subcategory } from "./categories";
import { normalize, searchWords } from "./listing";

/** O que as pessoas escrevem no título e o nome do tipo não diz. Chave: categoria/tipo. */
const EXTRA: Record<string, string> = {
  "veiculos/carros": "carro suv sedan hatch argo mobi onix hb20 gol polo corolla civic compass renegade kwid",
  "veiculos/motos": "moto motocicleta scooter biz cg titan fan bros pcx nmax",
  "veiculos/utilitarios": "caminhao caminhonete fiorino saveiro strada bau munck",
  "veiculos/vans": "van sprinter onibus microonibus ducato",
  "veiculos/barcos": "barco lancha jet veleiro", "veiculos/trailers": "trailer motorhome reboque carretinha",
  "maquinas/terraplanagem": "escavadeira miniescavadeira retroescavadeira rolo compactador", "maquinas/elevacao": "empilhadeira plataforma tesoura guindaste",
  "maquinas/agricolas": "trator colheitadeira", "maquinas/geradores": "gerador compressor",
  "ferramentas/eletricas": "furadeira parafusadeira martelete rompedor serra lixadeira esmerilhadeira solda", "ferramentas/andaimes": "andaime escada escora",
  "ferramentas/betoneiras": "betoneira vibrador concreto", "ferramentas/jardinagem": "rocadeira motosserra soprador grama podador", "ferramentas/limpeza": "lavadora aspirador extratora",
  "festas/mesas-cadeiras": "mesa cadeira", "festas/tendas": "tenda palco", "festas/brinquedos": "pula inflavel brinquedo tobogã cama elastica", "festas/som-luz": "som caixa microfone luz iluminacao",
  "eletronicos/celulares": "iphone galaxy moto smartphone celular redmi", "eletronicos/cameras": "camera lente gopro canon nikon", "eletronicos/drones": "drone dji",
  "eletronicos/projetores": "projetor tela tv televisao", "eletronicos/computadores": "notebook macbook computador ipad tablet", "eletronicos/videogames": "playstation ps5 xbox nintendo videogame",
  "moveis/eletrodomesticos": "geladeira fogao freezer microondas", "moveis/climatizacao": "ar climatizador ventilador aquecedor", "moveis/moveis-casa": "sofa cama colchao armario",
  "moveis/escritorio": "escritorio reuniao", "imoveis/casas": "casa apartamento kitnet loft", "imoveis/temporada": "chacara sitio temporada praia",
  "imoveis/comercial": "sala loja galpao", "imoveis/saloes": "salao estudio", "imoveis/vagas": "vaga deposito box",
  "esportes/bicicletas": "bicicleta bike patinete", "esportes/camping": "barraca mochila", "esportes/aquaticos": "prancha caiaque sup", "esportes/fitness": "esteira halter",
  "musica/cordas": "violao guitarra baixo violino", "musica/teclas": "piano teclado", "musica/percussao": "bateria cajon", "musica/sopro": "saxofone flauta trompete",
  "moda/vestidos": "vestido noiva", "moda/ternos": "terno smoking", "moda/fantasias": "fantasia", "moda/malas": "mala bolsa",
  "bebes/carrinhos": "carrinho cadeirinha", "bebes/bercos": "berco", "bebes/brinquedos-infantis": "brinquedo",
  "saude/cadeiras-rodas": "cadeira roda", "saude/camas": "cama", "saude/muletas": "muleta andador", "saude/respiratorios": "oxigenio inalador cpap",
};
const ALIASES: Record<string, string> = { iphone: "apple", galaxy: "samsung", redmi: "xiaomi", sedan: "seda", volt: "v", volts: "v", chevrolet: "chevrolet", vw: "volkswagen" };
const STOP = new Set(["de", "do", "da", "e", "ou", "com", "para", "em", "a", "o", "outr@", "outro"]);

/** Palavras sem acento, plural nem gênero; "256GB" vira "256 gb". */
const tokens = (s: string) => searchWords(s.replace(/(\d)(?=\p{L})/gu, "$1 "))
  .map(w => (w.length < 4 ? w : w.replace(/s$/, "").replace(/[ao]$/, "@")));
const has = (title: string[], phrase: string[]) =>
  phrase.length > 0 && title.some((_, i) => phrase.every((w, k) => title[i + k] === w));

/** Só o que o anunciante pode ter escrito. Estado do item e quilometragem são declarações dele: nunca sugeridos. */
const NEVER = new Set(["condicao", "limite-km", "bateria"]);
const UNITS: Record<string, string> = { "m²": "m[2²]", m: "m(?:etros?)?", L: "l(?:itros?)?", pessoas: "(?:pessoas|lugares|convidados)", kVA: "kva" };

function suggestAttr(def: AttrDef, title: string, words: string[]): string | undefined {
  if (NEVER.has(def.key)) return;
  if (def.type === "number") {
    if (def.key === "ano") return /(?<![\d.,])(19[5-9]\d|20[0-4]\d)(?![\d.,]*\d)/.exec(title)?.[1];
    const unit = def.unit ? UNITS[def.unit] ?? normalize(def.unit) : normalize(def.label);
    return new RegExp(`(?<![\\d.,])(\\d{1,7}(?:[.,]\\d{1,2})?)\\s*${unit}(?![a-z0-9²])`).exec(normalize(title))?.[1];
  }
  if (def.type !== "select") return;
  const label = tokens(def.label)[0]!;
  let best: { option: string; size: number } | undefined;
  for (const option of def.options ?? []) {
    if (/^Outr[oa]s?$/.test(option)) continue;
    for (const alternative of option.replace(/ ou mais$/, "").split(/ e | ou /)) {
      const t = tokens(alternative);
      // "2" ou "M" sozinhos não dizem nada: só valem ao lado do nome do campo ("2 quartos", "tamanho M").
      const vague = t.length === 1 && (/^\d+$/.test(t[0]!) || t[0]!.length < 3);
      const found = vague ? has(words, [t[0]!, label]) || has(words, [label, t[0]!]) : has(words, t);
      if (found && t.length > (best?.size ?? 0)) best = { option, size: t.length };
    }
  }
  return best?.option;
}

const withAliases = (title: string) => {
  const extra = normalize(title).split(/[^a-z0-9]+/).flatMap(w => ALIASES[w] ?? []);
  return tokens(title.replace(/\bvolts?\b/gi, "V")).concat("|", ...extra.map(tokens));
};

/** Campos do tipo que dá para ler no título. */
export function suggestAttrs(sub: Subcategory | undefined, title: string): Record<string, string> {
  const words = withAliases(title);
  return Object.fromEntries((sub?.attrs ?? []).flatMap(d => { const v = suggestAttr(d, title, words); return v ? [[d.key, v]] : []; }));
}

/** Tipo mais provável dentro da categoria; na dúvida, nenhum. */
export function suggestSubcategory(category: string, title: string): string {
  const subs = categoryById(category)?.subs ?? [];
  if (subs.length === 1) return subs[0]!.id;
  const words = tokens(title);
  const ranked = subs.map(s => {
    const options = (s.attrs ?? []).filter(a => ["marca", "tipo", "carroceria"].includes(a.key)).flatMap(a => a.options ?? []);
    const vocabulary = new Set(tokens([s.name, EXTRA[`${category}/${s.id}`] ?? "", ...options].join(" ")).filter(w => w.length > 1 && !STOP.has(w)));
    // O item costuma vir no começo: "Mesa com caixa de som" é mesa.
    return { id: s.id, score: words.reduce((sum, w, i) => sum + (vocabulary.has(w) ? 1 / (1 + i) : 0), 0) };
  }).sort((a, b) => b.score - a.score);
  return ranked[0] && ranked[0].score > 0 && ranked[0].score > (ranked[1]?.score ?? 0) ? ranked[0].id : "";
}
