import { company, missingCompanyData, POLICIES_DATE } from "@shared/company";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTitle } from "@/lib/session";

/* Estes textos descrevem o que o sistema faz hoje. Mudou a coleta, o armazenamento ou um fornecedor? Mude aqui também. */

function Page({ title, intro, dated = true, children }: { title: string; intro?: string; dated?: boolean; children: ReactNode }) {
  useTitle(title);
  const missing = missingCompanyData();
  return (
    <article className="mx-auto max-w-3xl px-4 pt-10">
      <h1 className="display text-4xl sm:text-5xl">{title}</h1>
      {dated && <p className="mt-2 text-muted">Última atualização: {POLICIES_DATE}</p>}
      {intro && <p className="mt-4 text-lg text-muted">{intro}</p>}
      {missing.length > 0 && <p role="note" className="panel mt-6 px-4 py-3">Texto em preparação. Falta informar: {missing.join(", ")}.</p>}
      <div className="leading-relaxed">{children}</div>
      <nav aria-label="Outras páginas" className="mt-10 flex flex-wrap gap-x-6 gap-y-2 border-t border-line pt-6">
        <Link className="link" to="/termos">Termos de Uso</Link><Link className="link" to="/privacidade">Privacidade</Link><Link className="link" to="/cookies">Cookies</Link><Link className="link" to="/seguranca">Segurança</Link>
      </nav>
    </article>
  );
}
const S = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-9"><h2 className="text-xl font-semibold">{title}</h2><div className="mt-3 space-y-3">{children}</div></section>
);
const List = ({ items, ordered }: { items: ReactNode[]; ordered?: boolean }) => {
  const Tag = ordered ? "ol" : "ul";
  return <Tag className={`space-y-2 pl-5 ${ordered ? "list-decimal" : "list-disc"} marker:text-sky`}>{items.map((x, i) => <li key={i}>{x}</li>)}</Tag>;
};
/** Tabela que vira cartões no celular. */
const Table = ({ head, rows }: { head: string[]; rows: string[][] }) => (
  <table className="w-full border-collapse text-left max-sm:block">
    <thead className="max-sm:sr-only"><tr>{head.map(h => <th key={h} scope="col" className="border-b border-field py-2 pr-4 font-semibold">{h}</th>)}</tr></thead>
    <tbody className="max-sm:block">{rows.map(r => (
      <tr key={r[0]} className="align-top max-sm:block max-sm:border-b max-sm:border-line max-sm:py-3">
        {r.map((c, i) => i === 0
          ? <th key={i} scope="row" className="py-3 pr-4 font-medium max-sm:block max-sm:p-0 sm:border-b sm:border-line">{c}</th>
          : <td key={i} className="py-3 pr-4 text-muted max-sm:block max-sm:p-0 max-sm:pt-1 sm:border-b sm:border-line"><span className="text-ink sm:hidden">{head[i]}: </span>{c}</td>)}
      </tr>
    ))}</tbody>
  </table>
);

