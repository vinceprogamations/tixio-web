# Tixio

Plataforma de venda e gestão de ingressos para eventos, com check-in por QR Code que continua funcionando sem internet.

**[Ver o site](https://tixio.vercel.app)** · Pagamentos em modo de teste do Stripe

TCC do curso técnico em Informática (SATC). Desenvolvido por [Vicenzo Souza Dias](https://github.com/vinceprogamations).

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

## Tecnologias

| Área | Ferramentas |
|---|---|
| Interface | Next.js 15 (App Router), React 19, TypeScript, Bootstrap |
| Dados e login | Firebase Authentication, Cloud Firestore |
| Pagamentos | Stripe |
| Imagens e mapas | Cloudinary, Leaflet |
| Testes | Jest |

## Como rodar

Requer Node.js 20 ou mais recente e projetos próprios no Firebase, Stripe (chaves de teste) e Cloudinary.

```sh
git clone https://github.com/vinceprogamations/tixio-web.git
cd tixio-web
npm ci
cp .env.example .env.local   # preencha com as suas chaves
npm run dev
```

Outros comandos: `npm test` e `npm run build`.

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
