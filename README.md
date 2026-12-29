# Tixio

Plataforma de venda e gestão de ingressos para eventos, com check-in por QR Code que continua funcionando sem internet.

**[Ver o site](https://tixio.vercel.app)** · Pagamentos em modo de teste do Stripe

TCC do curso técnico em Informática (SATC). Desenvolvido por [Vicenzo Souza Dias](https://github.com/vinceprogamations).

## Demonstração

O site público usa dados fictícios: eventos, organizadores, compradores e vendas foram criados para a demonstração. Os pagamentos passam pelo modo de teste do Stripe, sem cobrança real.

## O que faz

**Para quem compra**
- Busca de eventos com filtros por categoria, preço e data, salvos na URL
- Checkout com Stripe e cupons de desconto
- Ingresso em PDF com QR Code, favoritos e histórico de compras

**Para quem organiza**
- Criação e edição de eventos, com imagens e localização no mapa
- Painel com vendas, receita e lista de participantes
- Leitura de QR Code pela câmera para o check-in

## Check-in offline

Sem conexão, as leituras ficam no IndexedDB do aparelho e são enviadas quando a internet volta. No servidor, uma transação do Firestore impede que o mesmo ingresso entre duas vezes.

Código: [`offlineStorage.ts`](src/utils/offlineStorage.ts) e [`validate-ticket`](src/app/api/validate-ticket/route.ts).

## Segurança dos pagamentos

- O preço, a taxa e o desconto são calculados no servidor, com os dados do evento.
- O ingresso é gravado com o ID do pagamento, dentro de uma transação. Confirmar o mesmo pagamento de novo devolve o mesmo ingresso.
- As rotas de relatórios e check-in conferem o login do organizador, e as regras do Firestore deixam cada pessoa ler só os próprios dados.

## Tecnologias

| Área | Ferramentas |
|---|---|
| Interface | Next.js 15 (App Router), React 19, TypeScript, Bootstrap |
| Dados e login | Firebase Authentication, Cloud Firestore |
| Pagamentos | Stripe |
| Imagens e mapas | Cloudinary, Leaflet |
| Testes | Jest, Firebase Emulator |

## Como rodar

Requer Node.js 20 ou mais recente e projetos próprios no Firebase, Stripe (chaves de teste) e Cloudinary.

```sh
git clone https://github.com/vinceprogamations/tixio-web.git
cd tixio-web
npm ci
cp .env.example .env.local   # preencha com as suas chaves
npm run dev
```

Outros comandos: `npm test`, `npm run build` e `npm run test:emulator` (testa as rotas e as regras num Firestore local; requer a Firebase CLI e Java 21 ou mais recente).

As regras do banco ficam em [`firestore.rules`](firestore.rules). Para publicar no seu projeto: `firebase deploy --only firestore --project SEU_PROJETO`.

### Dados de demonstração

O script [`seed-demo.mjs`](scripts/seed-demo.mjs) preenche um projeto do Firebase com dados fictícios. Antes de rodar, defina estas variáveis de ambiente:

- `GOOGLE_APPLICATION_CREDENTIALS`: caminho do arquivo JSON da conta de serviço
- `DEMO_ORGANIZER_PASSWORD` e `DEMO_CUSTOMER_PASSWORD`: senhas das contas de demonstração

```sh
node scripts/seed-demo.mjs --project SEU_PROJETO --yes
```

Com `NEXT_PUBLIC_DEMO_MODE=true`, o site mostra um aviso de que é uma demonstração.

## Estrutura

```
src/
├── app/          páginas e rotas de API
├── components/   componentes da interface
├── hooks/        filtros, debounce e estado de conexão
├── lib/          Firebase, Stripe e autorização
├── utils/        validação, armazenamento offline e limite de requisições
└── __tests__/    testes
```