export const Terms = () => (
  <Page title="Termos de Uso">
    <S title="1. O que é o AlugaTudo">
      <p>O AlugaTudo é um site de classificados de aluguel, operado por {company("legalName")}, {company("taxId")}, com endereço em {company("address")}. Aqui, quem tem algo para alugar (anunciante) publica anúncios, e quem quer alugar (interessado) busca e entra em contato.</p>
      {company("taxId").includes("*") && <p>O documento aparece parcialmente oculto para reduzir o risco de fraude. Informamos o número completo a quem pedir pelo e-mail {company("privacyEmail")}.</p>}
      <p>Ao criar uma conta, você concorda com estes termos e declara ter lido a <Link className="link" to="/privacidade">Política de Privacidade</Link>. Se não concordar, não crie a conta.</p>
    </S>
    <S title="2. O que o AlugaTudo não faz">
      <p>O aluguel é um contrato entre o anunciante e o interessado. O AlugaTudo não é dono dos itens, não é parte nesse contrato e não atua como corretor, seguradora ou transportadora. Também:</p>
      <List items={["não recebe, guarda nem repassa pagamentos ou cauções;", "não vistoria os itens nem confirma que o anúncio é verdadeiro;", "não consulta a Receita Federal: conferimos só os dígitos do CPF e do CNPJ;", "não participa da entrega nem da devolução."]} />
      <p>A estimativa de valor mostrada no anúncio é um cálculo sobre os preços informados pelo anunciante. O valor final é o que as partes combinarem.</p>
    </S>
    <S title="3. Sua conta">
      <List items={["É preciso ter 18 anos ou mais. Quem cadastra uma empresa declara ter poderes para representá-la.", "Ao se cadastrar, você declara que os dados são verdadeiros e seus, e que não usa conta, CPF, CNPJ, e-mail nem documento de terceiros.", "Cada CPF ou CNPJ abre uma única conta.", "A conta é pessoal: não empreste, venda nem alugue, e não use a de outra pessoa. Podemos suspender a conta em nome de terceiros.", "Guarde sua senha em segredo e nos avise se suspeitar de uso indevido.", <>Você pode pedir o encerramento da conta quando quiser, pelo e-mail {company("privacyEmail")}.</>]} />
    </S>
    <S title="4. Regras para anunciar">
      <p>Publicar é grátis. O anunciante garante que:</p>
      <List items={["é dono do item ou tem autorização para alugá-lo;", "a descrição, as fotos e os preços são verdadeiros e estão atualizados;", "informa defeitos, restrições de uso, caução e outras cobranças;", "o item está em condições seguras e com documentos, licenças e seguros que a lei exigir;", "cumpre as obrigações fiscais e, quando for empresa ou fornecedor habitual, o Código de Defesa do Consumidor."]} />
      <p>Você pode editar o anúncio quando quiser, mas toda alteração fica registrada, com data e o que havia antes, e quem vê o anúncio pode consultar. É proibido usar a edição para enganar quem já se interessou. Depois que as duas partes confirmam o negócio na conversa, o anúncio pode ser pausado, mas só pode ser excluído depois da data de devolução combinada.</p>
      <p>Aluguel de imóvel segue também a Lei do Inquilinato (Lei nº 8.245/1991), quando ela se aplicar.</p>
    </S>
    <S title="5. O que é proibido">
      <List items={["Armas, munições, explosivos, drogas, medicamentos e qualquer item ou serviço ilegal.", "Itens roubados, falsificados ou que você não pode ceder a outra pessoa.", "Contas bancárias, documentos, perfis e cadastros de qualquer tipo.", "Animais, órgãos e serviços sexuais.", "Anúncio falso, enganoso, repetido ou de venda disfarçada de aluguel.", "Conteúdo discriminatório, ofensivo ou que viole direitos de outras pessoas.", "Pedir senhas ou códigos, enviar links maliciosos, assediar ou mandar mensagens em massa.", "Copiar dados do site por robôs ou tentar burlar os limites e a segurança do sistema."]} />
    </S>
    <S title="6. Entre anunciante e interessado">
      <p>Combinem por escrito o período, o valor, a caução, a entrega, o uso permitido e o que acontece em caso de atraso, dano, perda ou desistência. Recomendamos um contrato e fotos do item na saída e na volta. Veja as dicas de <Link className="link" to="/seguranca">Segurança</Link>.</p>
      <p>Quem aluga deve usar o item como combinado e devolvê-lo no prazo e no estado em que recebeu, salvo o desgaste normal.</p>
    </S>
    <S title="7. Perfil, identidade e avaliações">
      <p>Use no perfil uma foto que você pode usar e dados verdadeiros. O selo de identidade é opcional: indica que comparamos as fotos enviadas com o cadastro, e não garante a conduta da pessoa nem o negócio.</p>
      <p>Só quem confirmou o negócio na conversa pode avaliar, uma vez por negócio, a partir do dia seguinte à devolução e por até 14 dias. Nesse período, o anúncio só pode ser excluído depois que o cliente avaliar. A avaliação é pública e deve contar o que aconteceu de verdade. É proibido combinar, comprar ou trocar avaliações, ofender ou divulgar dados pessoais. Podemos remover o que descumprir estas regras, e não removemos uma nota só por ser baixa.</p>
    </S>
    <S title="8. Seu conteúdo">
      <p>Os textos e as fotos continuam sendo seus. Você nos autoriza, sem custo, a guardar, adaptar o tamanho e exibir esse conteúdo para fazer o site funcionar e divulgar o próprio anúncio, enquanto ele estiver publicado. Envie só fotos que você tem direito de usar.</p>
      <p>A marca, o visual e o código do AlugaTudo não podem ser usados sem autorização.</p>
    </S>
    <S title="9. Remoção de anúncios e contas">
      <p>Podemos retirar anúncios e suspender ou encerrar contas que descumpram estes termos ou a lei, ou que ofereçam risco a outras pessoas. Sempre que possível, diremos o motivo. Para contestar, escreva para {company("securityEmail")}.</p>
      <p>Para denunciar, use o botão Denunciar no anúncio, na conversa, no perfil ou na avaliação. Quem não tem conta pode escrever para o mesmo e-mail com o link e o que está errado. Quem foi denunciado não fica sabendo quem denunciou.</p>
    </S>
    <S title="10. Responsabilidades">
      <p>Cada parte responde pelo que anuncia, combina e faz. Respondemos pelo funcionamento do site e pelas obrigações que a lei nos atribui. Nada nestes termos afasta direitos garantidos pelo Código de Defesa do Consumidor, pelo Marco Civil da Internet ou por outra lei.</p>
      <p>Trabalhamos para manter o site no ar, mas pode haver interrupções por manutenção, falhas ou serviços de terceiros.</p>
    </S>
    <S title="11. Mudanças">
      <p>Podemos mudar o site e estes termos. Mudanças relevantes serão avisadas no site antes de valer e não atingem aluguéis já combinados. Se o AlugaTudo passar a cobrar por algum serviço, o preço será mostrado antes, e nada será cobrado sem a sua concordância.</p>
    </S>
    <S title="12. Lei e foro">
      <p>Valem as leis do Brasil. O consumidor pode entrar com ação no foro do seu domicílio.</p>
    </S>
    <S title="13. Contato"><p>Fale com a gente: {company("securityEmail")}. Assuntos de dados pessoais: {company("privacyEmail")}.</p></S>
  </Page>
);

