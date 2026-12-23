import type { z } from "zod";
import { listingInput, type Attrs } from "../shared/listing";
import { hashPassword } from "./auth";
import { config } from "./config";
import { one, pool } from "./db";
import { migrate } from "./migrate";
import { createListing } from "./routes/listings";

export const DEMO = { email: "demo@alugatudo.test", password: "demo12345" };

type Demo = [string, string, string, string, Attrs, { h?: number; d?: number; s?: number; m?: number; c?: number; n?: number; e?: boolean; condo?: number; iptu?: number }, number, string, (string | null)?];
const SP = 3550308, RJ = 3304557, JF = 3136702, CAMPINAS = 3509502, CURITIBA = 4106902, SALVADOR = 2927408, BH = 3106200;
const LIST: Demo[] = [
  ["veiculos", "carros", "Fiat Argo 1.0 2023 completo", "Revisado, ar-condicionado e direção elétrica. Quilometragem livre dentro do estado.", { marca: "Fiat", modelo: "Argo 1.0", ano: "2023", cambio: "Manual", combustivel: "Flex", lugares: "5", carroceria: "Hatch", "limite-km": "Livre", opcionais: ["Ar-condicionado", "Bluetooth"] }, { d: 14000, s: 84000, m: 285000, c: 100000, e: true }, JF, "São Mateus"],
  ["veiculos", "carros", "Jeep Compass Longitude automático", "Bancos de couro, porta-malas grande e multimídia. Ideal para viagem em família.", { marca: "Jeep", modelo: "Compass Longitude", ano: "2022", cambio: "Automático", combustivel: "Flex", lugares: "5", carroceria: "SUV", opcionais: ["Ar-condicionado", "Bancos de couro", "Câmera de ré"] }, { d: 32000, s: 196000, c: 200000 }, SP, "Moema", "Zona Sul"],
  ["veiculos", "vans", "Van Sprinter 19 lugares com motorista", "Excursões, eventos e translado de aeroporto. Motorista e combustível até 150 km inclusos.", { modelo: "Mercedes Sprinter", lugares: "19", motorista: "Com motorista" }, { d: 95000 }, BH, "Savassi", "Centro-Sul"],
  ["veiculos", "utilitarios", "Fiorino baú para mudança pequena", "Baú fechado, cordas e cobertores inclusos. Retire cheia e devolva cheia.", { modelo: "Fiat Fiorino", ano: "2021", motorista: "Opcional" }, { h: 4500, d: 22000 }, JF, "Benfica"],
  ["maquinas", "terraplanagem", "Miniescavadeira 1,7 t com operador", "Passa em vão de 1 metro. Transporte até a obra cobrado à parte conforme a distância.", { modelo: "Bobcat E17", ano: "2020", operador: "Com operador" }, { h: 16000, d: 110000, e: true }, CAMPINAS, "Barão Geraldo"],
  ["maquinas", "geradores", "Gerador silenciado 55 kVA", "Cabine silenciada, quadro de transferência e cabos de 20 m. Para eventos e obras.", { marca: "Stemac", potencia: "55", voltagem: "Trifásico" }, { d: 65000, s: 290000, m: 780000, e: true }, CURITIBA, "Boqueirão"],
  ["maquinas", "elevacao", "Plataforma tesoura elétrica 8 metros", "Uso interno, piso nivelado. Carregador incluso.", { modelo: "Genie GS-1932", altura: "8", operador: "Sem operador" }, { d: 38000, s: 150000, m: 420000 }, SP, "Tatuapé", "Zona Leste"],
  ["ferramentas", "betoneiras", "Betoneira 400 litros com motor 2 CV", "Revisada, correia nova. Ajudo a carregar na retirada.", { marca: "CSM", volume: "400", voltagem: "220 V" }, { d: 7000, s: 28000, m: 65000, e: true }, JF, "Santa Luzia"],
  ["ferramentas", "eletricas", "Martelete rompedor 10 kg com ponteiros", "Vai com ponteiro, talhadeira e maleta. Aviso: consome bem, use tomada de 20 A.", { tipo: "Marteletes e rompedores", marca: "Bosch", voltagem: "220 V" }, { d: 9000, s: 36000 }, RJ, "Tijuca", "Zona Norte"],
  ["ferramentas", "andaimes", "Andaime tubular, torre de 6 metros", "Torre completa com sapatas, travas e piso metálico. Preço por torre.", { altura: "6" }, { s: 12000, m: 32000, n: 10, e: true }, SALVADOR, "Pituba"],
  ["festas", "mesas-cadeiras", "Cadeiras plásticas brancas para festa", "Cadeiras sem braço, empilháveis e higienizadas. Pedido mínimo de 20 unidades.", { material: "Plástico" }, { d: 250, n: 400, e: true }, JF, "Centro"],
  ["festas", "mesas-cadeiras", "Mesas de madeira dobráveis 1,20 m", "Mesas de bar em madeira, acomodam quatro pessoas. Toalhas à parte.", { material: "Madeira" }, { d: 1500, n: 60 }, CAMPINAS, "Cambuí"],
  ["festas", "brinquedos", "Pula-pula 3 metros com rede de proteção", "Montagem inclusa em até 15 km. Crianças de 3 a 12 anos, com adulto por perto.", { idade: "3" }, { d: 18000, e: true }, SP, "Santana", "Zona Norte"],
  ["festas", "som-luz", "Kit som para festa até 100 pessoas", "Duas caixas ativas, mesa de 8 canais, dois microfones sem fio e tripés.", { marca: "JBL", voltagem: "Bivolt" }, { d: 25000, c: 50000, e: true }, RJ, "Botafogo", "Zona Sul"],
  ["eletronicos", "cameras", "Sony A7 IV com lente 24-70 f/2.8", "Vai com duas baterias, cartão de 128 GB e bolsa. Retirada com documento e contrato.", { modelo: "Sony A7 IV" }, { d: 38000, s: 190000, c: 500000 }, SP, "Vila Madalena", "Zona Oeste"],
  ["eletronicos", "projetores", "Projetor Full HD com tela de 100 polegadas", "Cabo HDMI de 10 metros e tripé de tela inclusos. Bom para reunião e cinema em casa.", { modelo: "Epson FH52", voltagem: "Bivolt" }, { d: 12000 }, CURITIBA, "Batel"],
  ["moveis", "climatizacao", "Climatizador industrial 45 litros", "Refresca áreas de até 60 m². Abastecimento manual ou por mangueira.", { voltagem: "220 V" }, { d: 11000, s: 45000 }, SALVADOR, "Itapuã"],
  ["imoveis", "saloes", "Salão de festas para 120 convidados", "Cozinha equipada, banheiros acessíveis e estacionamento para 30 carros.", { pessoas: "120", area: "280" }, { h: 30000, d: 180000 }, JF, "Cascatinha"],
  ["esportes", "camping", "Barraca 4 pessoas com colchão inflável", "Coluna d'água de 2500 mm. Entrego limpa e seca, peço o mesmo na devolução.", { marca: "Naturehike" }, { d: 4500, s: 18000 }, BH, "Buritis", "Oeste"],
  ["moda", "vestidos", "Vestido de festa longo azul marinho", "Usado uma vez, veste 40 a 42. Lavagem inclusa no aluguel.", { tamanho: "M" }, { d: 16000 }, BH, "Lourdes", "Centro-Sul"],
  ["saude", "cadeiras-rodas", "Cadeira de rodas dobrável", "Leve, pneus antifuro e apoio de pés removível. Higienizada a cada aluguel.", { tipo: "Manual", carga: "100" }, { d: 1500, s: 6000, m: 15000, e: true }, RJ, "Copacabana", "Zona Sul"],
  ["imoveis", "casas", "Apartamento de 2 quartos com varanda", "Sol da manhã, perto do metrô e do parque. Contrato de 30 meses, aceita seguro-fiança.", { tipo: "Apartamento", quartos: "2", banheiros: "2", garagem: "1", area: "68", mobiliado: "Semimobiliado", detalhes: ["Armários na cozinha", "Varanda"], condominio: ["Elevador", "Portaria 24h"] }, { m: 360000, condo: 82000, iptu: 14000 }, SP, "Vila Mariana", "Zona Sul"],
];

