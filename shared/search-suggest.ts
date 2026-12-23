import { categoryById, subcategoryById } from "./categories";
import { normalize, searchWords } from "./listing";

export type Suggestion = { label: string; where: string; category: string; params: Record<string, string> };

/**
 * "categoria/tipo|Nome na lista|outras palavras para a mesma coisa". Com "=" antes do nome, a sugestão
 * abre o tipo inteiro; sem "=", também busca o nome, porque o tipo mistura coisas diferentes.
 */
const ITEMS = `
veiculos/carros|=Carros|carro automovel auto viajar viagem passear uber aplicativo dirigir locadora sedan hatch
veiculos/carros|SUV|jipe
veiculos/motos|=Motos|moto motocicleta motoca scooter biz entrega motoboy
veiculos/utilitarios|=Caminhões e caminhonetes|caminhao caminhonete mudanca frete carreto bau fiorino strada saveiro transportar
veiculos/vans|=Vans e ônibus|van onibus micro excursao viagem grupo
veiculos/barcos|=Barcos e jet skis|barco lancha jet ski pescar pescaria
veiculos/trailers|=Trailers e carretinhas|trailer carretinha reboque motorhome
maquinas/terraplanagem|Retroescavadeira|retro escavadeira cavar buraco terra terreno trator
maquinas/terraplanagem|=Escavadeiras e terraplanagem|escavadeira terraplanagem rolo compactador patrola
maquinas/elevacao|Empilhadeira|empilhar pallet palete
maquinas/elevacao|Plataforma|elevatoria altura tesoura
maquinas/agricolas|Trator|roca plantar arar fazenda agricola
maquinas/geradores|Gerador|energia luz eletricidade
maquinas/geradores|Compressor|ar pintura
ferramentas/eletricas|Furadeira|furar parede buraco broca parafusadeira
ferramentas/eletricas|Parafusadeira|parafuso parafusar furadeira
ferramentas/eletricas|Martelete|rompedor britadeira quebrar piso concreto parede
ferramentas/eletricas|Serra|serrar cortar madeira circular marmore makita
ferramentas/eletricas|Esmerilhadeira|lixadeira esmeril cortar ferro
ferramentas/eletricas|Solda|soldar inversora maquina
ferramentas/andaimes|Andaime|obra pintar predio altura
ferramentas/andaimes|Escada|subir telhado altura
ferramentas/andaimes|Escora|laje obra
ferramentas/betoneiras|=Betoneiras|betoneira concreto cimento massa obra laje
ferramentas/jardinagem|Roçadeira|rocar mato grama cortar capim lote
ferramentas/jardinagem|Cortador de grama|cortar jardim aparador
ferramentas/jardinagem|Motosserra|arvore cortar galho podar serra
ferramentas/limpeza|Lavadora|lavar vap wap jato pressao quintal limpeza carro
ferramentas/limpeza|Extratora|lavar sofa tapete estofado limpeza
festas/mesas-cadeiras|=Mesas e cadeiras|mesa cadeira festa aniversario casamento evento churrasco jogo
festas/tendas|=Tendas e palcos|tenda palco festa evento casamento chuva cobertura
festas/brinquedos|Pula-pula|pula cama elastica trampolim festa infantil crianca aniversario
festas/brinquedos|=Brinquedos e infláveis|brinquedo inflavel tobogã piscina bolinha festa infantil crianca
festas/som-luz|Caixa de som|som musica jbl festa microfone karaoke
festas/som-luz|=Som e iluminação|som luz iluminacao dj festa evento
festas/decoracao|=Decoração de festa|decoracao painel arco toalha louca prato talher taca festa aniversario casamento
eletronicos/celulares|=Celulares|celular telefone smartphone
eletronicos/celulares|iPhone|apple celular
eletronicos/cameras|=Câmeras e lentes|camera maquina fotografica foto fotografia filmar filmadora gopro lente
eletronicos/drones|=Drones|drone filmar cima dji
eletronicos/projetores|Projetor|datashow slide telao filme apresentacao
eletronicos/projetores|TV|televisao televisor tela
eletronicos/computadores|Notebook|laptop computador macbook
eletronicos/computadores|=Computadores e notebooks|computador pc desktop tablet ipad
eletronicos/videogames|=Videogames|videogame jogo playstation ps4 ps5 xbox nintendo
moveis/moveis-casa|Sofá|sala estofado
moveis/moveis-casa|Cama|colchao dormir visita solteiro casal
moveis/moveis-casa|=Móveis para casa|movel armario guarda roupa rack comoda mesa
moveis/escritorio|=Móveis para escritório|escritorio cadeira mesa reuniao trabalho
moveis/eletrodomesticos|Geladeira|refrigerador frigobar
moveis/eletrodomesticos|Freezer|congelador gelar cerveja bebida festa
moveis/eletrodomesticos|Máquina de lavar|lavar roupa lavadora tanquinho
moveis/eletrodomesticos|Fogão|cozinhar cozinha forno
moveis/climatizacao|=Ar-condicionado e ventiladores|ar condicionado ventilador climatizador aquecedor calor frio
imoveis/casas|Casa|morar moradia residencia aluguel
imoveis/casas|Apartamento|apto ape morar moradia
imoveis/casas|Quarto|morar republica estudante kitnet quitinete
imoveis/temporada|=Casa de temporada e chácara|chacara sitio temporada praia ferias feriado piscina rancho fazenda viagem casa
imoveis/comercial|=Salas, lojas e galpões|sala loja galpao ponto comercial comercio negocio
imoveis/saloes|=Salões de festa|salao espaco festa casamento aniversario evento buffet
imoveis/vagas|=Vagas de garagem|vaga garagem estacionamento deposito guardar
esportes/bicicletas|=Bicicletas e patinetes|bicicleta bike patinete pedalar
esportes/camping|Barraca|camping acampar acampamento trilha mochila
esportes/aquaticos|=Pranchas e caiaques|prancha caiaque surf sup remo
esportes/fitness|Esteira|academia ginastica exercicio correr
musica/cordas|Violão|instrumento tocar
musica/cordas|Guitarra|instrumento tocar baixo
musica/teclas|Teclado|piano instrumento tocar
musica/percussao|=Bateria e percussão|bateria percussao tambor cajon
musica/sopro|=Instrumentos de sopro|sopro saxofone flauta trompete
moda/vestidos|=Vestidos de festa e noiva|vestido noiva madrinha formatura debutante casamento roupa longo
moda/ternos|=Ternos e trajes|terno smoking noivo padrinho formatura casamento roupa paleto gravata
moda/fantasias|=Fantasias|fantasia carnaval halloween cosplay roupa
moda/malas|Mala|bagagem viajar viagem bolsa
bebes/carrinhos|Carrinho de bebê|bebe neném crianca passear
bebes/carrinhos|Cadeirinha|bebe conforto crianca carro
bebes/bercos|=Berços|berco bebe nenem dormir
bebes/brinquedos-infantis|=Brinquedos infantis|brinquedo crianca bebe
saude/cadeiras-rodas|=Cadeiras de rodas|cadeira roda idoso deficiente cadeirante operado cirurgia
saude/camas|=Camas hospitalares|cama hospitalar hospital doente idoso acamado
saude/muletas|=Muletas e andadores|muleta andador bengala bota quebrou perna pe operado cirurgia
saude/respiratorios|=Aparelhos de respiração|respirar oxigenio inalador nebulizador cpap apneia`;