export const Privacy = () => (
  <Page title="Política de Privacidade">
    <S title="1. Quem somos">
      <p>O AlugaTudo é um site de classificados que aproxima quem tem algo para alugar de quem quer alugar. É operado por {company("legalName")}, {company("taxId")}, com endereço em {company("address")}, responsável (controlador) pelos dados pessoais tratados aqui, nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018, a LGPD).</p>
      <p>O contrato, o pagamento, a entrega e a devolução são combinados direto entre as partes, fora do AlugaTudo. Não recebemos nem guardamos dados de cartão ou de conta bancária.</p>
    </S>
    <S title="2. A quem se aplica">
      <p>Esta política acompanha os <Link className="link" to="/termos">Termos de Uso</Link>. Ela se aplica a quem visita o site, a quem tem conta e a quem fala com o nosso atendimento. Não se aplica a sites de terceiros abertos por links, como o WhatsApp, nem ao uso que outra pessoa faça do que você contou a ela.</p>
    </S>
    <S title="3. Quais dados tratamos e para quê">
      <Table head={["Situação", "Dados", "Para quê", "Base legal (LGPD)"]} rows={[
        ["Cadastro e acesso", "Nome, e-mail, telefone (opcional), senha, guardada só como código irreversível, e a data e a versão dos termos que você aceitou", "Criar sua conta, confirmar que o e-mail é seu e controlar o acesso", "Execução de contrato (art. 7º, V)"],
        ["CPF ou CNPJ", "CPF da pessoa física; CNPJ, razão social e nome fantasia da empresa", "Limitar a uma conta por documento e desestimular fraudes. Conferimos os dígitos, mas não consultamos a Receita Federal", "Execução de contrato (art. 7º, V) e legítimo interesse (art. 7º, IX)"],
        ["Anúncios", "Título, descrição, fotos, preços, características, cidade, bairro, CEP e telefone de contato", "Publicar o anúncio e mostrá-lo nas buscas. Removemos das fotos os dados ocultos, como a localização do GPS", "Execução de contrato (art. 7º, V)"],
        ["Alterações nos anúncios", "O que mudou, como era antes e quando: textos, preços, lugar e a quantidade de fotos, além de pausas e da exclusão", "Impedir que alguém publique uma coisa e troque por outra para enganar", "Legítimo interesse (art. 7º, IX) e exercício regular de direitos (art. 7º, VI)"],
        ["Perfil", "Foto e texto sobre você, se quiser colocar", "Mostrar quem você é às outras pessoas", "Execução de contrato (art. 7º, V)"],
        ["Confirmação de identidade (opcional)", "Foto do documento, foto sua com ele, a data da autorização e o resultado", "Conferir que a conta é sua e mostrar o selo no perfil. A conferência é feita por uma pessoa, sem reconhecimento facial", "Consentimento (art. 7º, I)"],
        ["Negócios e avaliações", "A confirmação do negócio pelos dois lados, o período do aluguel, a nota, o comentário, o título do anúncio e a data", "Ajudar outras pessoas a escolher com quem negociar", "Legítimo interesse (art. 7º, IX)"],
        ["Conversas e favoritos", "Mensagens, data, hora, leitura e anúncios que você salvou", "Permitir a conversa entre as partes e guardar sua lista", "Execução de contrato (art. 7º, V)"],
        ["Navegação", "Endereço IP e, com sua conta aberta, o identificador da sessão", "Manter você conectado e limitar tentativas repetidas e robôs", "Legítimo interesse (art. 7º, IX)"],
        ["Registros de acesso", "Endereço IP, porta de origem, data, hora, conta e ação feita (por exemplo, entrar ou publicar), sem o conteúdo", "Segurança, apuração de abusos e resposta a ordens judiciais, no prazo de 6 meses do Marco Civil da Internet (Lei nº 12.965/2014, art. 15)", "Legítimo interesse (art. 7º, IX) e exercício regular de direitos (art. 7º, VI)"],
        ["Denúncias", "Quem denunciou, quem foi denunciado, o motivo e uma cópia do que foi denunciado: anúncio, perfil, avaliação ou as últimas 30 mensagens da conversa", "Analisar golpes e abusos e guardar prova da decisão", "Legítimo interesse (art. 7º, IX) e exercício regular de direitos (art. 7º, VI)"],
        ["Atendimento", "O que você nos enviar por e-mail", "Responder ao seu pedido", "Execução de contrato (art. 7º, V)"],
      ]} />
      <p>Não usamos ferramentas de análise de comportamento, publicidade de terceiros nem biometria.</p>
      <p><strong>Localização do aparelho:</strong> na primeira visita, o navegador pergunta se você quer informar onde está. Se permitir, o próprio aparelho descobre o seu estado para mostrar anúncios de perto. A posição não é enviada para nós nem guardada: fica salvo só o estado, no seu navegador. Se recusar, tudo funciona igual e você escolhe o lugar na lista.</p>
    </S>
    <S title="4. Quem vê os seus dados">
      <List items={[
        <><strong>Qualquer visitante</strong> vê o anúncio, a cidade e o bairro, o nome exibido, se você é particular ou empresa e desde quando tem conta. No seu perfil, vê também a foto, o texto sobre você, os anúncios ativos, os selos e as avaliações, com o nome de quem avaliou.</>,
        <><strong>Quem confirmou o aluguel com você</strong>, na conversa sobre o anúncio, pode ver o telefone informado nele. Antes de os dois confirmarem, ninguém vê. Se preferir, deixe em branco e atenda só pelo chat.</>,
        <><strong>As alterações do anúncio</strong> ficam visíveis nele, com data e valor anterior. O texto anterior da descrição aparece só para quem já mandou mensagem. Mudanças de telefone e CEP só a moderação vê.</>,
        <><strong>Ninguém além de você</strong> vê, pelo site, seu e-mail, CPF ou CNPJ e o CEP do anúncio, salvo a moderação no caso abaixo. O CPF aparece mascarado até para você.</>,
        <><strong>Nossa equipe de moderação</strong> lê o conteúdo denunciado e, se você pedir o selo de identidade, vê as fotos enviadas e o número do seu CPF ou CNPJ. Conversas não são lidas pelo painel sem que uma das partes denuncie.</>,
        <><strong>Prestadores de serviço</strong> guardam os dados por nós: hospedagem e banco de dados ({company("hosting")}), Cloudflare R2, onde ficam as fotos dos anúncios, e Resend, que entrega os e-mails de confirmação e de recuperação de senha.</>,
        <><strong>Consulta de CEP:</strong> o CEP digitado é enviado à BrasilAPI e, se preciso, ao ViaCEP, sem nada que identifique você.</>,
        <><strong>Autoridades</strong>, quando a lei ou uma ordem judicial exigir. Os registros de acesso ficam sob sigilo e só são entregues por ordem judicial.</>,
      ]} />
      <p>Não vendemos dados pessoais.</p>
    </S>
    <S title="5. Transferência internacional"><p>O banco de dados e o servidor ficam nos Estados Unidos. A Cloudflare e a Resend também podem guardar dados fora do Brasil. Nesses casos, seguimos as regras da LGPD para transferência internacional (art. 33).</p></S>
    <S title="6. Por quanto tempo guardamos">
      <Table head={["Dados", "Prazo"]} rows={[
        ["Conta e documento", "Enquanto a conta existir"],
        ["Anúncio, fotos e conversas sobre ele", "Até você excluir o anúncio. A exclusão apaga também as conversas ligadas a ele. Durante um aluguel confirmado pelos dois, o anúncio não pode ser excluído, só pausado, para preservar as provas"],
        ["Histórico de alterações do anúncio", "Enquanto o anúncio existir e por mais 1 ano depois da exclusão, quando só a moderação vê"],
        ["Fotos enviadas e não publicadas", "Cerca de 1 dia"],
        ["Foto e texto do perfil", "Até você trocar ou remover. Uma cópia da foto pode ficar até 1 dia na memória dos navegadores"],
        ["Fotos do documento e do rosto", "Apagadas assim que a análise termina ou quando você desiste. Sem análise, somem em cerca de 30 dias"],
        ["Resultado da identidade", "Enquanto a conta existir, ou até você mudar o nome"],
        ["Avaliações", "Enquanto existir a conta de quem foi avaliado, mesmo que o anúncio seja excluído"],
        ["Sessão de acesso", "30 dias, ou até você sair da conta"],
        ["Link para trocar a senha", "1 hora, ou até ser usado"],
        ["Link para confirmar o e-mail", "Cerca de 1 dia"],
        ["Denúncias", "Até a análise e por mais 1 ano, mesmo que o anúncio ou a conversa sejam excluídos"],
        ["Registros de acesso", "6 meses, mesmo que a conta seja encerrada antes. Depois são apagados automaticamente"],
      ]} />
      <p>Podemos guardar por mais tempo o que a lei exigir ou o que for necessário para defesa em processo.</p>
    </S>
    <S title="7. Seus direitos">
      <p>Pela LGPD (art. 18), você pode pedir:</p>
      <List items={["confirmação de que tratamos seus dados e acesso a eles;", "correção do que estiver incompleto, errado ou desatualizado;", "anonimização, bloqueio ou eliminação do que for desnecessário ou irregular;", "portabilidade para outro fornecedor;",
        "informação sobre com quem compartilhamos;", "eliminação dos dados tratados com o seu consentimento, e a revogação dele, quando esse for o caso."]} />
      <p>Telefone, foto e texto do perfil você muda em <Link className="link" to="/conta">Conta</Link>, e exclui anúncios em <Link className="link" to="/meus-anuncios">Meus anúncios</Link>. Para corrigir o nome, excluir a conta ou fazer outro pedido, escreva para {company("privacyEmail")}. Podemos confirmar sua identidade antes de atender. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>
    </S>
    <S title="8. Cookies"><p>Usamos só o necessário para o site funcionar. Veja a <Link className="link" to="/cookies">Política de Cookies</Link>.</p></S>
    <S title="9. Menores de idade"><p>O AlugaTudo é para maiores de 18 anos. Se soubermos que uma conta é de menor, ela será encerrada e os dados excluídos, salvo o que a lei mandar guardar.</p></S>
    <S title="10. Segurança"><p>Protegemos senhas e sessões com códigos irreversíveis, limitamos tentativas de acesso e restringimos cada anúncio e conversa a quem participa. Nenhum sistema é imune a falhas: se houver um incidente com risco relevante, avisaremos os afetados e a ANPD. Veja também as dicas de <Link className="link" to="/seguranca">Segurança</Link>.</p></S>
    <S title="11. Encarregado"><p>Assuntos de privacidade: {company("privacyOfficer")}, {company("privacyEmail")}.</p></S>
    <S title="12. Mudanças"><p>Se esta política mudar de forma relevante, avisaremos no site antes de a mudança valer. A data no topo mostra a versão em vigor.</p></S>
  </Page>
);

