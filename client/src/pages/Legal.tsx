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
        <Link className="link" to="/privacidade">Privacidade</Link><Link className="link" to="/cookies">Cookies</Link><Link className="link" to="/seguranca">Segurança</Link>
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

export const Privacy = () => (
  <Page title="Política de Privacidade">
    <S title="1. Quem somos">
      <p>O AlugaTudo é um site de classificados que aproxima quem tem algo para alugar de quem quer alugar. É operado por {company("legalName")}, CNPJ {company("cnpj")}, com sede em {company("address")}, controladora dos dados pessoais tratados aqui, nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018, a LGPD).</p>
      <p>O contrato, o pagamento, a entrega e a devolução são combinados direto entre as partes, fora do AlugaTudo. Não recebemos nem guardamos dados de cartão ou de conta bancária.</p>
    </S>
    <S title="2. A quem se aplica">
      <p>A quem visita o site, a quem tem conta e a quem fala com o nosso atendimento. Não se aplica a sites de terceiros abertos por links, como o WhatsApp, nem ao uso que outra pessoa faça do que você contou a ela.</p>
    </S>
    <S title="3. Quais dados tratamos e para quê">
      <Table head={["Situação", "Dados", "Para quê", "Base legal (LGPD)"]} rows={[
        ["Cadastro e acesso", "Nome, e-mail, telefone (opcional) e senha, guardada só como código irreversível", "Criar sua conta e confirmar o acesso", "Execução de contrato (art. 7º, V)"],
        ["CPF ou CNPJ", "CPF da pessoa física; CNPJ, razão social e nome fantasia da empresa", "Limitar a uma conta por documento e desestimular fraudes. Conferimos os dígitos, mas não consultamos a Receita Federal", "Execução de contrato (art. 7º, V) e legítimo interesse (art. 7º, IX)"],
        ["Anúncios", "Título, descrição, fotos, preços, características, cidade, bairro, CEP e telefone de contato", "Publicar o anúncio e mostrá-lo nas buscas. Removemos das fotos os dados ocultos, como a localização do GPS", "Execução de contrato (art. 7º, V)"],
        ["Conversas e favoritos", "Mensagens, data, hora, leitura e anúncios que você salvou", "Permitir a conversa entre as partes e guardar sua lista", "Execução de contrato (art. 7º, V)"],
        ["Navegação", "Endereço IP e, com sua conta aberta, o identificador da sessão", "Manter você conectado e limitar tentativas repetidas e robôs", "Legítimo interesse (art. 7º, IX)"],
        ["Atendimento", "O que você nos enviar por e-mail", "Responder ao seu pedido", "Execução de contrato (art. 7º, V)"],
      ]} />
      <p>Não usamos ferramentas de análise de comportamento, publicidade de terceiros, biometria nem a localização precisa do seu aparelho.</p>
    </S>
    <S title="4. Quem vê os seus dados">
      <List items={[
        <><strong>Qualquer visitante</strong> vê o anúncio, a cidade e o bairro, o nome exibido, se você é particular ou empresa e desde quando tem conta.</>,
        <><strong>Quem tem conta</strong> e pede para ver o telefone recebe o número informado no anúncio. Se preferir, deixe em branco e atenda só pelo chat.</>,
        <><strong>Ninguém além de você</strong> vê, pelo site, seu e-mail, CPF ou CNPJ e o CEP do anúncio. O CPF aparece mascarado até para você.</>,
        <><strong>Prestadores de serviço</strong> guardam os dados por nós: hospedagem e banco de dados ({company("hosting")}) e Cloudflare R2, onde ficam as fotos.</>,
        <><strong>Consulta de CEP:</strong> o CEP digitado é enviado à BrasilAPI e, se preciso, ao ViaCEP, sem nada que identifique você.</>,
        <><strong>Autoridades</strong>, quando a lei ou uma ordem judicial exigir.</>,
      ]} />
      <p>Não vendemos dados pessoais.</p>
    </S>
    <S title="5. Transferência internacional"><p>Prestadores como a Cloudflare podem guardar dados fora do Brasil. Nesses casos, seguimos as regras da LGPD para transferência internacional (art. 33).</p></S>
    <S title="6. Por quanto tempo guardamos">
      <Table head={["Dados", "Prazo"]} rows={[
        ["Conta e documento", "Enquanto a conta existir"],
        ["Anúncio, fotos e conversas sobre ele", "Até você excluir o anúncio. A exclusão apaga também as conversas ligadas a ele"],
        ["Fotos enviadas e não publicadas", "Cerca de 1 dia"],
        ["Sessão de acesso", "30 dias, ou até você sair da conta"],
      ]} />
      <p>Podemos guardar por mais tempo o que a lei exigir ou o que for necessário para defesa em processo.</p>
    </S>
    <S title="7. Seus direitos">
      <p>Pela LGPD (art. 18), você pode pedir:</p>
      <List items={["confirmação de que tratamos seus dados e acesso a eles;", "correção do que estiver incompleto, errado ou desatualizado;", "anonimização, bloqueio ou eliminação do que for desnecessário ou irregular;", "portabilidade para outro fornecedor;",
        "informação sobre com quem compartilhamos;", "eliminação dos dados tratados com o seu consentimento, e a revogação dele, quando esse for o caso."]} />
      <p>Nome e telefone você muda em <Link className="link" to="/conta">Conta</Link>, e exclui anúncios em <Link className="link" to="/meus-anuncios">Meus anúncios</Link>. Para excluir a conta ou fazer outro pedido, escreva para {company("privacyEmail")}. Podemos confirmar sua identidade antes de atender. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>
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
        ["sid", "Cookie próprio, necessário", "Manter você conectado. Só é criado quando você entra na conta", "30 dias, ou até sair"],
        ["lugar", "Armazenamento local", "Lembrar a cidade ou região que você escolheu na busca", "Até você apagar os dados do site"],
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
    <S title="Sua conta"><List items={["Use uma senha que você não usa em nenhum outro site.", "Saia da conta em aparelhos de outras pessoas."]} /></S>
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
    <S title="Viu algo errado?"><p>Escreva para {company("securityEmail")} com o link do anúncio e o que aconteceu.</p></S>
    <S title="Se você caiu em um golpe">
      <List ordered items={["Pare a conversa e não envie mais dinheiro nem códigos.", "Guarde imagens das mensagens, do anúncio e dos comprovantes.", "Avise seu banco na hora. Se pagou por Pix, peça a devolução pelo Mecanismo Especial de Devolução (MED).", "Avise a gente, com o link do anúncio.", "Registre um boletim de ocorrência. Na maioria dos estados dá para fazer pela internet."]} />
    </S>
  </Page>
);