/** Modelos que muita gente digita em vez de "carro" ou "moto". */
const MODELS: Record<string, string> = {
  "veiculos/carros": "Argo Celta Civic Compass Corolla Corsa Creta Duster EcoSport Fiesta Fox Gol HB20 HR-V Kicks Kwid Mobi Nivus Onix Palio Polo Prisma Renegade Sandero Siena T-Cross Tracker Uno Voyage Hilux S10 Toro Ranger Amarok",
  "veiculos/motos": "Bros CG Fazer NMax PCX Titan Twister",
  "veiculos/vans": "Ducato Kombi Sprinter",
};
const FILLER = new Set(("a o as os um uma uns umas de do da dos das em no na e ou com por pra pro para eu meu minha que quero queria preciso precisando procuro "
  + "alugar alugo aluga aluguel alugando locar locacao achar ver tem barato barata perto mim fazer usar dia hoje").split(" "));

/** Singular e sem gênero, para "cadeiras" e "cadeira" serem a mesma palavra. */
const words = (s: string) => searchWords(s).map(w => (w.length < 4 ? w : w.replace(/s$/, ""))).filter(w => !FILLER.has(w));

type Entry = Suggestion & { name: string[]; other: string[]; generic: boolean };
const entry = (path: string, label: string, other: string, extra: Record<string, string>, generic = false): Entry => {
  const [category, sub] = path.split("/") as [string, string];
  return { label, category, generic, name: words(label), other: words(other), params: { categoria: category, sub, ...extra },
    where: generic ? categoryById(category)!.name : subcategoryById(category, sub)!.name };
};
const ENTRIES: Entry[] = [
  ...ITEMS.trim().split("\n").map(line => {
    const [path, name, other] = line.split("|") as [string, string, string];
    return name.startsWith("=") ? entry(path, name.slice(1), other, {}, true) : entry(path, name, other, { q: name });
  }),
  ...["veiculos/carros", "veiculos/motos", "eletronicos/celulares"].flatMap(path => {
    const [category, sub] = path.split("/");
    const brands = subcategoryById(category, sub)!.attrs!.find(a => a.key === "marca")!.options!;
    return brands.filter(b => b !== "Outra").map(b => entry(path, b, b === "Volkswagen" ? "vw" : b === "Chevrolet" ? "gm chevy" : "", { a_marca: b }));
  }),
  ...Object.entries(MODELS).flatMap(([path, names]) => names.split(" ").map(m => entry(path, m, "", { q: m }))),
];

