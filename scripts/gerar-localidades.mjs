// Gera shared/data/{regions,map}.json e server/data/cities.json a partir de fontes públicas:
//   IBGE (municípios e malha dos estados) e BrasilAPI (DDD de cada município, base Anatel).
// Uso: node scripts/gerar-localidades.mjs — só é preciso rodar de novo se o IBGE criar municípios.
import fs from "node:fs";

// Regiões do OLX: uma por DDD dentro de cada estado.
const REGIOES = {
  "sp-11": "São Paulo e região", "sp-12": "Vale do Paraíba e Litoral Norte", "sp-13": "Baixada Santista e Litoral Sul",
  "sp-14": "Região de Bauru e Marília", "sp-15": "Região de Sorocaba", "sp-16": "Região de Ribeirão Preto",
  "sp-17": "Região de São José do Rio Preto", "sp-18": "Região de Presidente Prudente", "sp-19": "Grande Campinas",
  "rj-21": "Rio de Janeiro e região", "rj-22": "Norte do Estado do Rio", "rj-24": "Serra, Angra dos Reis e região",
  "es-27": "Norte do Espírito Santo", "es-28": "Sul do Espírito Santo",
  "mg-31": "Belo Horizonte e região", "mg-32": "Região de Juiz de Fora", "mg-33": "Região de Governador Valadares e Teófilo Otoni",
  "mg-34": "Região de Uberlândia e Uberaba", "mg-35": "Região de Poços de Caldas e Varginha", "mg-37": "Região de Divinópolis",
  "mg-38": "Região de Montes Claros e Diamantina",
  "pr-41": "Região de Curitiba e Paranaguá", "pr-42": "Região de Ponta Grossa e Guarapuava", "pr-43": "Região de Londrina",
  "pr-44": "Região de Maringá", "pr-45": "Região de Foz do Iguaçu e Cascavel", "pr-46": "Região de Francisco Beltrão e Pato Branco",
  "sc-47": "Norte de Santa Catarina", "sc-48": "Florianópolis e região", "sc-49": "Oeste de Santa Catarina",
  "rs-51": "Regiões de Porto Alegre, Torres e Santa Cruz do Sul", "rs-53": "Regiões de Pelotas, Rio Grande e Bagé",
  "rs-54": "Regiões de Caxias do Sul e Passo Fundo", "rs-55": "Regiões de Santa Maria, Uruguaiana e Cruz Alta",
  "df-61": "Distrito Federal e região", "go-61": "Entorno do Distrito Federal", "go-62": "Grande Goiânia e Anápolis",
  "go-64": "Região de Rio Verde e Caldas Novas", "to-63": "Tocantins",
  "mt-65": "Região de Cuiabá", "mt-66": "Região de Rondonópolis e Sinop", "ms-67": "Mato Grosso do Sul",
  "ac-68": "Acre", "ro-69": "Rondônia",
  "ba-71": "Grande Salvador", "ba-73": "Sul da Bahia", "ba-74": "Região de Juazeiro e Jacobina",
  "ba-75": "Região de Feira de Santana e Alagoinhas", "ba-77": "Região de Vitória da Conquista e Barreiras",
  "se-79": "Sergipe", "pe-81": "Grande Recife", "pe-87": "Região de Petrolina e Garanhuns", "al-82": "Alagoas",
  "pb-83": "Paraíba", "rn-84": "Rio Grande do Norte", "ce-85": "Fortaleza e região",
  "ce-88": "Região de Juazeiro do Norte e Sobral", "pi-86": "Região de Teresina e Parnaíba", "pi-89": "Região de Picos e Floriano",
  "pa-91": "Região de Belém", "pa-93": "Região de Santarém", "pa-94": "Região de Marabá",
  "am-92": "Região de Manaus", "am-97": "Leste do Amazonas", "rr-95": "Roraima", "ap-96": "Amapá",
  "ma-98": "Região de São Luís", "ma-99": "Região de Imperatriz e Caxias",
};

const norm = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const key = s => norm(s).replace(/[^a-z0-9]/g, "");
const slug = s => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const json = async url => {
  for (let i = 0; ; i++) {
    const r = await fetch(url).catch(() => null);
    if (r?.ok) return r.json();
    if (i === 4) throw new Error(`falhou: ${url} (${r?.status})`);
    await new Promise(ok => setTimeout(ok, 1000 * 2 ** i));
  }
};
const lev = (a, b) => {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
};

const municipios = (await json("https://servicodados.ibge.gov.br/api/v1/localidades/municipios")).map(m => {
  const imediata = m["regiao-imediata"];
  return { id: m.id, name: m.nome, imediata: imediata.id, intermediaria: imediata["regiao-intermediaria"].id,
    uf: imediata["regiao-intermediaria"].UF.sigla.toLowerCase() };
});