export const Cookies = () => (
  <Page title="Política de Cookies">
    <S title="1. O que são"><p>Cookies são pequenos arquivos que o site grava no navegador para lembrar informações. O armazenamento local do navegador faz algo parecido, mas fica só no seu aparelho.</p></S>
    <S title="2. O que usamos">
      <Table head={["Nome", "Tipo", "Para quê", "Duração"]} rows={[
        ["__Host-sid", "Cookie próprio, necessário", "Manter você conectado. Só é criado quando você entra na conta", "30 dias, ou até sair"],
        ["lugar", "Armazenamento local", "Lembrar o estado, a região ou a cidade da sua busca", "Até você apagar os dados do site"],
        ["lugar-perguntado", "Armazenamento local", "Não pedir sua localização de novo a cada visita", "Até você apagar os dados do site"],
      ]} />
      <p>Não usamos cookies de estatística, de publicidade nem de terceiros. Por isso o site não mostra um aviso pedindo consentimento.</p>
    </S>
    <S title="3. Se isso mudar"><p>Antes de ligar qualquer cookie que não seja necessário, vamos pedir sua permissão, com a opção de recusar tão fácil quanto a de aceitar.</p></S>
    <S title="4. Como apagar"><p>Use as configurações do seu navegador. Sem o cookie de sessão, você navega e busca normalmente, mas não consegue entrar na conta.</p></S>
    <S title="5. Contato"><p>Dúvidas: {company("privacyEmail")}. Veja também a <Link className="link" to="/privacidade">Política de Privacidade</Link>.</p></S>
  </Page>
);

