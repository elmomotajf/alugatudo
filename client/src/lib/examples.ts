export interface Example {
  category: string; title: string; description: string; price: number; period: string; place: string; delivery: boolean;
  photo: string; alt: string; author: string; license: string; licenseUrl?: string; source: string;
}

/** Anúncios inventados para a página "Ver como o app funciona". Fotos do Wikimedia Commons, com licença livre e crédito na página. */
export const EXAMPLES: Example[] = [
  { category: "veiculos", title: "Fiat Argo 1.3 2023, ar e direção", description: "Branco, cabe cinco pessoas. Entrego com o tanque cheio e peço de volta do mesmo jeito.", price: 14000, period: "dia", place: "Centro, Juiz de Fora - MG", delivery: false, photo: "/exemplos/carro.webp", alt: "Fiat Argo branco visto de frente, estacionado", author: "Maxi-Napo-99", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0", source: "https://commons.wikimedia.org/wiki/File:2023_Fiat_Argo_1.3_Drive_(facelift,_Brazil).jpg" },
  { category: "maquinas", title: "Miniescavadeira de esteira", description: "Boa para vala, piscina e terreno apertado. O operador é combinado à parte.", price: 85000, period: "dia", place: "Taquaral, Campinas - SP", delivery: true, photo: "/exemplos/miniescavadeira.webp", alt: "Miniescavadeira amarela parada em um terreno de obra", author: "Daderot", license: "CC0", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:Unknown_mini_excavator_-_Arlington,_MA.jpg" },
  { category: "ferramentas", title: "Betoneira elétrica com rodas", description: "Faz a massa da obra pequena. Vai limpa e precisa voltar limpa.", price: 6000, period: "dia", place: "Boa Viagem, Recife - PE", delivery: true, photo: "/exemplos/betoneira.webp", alt: "Betoneira vermelha com rodas na frente de uma garagem", author: "Jacks Rache", license: "domínio público", source: "https://commons.wikimedia.org/wiki/File:Cement_mixer2.jpg" },
  { category: "ferramentas", title: "Martelete Bosch com jogo de brocas", description: "Fura concreto sem esforço. As brocas e as talhadeiras vão na maleta.", price: 4500, period: "dia", place: "Batel, Curitiba - PR", delivery: false, photo: "/exemplos/martelete.webp", alt: "Martelete Bosch e maleta aberta com brocas", author: "CBX", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/", source: "https://commons.wikimedia.org/wiki/File:Bosch_GBH2-26_professional_Rotary_Hammer_Drill_PICT4578.jpg" },
  { category: "festas", title: "50 banquinhos de plástico para festa", description: "Azuis e vermelhos, empilháveis. O preço é pelo conjunto.", price: 10000, period: "dia", place: "Pituba, Salvador - BA", delivery: true, photo: "/exemplos/banquinhos.webp", alt: "Pilhas de banquinhos de plástico azuis e vermelhos", author: "CEphoto, Uwe Aranas", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0", source: "https://commons.wikimedia.org/wiki/File:Hanoi_Vietnam_The-omnipresent-plastic-chairs-01.jpg" },
  { category: "eletronicos", title: "Câmera Sony Alpha 7 com lente", description: "Para casamento, ensaio ou viagem. Vai com alça, bateria e carregador.", price: 18000, period: "dia", place: "Savassi, Belo Horizonte - MG", delivery: false, photo: "/exemplos/camera.webp", alt: "Câmera Sony Alpha 7 preta com lente e alça", author: "Hans Braxmeier", license: "CC0", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.en", source: "https://commons.wikimedia.org/wiki/File:Sony_Alpha_7.jpg" },
];

const BY_SA = "https://creativecommons.org/licenses/by-sa/";
/** Fotos da imagem que aparece quando alguém compartilha o site (client/public/compartilhar.jpg). Trocou a imagem, suba o ?v= em index.html e server/seo.ts. */
export const SHARE_CREDITS = [
  { title: "Mercedes-Benz CLE", author: "Alexander-93", license: "CC BY-SA 4.0", licenseUrl: `${BY_SA}4.0`, source: "https://commons.wikimedia.org/wiki/File:Mercedes-Benz_A236_IMG_0480.jpg" },
  { title: "iPhone 18 Pro Max", author: "茅野ふたば", license: "CC BY-SA 4.0", licenseUrl: `${BY_SA}4.0`, source: "https://commons.wikimedia.org/wiki/File:IPhone_18_Pro_Max_rear.jpg" },
  { title: "Furadeira de impacto DeWalt", author: "Puddin Tain", license: "CC BY-SA 2.0", licenseUrl: `${BY_SA}2.0`, source: "https://commons.wikimedia.org/wiki/File:DeWalt_DCD797_impact_drill_(51634743390).jpg" },
  { title: "Câmera Sony Alpha 7", author: "Hans Braxmeier", license: "CC0", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/", source: "https://commons.wikimedia.org/wiki/File:Sony_Alpha_7.jpg" },
];
