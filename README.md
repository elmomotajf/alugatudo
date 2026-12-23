# AlugaTudo

Classificados de aluguel de qualquer coisa: carros, máquinas, cadeiras, câmeras, imóveis.

**Stack:** React 19, Vite, Tailwind 4 · Node 22, Express 5, TypeScript · PostgreSQL · Cloudflare R2 · Playwright e Vitest.

## Rodar

```bash
pnpm install
cp .env.example .env
docker compose up -d     # Postgres na porta 5433
pnpm db:migrate
pnpm db:seed             # opcional: 22 anúncios de exemplo (login no terminal)
pnpm dev                 # http://localhost:5173
```

## Testar

| Comando | O que faz |
| --- | --- |
| `pnpm check` | Tipos |
| `pnpm test` | Regras de preço, validação, busca, localidades e R2 (servidor S3 simulado) |
| `pnpm e2e` | Build + Playwright, desktop e celular, com servidor e banco reais |

Antes do primeiro `pnpm e2e`: `pnpm exec playwright install chromium` e
`docker compose exec postgres createdb -U alugatudo alugatudo_test`.
O preparo **apaga** o banco de teste e recusa qualquer banco cujo nome não termine em `_test`.

## Produção

**Vercel** (`vercel.json` já configura tudo): em Settings > Environment Variables, crie `DATABASE_URL` e publique
de novo: o build aplica as migrations no banco de produção. Sem `R2_*` o envio de fotos fica desligado; sem `RESEND_API_KEY` e
`MAIL_FROM`, a recuperação de senha. O log do build avisa o que falta.
`APP_ORIGIN` só é preciso com domínio próprio. No Supabase, use a URL do
*Transaction pooler* (porta 6543), e mantenha `regions` do `vercel.json` na região do banco: hoje `pdx1`,
para o Supabase em `us-west-2` (Oregon). Com o banco em São Paulo, troque para `gru1`.
A limpeza do que vence roda de carona nas visitas; não há cron.

**Outro servidor:** `pnpm build && pnpm db:migrate && NODE_ENV=production pnpm start`. É um servidor só: API e site na mesma porta.

- `APP_ORIGIN` com `https://` e `TRUST_PROXY` com o número de proxies na frente.
- **R2:** crie o bucket, e um token "Object Read & Write". `R2_PUBLIC_URL` é opcional: sem ele (ou com o endereço
  privado `r2.cloudflarestorage.com`) o site entrega as fotos; com um Custom Domain, elas saem direto do Cloudflare.
  Sem as `R2_*`, produção não aceita fotos. As fotos passam pelo servidor, que as
  converte para WebP em dois tamanhos e remove o GPS; depois da resposta, uma fila no Postgres
  (`server/photo-queue.ts`) cria a versão AVIF, mais leve, e o WebP fica de reserva; o bucket não precisa de CORS.

- **E-mail:** `RESEND_API_KEY` (só permissão de envio) e `MAIL_FROM` com domínio verificado no Resend. Sem elas ninguém
  recupera a senha em produção. Deixe desligado no Resend o rastreio de cliques do domínio: ele reescreveria o link de troca de senha.

## Moderação

Crie a conta no site e rode, no servidor, `pnpm admin pessoa@email.com` (para tirar o acesso, acrescente `--remover`).
O painel fica em `/moderacao`: marcar como sem irregularidade, remover o anúncio ou suspender a conta, tudo reversível.
O dono vê o motivo, nunca quem denunciou. Não há aviso por e-mail de denúncia nova: o número aparece no topo e em Conta.

## Páginas legais

`/termos`, `/privacidade`, `/cookies` e `/seguranca` ficam em `client/src/pages/Legal.tsx` e descrevem o que o sistema faz hoje. Antes de abrir ao
público, preencha `shared/company.ts` (as páginas mostram um aviso enquanto faltar algo) e peça a revisão de um advogado.
Ao ligar pagamento, estatística ou publicidade, atualize os textos e peça consentimento para cookies não necessários.

## Registros de acesso

Prazo do Marco Civil da Internet (art. 15), obrigatório quando o responsável é empresa; ao abrir CNPJ, troque a base legal na
política para "Obrigação legal (art. 7º, II)". A tabela `access_logs` guarda IP, porta de origem, data e hora, conta e ação, nunca o
conteúdo, e apaga sozinha o que passa de 6 meses. Navegação entra uma vez a cada 10 minutos por IP e conta; ações, sempre.

- Nenhuma rota da API lê esses dados. Consulte direto no banco e entregue só por ordem judicial:
  `SELECT * FROM access_logs WHERE user_id = '…' ORDER BY at;`
- **Atrás de proxy**, acerte `TRUST_PROXY`, senão o IP gravado será o do proxy, e `CLIENT_PORT_HEADER`, senão a porta fica vazia.
- Restrinja quem acessa o banco e os backups. Se uma autoridade pedir guarda por mais tempo, copie os registros antes de vencerem.

## Contas

Pessoa física (CPF) ou empresa (CNPJ, razão social e nome fantasia). Os dígitos são conferidos, inclusive no CNPJ
alfanumérico, e cada documento abre uma conta só. O sistema **não consulta a Receita**: não garante que o documento
é de quem se cadastrou. O CPF nunca sai na API pública e aparece mascarado para o próprio dono.

## Onde fica cada coisa

- `shared/categories.ts`: categorias, tipos e campos de cada tipo. Acrescentar um item aqui já muda formulário, validação e filtros.
- `shared/account.ts` e `shared/document.ts`: cadastro PF/PJ, CPF e CNPJ.
- `shared/suggest.ts`: sugere tipo e campos a partir do título ao anunciar. São regras locais, sem IA; estado do item nunca é sugerido.
- `shared/listing.ts`: validação do anúncio, parâmetros da busca, cálculo da estimativa.
- `shared/data/regions.json`, `server/data/cities.json`: gerados por `scripts/gerar-localidades.mjs`.
- `server/migrations/`: SQL em ordem numérica; `pnpm db:migrate` aplica só o que falta.

## Ideias para o futuro

Em [docs/futuro.md](docs/futuro.md). Nada dali está implementado.

## Localização

Um campo único aceita bairro, cidade, estado, região, DDD ou CEP; sem digitar, desce por estado → região → cidade.
SP, Rio, BH e Porto Alegre também têm zonas. O bairro só é sugerido quando tem anúncio ativo.

As regiões copiam o OLX, uma por DDD (nomes tirados dos endereços dos anúncios dele, lidos em 23/12/2026). Única
diferença: o OLX tem 67 e junta o DDD 61 em "Distrito Federal e região"; aqui as cidades goianas do DDD 61 ficam em
"Entorno do Distrito Federal", para aparecerem dentro de Goiás. Para ajustar, edite `REGIOES` em `scripts/gerar-localidades.mjs`.
