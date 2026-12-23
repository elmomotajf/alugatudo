import { categoryById } from "./categories";

type Text = [title: string, description: string];
/** Textos de exemplo do formulário de anunciar, por categoria e tipo. O primeiro tipo vale enquanto a pessoa ainda não escolheu. */
const EXAMPLES: Record<string, Record<string, Text>> = {
  veiculos: {
    carros: ["Fiat Argo 1.3 2023 completo", "Carro revisado, com ar e direção. Entrego com o tanque cheio. Precisa ter CNH há mais de 2 anos."],
    motos: ["Honda CG 160 Fan 2022", "Moto revisada, com baú e dois capacetes. Precisa ter CNH categoria A."],
    utilitarios: ["Fiorino baú 2021 para mudança pequena", "Leva até 650 kg. Alugo com ou sem motorista. Combustível por conta de quem aluga."],
    vans: ["Van Sprinter 19 lugares com motorista", "Ar-condicionado e bancos reclináveis. O motorista está incluído. Pedágio à parte."],
    barcos: ["Jet ski Sea-Doo 130 com carretinha", "Vai com dois coletes. É preciso ter habilitação náutica."],
    trailers: ["Carretinha para moto com documento em dia", "Leva uma moto ou até 400 kg. Seu carro precisa ter engate."],
  },
  maquinas: {
    terraplanagem: ["Miniescavadeira 1,8 t com operador", "Boa para vala, piscina e terreno apertado. Operador e transporte são combinados à parte."],
    elevacao: ["Plataforma tesoura elétrica 8 m", "Para piso plano. Vai com carregador e cinto. Mostro como usar na entrega."],
    agricolas: ["Trator Massey Ferguson 275 com grade", "Revisado, com grade de 14 discos. Alugo por dia ou por hora, com operador."],
    geradores: ["Gerador a diesel 30 kVA silencioso", "Para festa ou obra. Vai com cabo de 20 m. Diesel por conta de quem aluga."],
  },
  ferramentas: {
    eletricas: ["Martelete Bosch 800 W com brocas", "Funciona bem, 220 V. Vai na maleta, com três brocas e duas talhadeiras."],
    andaimes: ["Andaime tubular 1,5 m, 10 peças", "Vai com sapatas e travas. Monta até 5 metros. A entrega é combinada à parte."],
    betoneiras: ["Betoneira 400 L CSM com motor 2 CV", "Motor revisado, 220 V. Vai limpa e precisa voltar limpa."],
    jardinagem: ["Roçadeira a gasolina Stihl FS 55", "Vai com lâmina, fio e óculos de proteção. Combustível por conta de quem aluga."],
    limpeza: ["Lavadora de alta pressão Kärcher K3", "110 V, com mangueira de 6 m e dois bicos. Boa para carro, quintal e telhado."],
  },
  festas: {
    "mesas-cadeiras": ["Jogo de mesa com 4 cadeiras brancas", "Plástico reforçado, limpo e sem quebrados. O preço é por jogo. Tenho 20 jogos."],
    tendas: ["Tenda piramidal 6 x 6 m branca", "Montagem e desmontagem incluídas. O lugar precisa ser plano."],
    brinquedos: ["Cama elástica 3 m com rede de proteção", "Até 3 crianças por vez. Levo, monto e busco. Sempre com um adulto por perto."],
    "som-luz": ["Kit de som com 2 caixas e microfone", "Atende até 100 pessoas. Vai com cabos, tripés e entrada Bluetooth."],
    decoracao: ["Kit de decoração tema safári", "Painel, mesa, bandejas e bichinhos. Peças limpas. Item quebrado é cobrado."],
  },
  eletronicos: {
    celulares: ["iPhone 15 128 GB preto", "Desbloqueado, bateria em 92%. Vai com cabo e capinha. Peço caução."],
    cameras: ["Câmera Sony A7 III com lente 28-70 mm", "Vai com duas baterias, carregador, cartão de 64 GB e bolsa."],
    drones: ["Drone DJI Mini 3 com 3 baterias", "Vai com controle, hélices extras e maleta. Precisa ter experiência com voo."],
    projetores: ["Projetor Epson Full HD com tela de 100 pol.", "Vai com cabo HDMI e controle. Bom para reunião, festa e cinema em casa."],
    computadores: ["Notebook Dell i5 com 16 GB", "Formatado, com Windows e carregador. Bom para trabalho e aulas."],
    videogames: ["PlayStation 5 com 2 controles", "Vai com cabos e três jogos. Peço caução."],
  },
  moveis: {
    "moveis-casa": ["Sofá retrátil 3 lugares cinza", "Limpo e sem rasgos. Mede 2,10 m. O carreto é combinado à parte."],
    escritorio: ["Cadeira de escritório com apoio de braço", "Regula a altura e não tem rasgos. Tenho 8 iguais."],
    eletrodomesticos: ["Geladeira Consul 300 L branca", "Frost free, 110 V, gelando bem. Vai limpa."],
    climatizacao: ["Climatizador de ar 70 L para eventos", "220 V. Refresca cerca de 60 m². É só colocar água."],
  },
  imoveis: {
    casas: ["Apartamento de 2 quartos com varanda", "Terceiro andar, sol da manhã, perto do mercado. Aceita animal pequeno. Contrato de 12 meses."],
    temporada: ["Chácara com piscina para 15 pessoas", "Churrasqueira, 3 quartos e wi-fi. Entrada às 14h e saída às 12h. Som só até as 22h."],
    comercial: ["Sala comercial de 35 m² no centro", "Com banheiro, ar-condicionado e portaria. Água incluída no condomínio."],
    saloes: ["Salão de festas para 100 pessoas", "Mesas, cadeiras e cozinha incluídas. Funciona até as 23h. Limpeza à parte."],
    vagas: ["Vaga de garagem coberta 24 horas", "Portão eletrônico e câmera. Cabe um carro grande."],
  },
  esportes: {
    bicicletas: ["Bicicleta aro 29 Caloi com 21 marchas", "Revisada, quadro 17. Vai com capacete e cadeado."],
    camping: ["Barraca para 4 pessoas com colchonete", "Não entra água. Vai com lona, estacas e bolsa. Devolver seca."],
    aquaticos: ["Prancha de stand up paddle com remo", "Vai com colete e cordinha. Aguenta até 100 kg."],
    fitness: ["Esteira elétrica dobrável", "110 V, vai até 14 km/h. Aguenta até 110 kg. Levo e instalo."],
  },
  musica: {
    cordas: ["Violão elétrico Takamine com capa", "Cordas novas, afinador embutido. Vai com cabo e capa."],
    teclas: ["Teclado Yamaha 61 teclas com suporte", "Vai com fonte, pedal e suporte. Bom para aula e apresentação."],
    percussao: ["Bateria completa com pratos", "Bumbo, caixa, três tons e pratos. Vai com banco. Ajudo a montar."],
    sopro: ["Saxofone alto com estojo", "Revisado. Vai com correia e estojo. A palheta é por conta de quem aluga."],
  },
  moda: {
    vestidos: ["Vestido longo azul-marinho, tamanho 42", "Usado duas vezes. Pode provar antes. A lavagem está incluída."],
    ternos: ["Terno preto slim, tamanho 48", "Paletó, calça e gravata. Pode provar antes. A lavagem está incluída."],
    fantasias: ["Fantasia de Homem-Aranha, 6 a 8 anos", "Macacão e máscara. Vai lavada. Devolver em até 3 dias."],
    malas: ["Mala grande de rodinhas, 23 kg", "Rígida, com senha e quatro rodas. Limpa e sem quebrados."],
  },
  bebes: {
    carrinhos: ["Carrinho de bebê com bebê conforto", "Lavado, com freio e capa de chuva. Serve até 15 kg."],
    bercos: ["Berço desmontável com colchão", "Vai limpo, com colchão e mosquiteiro. Monta em cinco minutos."],
    "brinquedos-infantis": ["Piscina de bolinhas com 500 bolinhas", "Higienizada. Para crianças de 1 a 5 anos. Mede 1,5 m."],
  },
  saude: {
    "cadeiras-rodas": ["Cadeira de rodas dobrável até 100 kg", "Pneus e freios revisados. Higienizada. Cabe no porta-malas."],
    camas: ["Cama hospitalar com colchão", "Três posições, com grades e rodas. Entrego e monto."],
    muletas: ["Par de muletas com altura regulável", "Alumínio, borrachas novas. Para quem mede de 1,50 a 1,90 m."],
    respiratorios: ["Concentrador de oxigênio 5 L", "110 V, com filtros novos. Só com receita médica. Mostro como usar."],
  },
  outros: { diversos: ["Máquina de costura Singer", "Diga o que é, para que serve, o estado e o que vai junto."] },
};

export const EXAMPLE_KEYS = Object.entries(EXAMPLES).flatMap(([c, subs]) => Object.keys(subs).map(s => `${c}/${s}`));
export function listingExample(category: string, subcategory?: string) {
  const subs = EXAMPLES[categoryById(category)?.id ?? "outros"]!;
  const [title, description] = subs[subcategory ?? ""] ?? Object.values(subs)[0]!;
  return { title: `Ex.: ${title}`, description: `Ex.: ${description}` };
}