/** Anúncios fictícios para desenvolvimento e testes. */
export async function seed() {
  const user = await one<{ id: string }>(
    "INSERT INTO users (account_type, name, legal_name, document, email, password_hash, phone, email_verified_at) VALUES ('pj', 'Locadora Demonstração', 'Locadora Demonstração Ltda', '11222333000181', $1, $2, '32999990000', now()) ON CONFLICT DO NOTHING RETURNING id",
    [DEMO.email, await hashPassword(DEMO.password)]);
  if (!user) return void console.log("exemplos já existem, nada a fazer");
  for (const [category, subcategory, title, description, attrs, p, cityId, neighborhood, zone] of [...LIST].reverse()) {
    const input: z.input<typeof listingInput> = { category, subcategory, title, description, attrs, quantity: p.n ?? 1, priceHour: p.h ?? null, priceDay: p.d ?? null,
      priceWeek: p.s ?? null, priceMonth: p.m ?? null, deposit: p.c ?? null, condoFee: p.condo ?? null, iptu: p.iptu ?? null, delivery: p.e ?? false, cep: "", cityId, zone: zone ?? null, neighborhood, phone: "32999990000", images: [] };
    await createListing(user.id, listingInput.parse(input));
  }
  console.log(`${LIST.length} anúncios de exemplo. Login: ${DEMO.email} / ${DEMO.password}`);
}

if (process.argv[1]?.endsWith("seed.ts")) {
  if (config.production) throw new Error("O seed cria uma conta com senha conhecida: não rode em produção.");
  await migrate();
  await seed();
  await pool.end();
}