export const Safety = () => (
  <Page title="Segurança" dated={false} intro="O AlugaTudo aproxima as pessoas, mas não recebe pagamentos nem participa da entrega. Estes cuidados protegem os dois lados.">
    <S title="O AlugaTudo nunca pede">
      <List items={["Código recebido por SMS, e-mail ou WhatsApp.", "Sua senha, daqui ou de qualquer outro lugar.", "Número do cartão ou código de segurança.", "Pix, boleto ou pagamento por link para “liberar” um aluguel.", "Que você instale um aplicativo ou faça uma videochamada para confirmar dados."]} />
      <p>Também não confirmamos pagamentos. Mensagem dizendo que “o AlugaTudo já recebeu” é golpe.</p>
    </S>
    <S title="Para quem vai alugar">
      <List ordered items={["Veja o item pessoalmente e teste antes de pagar. Não mande sinal para reservar algo que você não viu.", "Combine pelo chat daqui: a conversa fica registrada.", "Desconfie de preço muito abaixo do normal e de pressa para fechar.", "Antes de pagar, confira se o nome de quem recebe é o de quem anuncia.",
        "Faça um contrato simples com período, valor, caução e estado do item.", "Na retirada, fotografe o item com a outra pessoa presente. Em imóveis, visite antes de pagar."]} />
    </S>
    <S title="Para quem anuncia">
      <List ordered items={["Só entregue depois de ver o dinheiro na sua conta. Comprovante em imagem pode ser falso.", "Peça um documento na entrega e anote os dados no contrato. Conferimos os dígitos do CPF e do CNPJ, mas não garantimos que são de quem se cadastrou.",
        "Defina a caução e as regras de uso no anúncio.", "Fotografe o item na saída e na volta.", "Não coloque o endereço completo no anúncio. Informe só quando o aluguel estiver combinado."]} />
    </S>
    <S title="No encontro"><List items={["Prefira lugar público e movimentado, de dia.", "Vá com alguém ou avise uma pessoa de confiança.", "Para itens de valor, escolha um local com câmeras."]} /></S>
    <S title="Sua conta"><List items={["Use uma senha que você não usa em nenhum outro site.", "Saia da conta em aparelhos de outras pessoas.", "Se desconfiar de invasão, troque a senha em Conta: isso desconecta os outros aparelhos.", "Só abra o link de troca de senha se foi você quem pediu."]} /></S>
    <S title="Golpes mais comuns">
      <Table head={["Golpe", "Como funciona", "Como evitar"]} rows={[
        ["Falso pagamento", "Mandam comprovante falso ou e-mail dizendo que o aluguel foi pago", "Confira no aplicativo do seu banco"],
        ["Falso suporte", "Alguém se passa pelo AlugaTudo e pede código, senha ou dinheiro", "Nunca pedimos isso"],
        ["Sinal adiantado", "Pedem um Pix de reserva antes de você ver o item", "Pague só depois de conferir"],
        ["Anúncio falso", "Item que não existe, com fotos copiadas e preço baixo", "Peça para ver pessoalmente"],
        ["Link falso", "Página parecida com a nossa para roubar sua senha", "Digite o endereço do site no navegador"],
        ["Conta emprestada", "Usam a conta de outra pessoa para receber", "Confira o nome de quem recebe"],
        ["Não devolução", "O item não volta no prazo", "Use contrato, caução e documento conferido"],
      ]} />
    </S>
    <S title="Viu algo errado?"><p>Use o botão Denunciar no anúncio, na conversa, no perfil ou na avaliação. Se não tiver conta, escreva para {company("securityEmail")} com o link do anúncio e o que aconteceu.</p></S>
    <S title="Se você caiu em um golpe">
      <List ordered items={["Pare a conversa e não envie mais dinheiro nem códigos.", "Guarde imagens das mensagens, do anúncio e dos comprovantes.", "Avise seu banco na hora. Se pagou por Pix, peça a devolução pelo Mecanismo Especial de Devolução (MED).", "Denuncie o anúncio ou a conversa aqui no site.", "Registre um boletim de ocorrência. Na maioria dos estados dá para fazer pela internet."]} />
    </S>
  </Page>
);
