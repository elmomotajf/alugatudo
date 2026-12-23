export type AttrDef = {
  key: string;
  label: string;
  /** `multi`: vários valores ao mesmo tempo (opcionais do carro, itens do imóvel). */
  type: "select" | "multi" | "number" | "text";
  options?: string[];
  unit?: string;
  required?: boolean;
};
/** `fees`: aceita condomínio e IPTU além do aluguel. */
export type Subcategory = { id: string; name: string; attrs?: AttrDef[]; fees?: boolean };
export type Category = { id: string; name: string; subs: Subcategory[] };

const select = (key: string, label: string, options: string[], required = false): AttrDef =>
  ({ key, label, type: "select", options, required });
const multi = (key: string, label: string, options: string[]): AttrDef => ({ key, label, type: "multi", options });
const number = (key: string, label: string, unit?: string): AttrDef => ({ key, label, type: "number", unit });
const text = (key: string, label: string, required = false): AttrDef => ({ key, label, type: "text", required });

const cambio = select("cambio", "Câmbio", ["Manual", "Automático", "Semiautomático", "Automatizado"]);
const combustivel = select("combustivel", "Combustível", ["Flex", "Gasolina", "Etanol", "Diesel", "Híbrido", "Elétrico"]);
const operador = select("operador", "Operador", ["Com operador", "Sem operador", "Opcional"]);
const voltagem = select("voltagem", "Voltagem", ["110 V", "220 V", "Bivolt", "Trifásico", "Bateria"]);
const condicao = select("condicao", "Condição", ["Novo", "Usado, excelente", "Usado, bom", "Com marcas de uso"]);
const cor = select("cor", "Cor", ["Amarelo", "Azul", "Branco", "Cinza", "Laranja", "Madeira", "Prata", "Preto", "Verde", "Vermelho", "Outra"]);
const limiteKm = select("limite-km", "Quilometragem", ["Livre", "Com limite"]);
const marcaCarro = select("marca", "Marca", ["Audi", "BMW", "BYD", "Caoa Chery", "Chevrolet", "Citroën", "Fiat", "Ford", "GWM", "Honda", "Hyundai",
  "Jeep", "Kia", "Land Rover", "Mercedes-Benz", "Mitsubishi", "Nissan", "Peugeot", "RAM", "Renault", "Toyota", "Volkswagen", "Volvo", "Outra"], true);
const marcaMoto = select("marca", "Marca", ["BMW", "Dafra", "Ducati", "Harley-Davidson", "Honda", "Kawasaki", "Royal Enfield", "Shineray", "Suzuki", "Triumph", "Yamaha", "Outra"], true);
const soModelo = text("modelo", "Modelo", true);
const marca = text("marca", "Marca");
const modelo = text("modelo", "Marca e modelo", true);
const ano = number("ano", "Ano");
const tamanho = select("tamanho", "Tamanho", ["PP", "P", "M", "G", "GG", "Plus size", "Infantil"]);
const quartos = select("quartos", "Quartos", ["1", "2", "3", "4", "5 ou mais"]);
const banheiros = select("banheiros", "Banheiros", ["1", "2", "3", "4", "5 ou mais"]);
const garagem = select("garagem", "Vagas na garagem", ["Nenhuma", "1", "2", "3", "4", "5 ou mais"]);
const area = number("area", "Área", "m²");
const pessoas = number("pessoas", "Capacidade", "pessoas");

const material = select("material", "Material", ["Madeira", "MDF ou MDP", "Metal", "Plástico", "Tecido", "Vidro", "Outro"]);