const ddds = [...new Set(Object.keys(REGIOES).map(r => r.slice(3)))];
const listas = await Promise.all(ddds.map(async d => [d, (await json(`https://brasilapi.com.br/api/ddd/v1/${d}`)).cities]));
const ddd = new Map();
const sobras = [];
for (const [d, cities] of listas) {
  // A BrasilAPI informa um só estado por DDD; o DDD 61 e o 42, por exemplo, cobrem dois.
  const ufs = new Set(Object.keys(REGIOES).filter(r => r.endsWith(d)).map(r => r.slice(0, 2)));
  if (["42", "47", "49"].includes(d)) { ufs.add("pr"); ufs.add("sc"); }
  for (const c of cities) {
    const m = municipios.find(m => ufs.has(m.uf) && !ddd.has(m.id) && key(m.name) === key(c));
    if (m) ddd.set(m.id, d); else sobras.push([c, d, ufs]);
  }
}
// Grafias divergentes (Parati/Paraty, Embu/Embu das Artes…).
for (const [c, d, ufs] of sobras) {
  const best = municipios.filter(m => ufs.has(m.uf) && !ddd.has(m.id))
    .map(m => [key(m.name).startsWith(key(c)) ? 1 : lev(key(m.name), key(c)), m]).sort((a, b) => a[0] - b[0])[0];
  if (best && best[0] <= 3) ddd.set(best[1].id, d);
}
// Municípios novos e DDDs que só "vazam" de um estado vizinho: herdam a região dos vizinhos imediatos.
const votar = (m, campo) => {
  const votos = {};
  for (const v of municipios) if (v.uf === m.uf && v[campo] === m[campo] && REGIOES[`${v.uf}-${ddd.get(v.id)}`])
    votos[ddd.get(v.id)] = (votos[ddd.get(v.id)] ?? 0) + 1;
  return Object.entries(votos).sort((a, b) => b[1] - a[1])[0]?.[0];
};
const herdados = municipios.filter(m => !REGIOES[`${m.uf}-${ddd.get(m.id)}`]);
const decisoes = herdados.map(m => [m.id, votar(m, "imediata") ?? votar(m, "intermediaria"), m]);
for (const [id, d] of decisoes) ddd.set(id, d);
console.log("herdaram a região dos vizinhos:", decisoes.map(([, d, m]) => `${m.name}/${m.uf}→${d}`).join(", "));

const cities = municipios.map(m => [m.id, m.name, `${m.uf}-${ddd.get(m.id)}`]);
const invalidas = cities.filter(c => !REGIOES[c[2]]);
if (invalidas.length) throw new Error(`sem região: ${JSON.stringify(invalidas)}`);
const regions = Object.entries(REGIOES).map(([id, name]) => ({ id, uf: id.slice(0, 2), ddd: id.slice(3), name, slug: slug(name) }));
for (const r of regions) if (!cities.some(c => c[2] === r.id)) throw new Error(`região vazia: ${r.id}`);

// Mapa dos estados em SVG (projeção equirretangular basta nesta escala).
const estados = await json("https://servicodados.ibge.gov.br/api/v1/localidades/estados");
const sigla = Object.fromEntries(estados.map(e => [e.id, e.sigla.toLowerCase()]));
const malha = await json("https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?intrarregiao=UF&formato=application/vnd.geo+json&qualidade=minima");
const K = 12.5, X0 = -74.2, Y0 = 5.5;
const map = malha.features.map(f => {
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  const area = ring => Math.abs(ring.reduce((s, [x, y], i) => { const [a, b] = ring[(i + 1) % ring.length]; return s + x * b - a * y; }, 0)) / 2;
  // Ilhas oceânicas (Trindade, Noronha) ficam fora do quadro; ilhotas só pesam no arquivo.
  const rings = polys.map(p => p[0]).filter(r => r[0][0] < -34.5 && area(r) > 0.05);
  const d = rings.map(r => {
    const pts = r.map(([x, y]) => `${((x - X0) * K).toFixed(1)} ${((Y0 - y) * K).toFixed(1)}`).filter((p, i, a) => p !== a[i - 1]);
    return `M${pts.join("L")}Z`;
  }).join("");
  return { uf: sigla[f.properties.codarea], d };
});
fs.mkdirSync("server/data", { recursive: true });
fs.writeFileSync("server/data/cities.json", `[\n${cities.map(c => JSON.stringify(c)).join(",\n")}\n]\n`);
fs.writeFileSync("shared/data/regions.json", `[\n${regions.map(r => "  " + JSON.stringify(r)).join(",\n")}\n]\n`);
fs.writeFileSync("client/src/lib/brazil-map.json", `[\n${map.map(r => JSON.stringify(r)).join(",\n")}\n]\n`);
console.log(cities.length, "municípios,", regions.length, "regiões,", map.length, "estados no mapa");