/** Distância de edição com troca de letras vizinhas, limitada: só interessa se cabe em `max`. */
function near(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1);
    d[i]![j] = v;
  }
  return d[a.length]![b.length]! <= max;
}
/** Como se fala: "xicara", "caza", "furadera", "quejo" chegam perto da grafia certa. */
const sound = (w: string) => w.replace(/ph/g, "f").replace(/ch/g, "x").replace(/ss|ç|c(?=[ei])/g, "s").replace(/z/g, "s").replace(/qu|c|k/g, "k")
  .replace(/^h/, "").replace(/y/g, "i").replace(/w/g, "v").replace(/ei/g, "e").replace(/ou/g, "o").replace(/l$/, "u").replace(/(.)\1/g, "$1");

function matchWord(typed: string, word: string): number {
  if (typed === word) return 10;
  if (typed.length > 1 && word.startsWith(typed)) return 8;
  if (typed.length < 4) return 0;
  const a = sound(typed), b = sound(word);
  if (a.length > 2 && a === b) return 7;
  // Erro no meio da palavra ainda incompleta: compara só o começo.
  const max = typed.length > 6 ? 2 : 1;
  if (near(a, b, max)) return 5;
  return a.length > 4 && b.length > a.length && near(a, b.slice(0, a.length), 1) ? 4 : 0;
}

/** O que a pessoa provavelmente quer, a partir do que já digitou. */
export function suggestSearch(text: string, max = 6): Suggestion[] {
  const typed = words(text);
  if (!typed.length || normalize(text).trim().length < 2) return [];
  const best = (list: string[], t: string) => list.reduce((m, w) => Math.max(m, matchWord(t, w)), 0);
  const ranked = ENTRIES.map((e, i) => {
    const score = typed.reduce((sum, t) => sum + Math.max(best(e.name, t) * 1.2, best(e.other, t)), 0);
    return { e, i, score: score && score + (e.generic ? 0.5 : 0) };
  }).filter(r => r.score > 0).sort((a, b) => b.score - a.score || a.i - b.i);
  // Se alguma bate bem, as que só lembram de longe atrapalham.
  const floor = (ranked[0]?.score ?? 0) * 0.6;
  return ranked.filter(r => r.score >= floor).slice(0, max).map(({ e }) => ({ label: e.label, where: e.where, category: e.category, params: e.params }));
}

/** Para quem ainda não digitou nada: exemplos do que existe aqui. */
export const EXAMPLES: Suggestion[] = ["Carros", "Furadeira", "Mesas e cadeiras", "Casa de temporada e chácara", "Vestidos de festa e noiva", "Cadeiras de rodas"]
  .map(label => { const e = ENTRIES.find(x => x.label === label)!; return { label, where: e.where, category: e.category, params: e.params }; });