export const CATEGORIES: Category[] = [
  { id: "veiculos", name: "Carros e veículos", subs: [
    { id: "carros", name: "Carros", attrs: [marcaCarro, soModelo, ano, cambio, combustivel, limiteKm,
      select("carroceria", "Carroceria", ["Buggy", "Conversível", "Coupé", "Hatch", "Perua", "Picape", "Sedã", "SUV", "Van"]),
      number("lugares", "Lugares"), select("portas", "Portas", ["2", "3", "4"]), select("direcao", "Direção", ["Hidráulica", "Elétrica", "Eletro-hidráulica", "Mecânica"]), cor,
      multi("opcionais", "Opcionais", ["Airbag", "Alarme", "Ar-condicionado", "Bancos de couro", "Blindado", "Bluetooth", "Câmera de ré", "Conexão USB", "GPS",
        "Piloto automático", "Rodas de liga leve", "Sensor de ré", "Som", "Teto solar", "Tração 4x4", "Trava elétrica", "Vidro elétrico"])] },
    { id: "motos", name: "Motos", attrs: [marcaMoto, soModelo, ano, limiteKm, number("cilindrada", "Cilindrada", "cc")] },
    { id: "utilitarios", name: "Caminhões e utilitários", attrs: [modelo, ano, number("carga", "Carga útil", "kg"),
      select("motorista", "Motorista", ["Com motorista", "Sem motorista", "Opcional"])] },
    { id: "vans", name: "Vans e ônibus", attrs: [modelo, number("lugares", "Lugares"),
      select("motorista", "Motorista", ["Com motorista", "Sem motorista", "Opcional"])] },
    { id: "barcos", name: "Barcos e jet skis", attrs: [modelo, pessoas] },
    { id: "trailers", name: "Trailers, carretinhas e motorhomes", attrs: [modelo] },
  ] },
  { id: "maquinas", name: "Máquinas pesadas", subs: [
    { id: "terraplanagem", name: "Escavadeiras e terraplanagem", attrs: [modelo, ano, operador] },
    { id: "elevacao", name: "Empilhadeiras e plataformas", attrs: [modelo, operador, number("altura", "Altura máxima", "m"), number("carga", "Carga máxima", "kg")] },
    { id: "agricolas", name: "Tratores e agrícolas", attrs: [modelo, ano, operador] },
    { id: "geradores", name: "Geradores e compressores", attrs: [marca, number("potencia", "Potência", "kVA"), voltagem] },
  ] },
  { id: "ferramentas", name: "Ferramentas e obra", subs: [
    { id: "eletricas", name: "Ferramentas elétricas", attrs: [
      select("tipo", "Tipo", ["Furadeiras e parafusadeiras", "Marteletes e rompedores", "Esmerilhadeiras", "Lixadeiras", "Serras", "Soldas", "Outras"]), marca, voltagem, condicao] },
    { id: "andaimes", name: "Andaimes, escadas e escoras", attrs: [number("altura", "Altura", "m")] },
    { id: "betoneiras", name: "Betoneiras e concretagem", attrs: [marca, number("volume", "Volume", "L"), voltagem, condicao] },
    { id: "jardinagem", name: "Jardinagem", attrs: [
      select("tipo", "Tipo", ["Cortadores de grama", "Roçadeiras", "Motosserras", "Podadores", "Sopradores", "Outros"]), marca, voltagem, condicao] },
    { id: "limpeza", name: "Limpeza e lavadoras", attrs: [marca, voltagem, condicao] },
  ] },
  { id: "festas", name: "Festas e eventos", subs: [
    { id: "mesas-cadeiras", name: "Mesas e cadeiras", attrs: [
      select("material", "Material", ["Plástico", "Madeira", "Ferro", "Alumínio", "Acrílico", "Outro"]) ] },
    { id: "tendas", name: "Tendas e palcos", attrs: [area] },
    { id: "brinquedos", name: "Brinquedos e infláveis", attrs: [number("idade", "Idade mínima", "anos"), voltagem] },
    { id: "som-luz", name: "Som e iluminação", attrs: [marca, voltagem] },
    { id: "decoracao", name: "Decoração e utensílios" },
  ] },
  { id: "eletronicos", name: "Eletrônicos e câmeras", subs: [
    { id: "celulares", name: "Celulares", attrs: [
      select("marca", "Marca", ["Apple", "Asus", "Huawei", "Infinix", "Lenovo", "Motorola", "Samsung", "Sony", "Xiaomi", "Outra"], true), soModelo, condicao,
      select("memoria", "Memória interna", ["32 GB", "64 GB", "128 GB", "256 GB", "512 GB", "1 TB"]),
      select("cor", "Cor", ["Amarelo", "Azul", "Branco", "Bronze", "Cinza", "Dourado", "Laranja", "Prata", "Preto", "Rosa", "Roxo", "Verde", "Vermelho", "Outra"]),
      select("bateria", "Saúde da bateria", ["95% a 100%", "80% a 94%", "60% a 79%", "Abaixo de 60%"])] },
    { id: "cameras", name: "Câmeras e lentes", attrs: [modelo, condicao] },
    { id: "drones", name: "Drones", attrs: [modelo, condicao] },
    { id: "projetores", name: "Projetores, telas e TVs", attrs: [modelo, voltagem, condicao] },
    { id: "computadores", name: "Computadores e notebooks", attrs: [modelo, condicao] },
    { id: "videogames", name: "Videogames", attrs: [modelo, condicao] },
  ] },
  { id: "moveis", name: "Móveis e eletrodomésticos", subs: [
    { id: "moveis-casa", name: "Móveis para casa", attrs: [
      select("tipo", "Tipo", ["Armários e guarda-roupas", "Camas e colchões", "Cômodas", "Mesas e cadeiras", "Poltronas", "Racks e estantes", "Sofás", "Outros"]), material, cor, condicao] },
    { id: "escritorio", name: "Móveis para escritório", attrs: [
      select("tipo", "Tipo", ["Armários e arquivos", "Cadeiras", "Mesas", "Mesas de reunião", "Outros"]), material, cor, condicao] },
    { id: "eletrodomesticos", name: "Eletrodomésticos", attrs: [marca, voltagem, condicao] },
    { id: "climatizacao", name: "Climatização", attrs: [marca, voltagem, condicao] },
  ] },
  { id: "imoveis", name: "Imóveis e espaços", subs: [
    { id: "casas", name: "Casas e apartamentos", fees: true, attrs: [
      select("tipo", "Tipo do imóvel", ["Apartamento", "Casa", "Casa de condomínio", "Casa de vila", "Cobertura", "Duplex ou triplex", "Kitnet", "Loft", "Quarto"]),
      quartos, banheiros, garagem, area, select("mobiliado", "Mobília", ["Mobiliado", "Semimobiliado", "Sem mobília"]),
      multi("detalhes", "Detalhes do imóvel", ["Aquecimento", "Ar-condicionado", "Área de serviço", "Armários na cozinha", "Armários no quarto", "Churrasqueira",
        "Internet", "Piscina", "Quarto de serviço", "Suíte", "Varanda"]),
      multi("condominio", "Detalhes do condomínio", ["Academia", "Aceita animais", "Condomínio fechado", "Elevador", "Piscina", "Portão eletrônico", "Portaria 24h", "Salão de festas"])] },
    { id: "temporada", name: "Temporada e chácaras", attrs: [quartos, banheiros, pessoas,
      multi("detalhes", "Detalhes do imóvel", ["Aceita animais", "Ar-condicionado", "Churrasqueira", "Estacionamento", "Internet", "Piscina", "Varanda"])] },
    { id: "comercial", name: "Salas, lojas e galpões", fees: true, attrs: [area] },
    { id: "saloes", name: "Salões de festa e estúdios", attrs: [pessoas, area] },
    { id: "vagas", name: "Vagas de garagem e depósitos", fees: true, attrs: [area] },
  ] },
  { id: "esportes", name: "Esporte e lazer", subs: [
    { id: "bicicletas", name: "Bicicletas e patinetes", attrs: [marca, select("aro", "Aro", ["12 a 16", "20", "24", "26", "27,5", "29", "700"])] },
    { id: "camping", name: "Camping e trilha", attrs: [marca] },
    { id: "aquaticos", name: "Pranchas e caiaques", attrs: [marca] },
    { id: "fitness", name: "Equipamentos de ginástica", attrs: [marca] },
  ] },
  { id: "musica", name: "Instrumentos musicais", subs: [
    { id: "cordas", name: "Cordas", attrs: [modelo] },
    { id: "teclas", name: "Teclas", attrs: [modelo] },
    { id: "percussao", name: "Bateria e percussão", attrs: [marca] },
    { id: "sopro", name: "Sopro", attrs: [marca] },
  ] },
  { id: "moda", name: "Roupas e malas", subs: [
    { id: "vestidos", name: "Vestidos de festa e noiva", attrs: [tamanho] },
    { id: "ternos", name: "Ternos e trajes", attrs: [tamanho] },
    { id: "fantasias", name: "Fantasias", attrs: [tamanho] },
    { id: "malas", name: "Malas e bolsas" },
  ] },
  { id: "bebes", name: "Bebês e crianças", subs: [
    { id: "carrinhos", name: "Carrinhos e cadeirinhas", attrs: [marca] },
    { id: "bercos", name: "Berços e móveis", attrs: [marca] },
    { id: "brinquedos-infantis", name: "Brinquedos" },
  ] },
  { id: "saude", name: "Saúde e mobilidade", subs: [
    { id: "cadeiras-rodas", name: "Cadeiras de rodas", attrs: [select("tipo", "Tipo", ["Manual", "Motorizada", "Banho"]), number("carga", "Peso suportado", "kg")] },
    { id: "camas", name: "Camas hospitalares", attrs: [select("tipo", "Tipo", ["Manual", "Motorizada"])] },
    { id: "muletas", name: "Muletas e andadores" },
    { id: "respiratorios", name: "Equipamentos respiratórios", attrs: [marca] },
  ] },
  { id: "outros", name: "Outros", subs: [{ id: "diversos", name: "Diversos" }] },
];

export const categoryById = (id?: string | null) => CATEGORIES.find(c => c.id === id);
export const subcategoryById = (cat?: string | null, sub?: string | null) =>
  categoryById(cat)?.subs.find(s => s.id === sub);
