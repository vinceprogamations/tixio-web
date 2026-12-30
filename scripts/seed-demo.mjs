#!/usr/bin/env node
/**
 * Popula um projeto Firebase VAZIO com dados fictícios de demonstração.
 *
 *   node scripts/seed-demo.mjs --project <id> --yes            grava os dados
 *   node scripts/seed-demo.mjs --project <id> --yes --clean    apaga só o que tem demo: true
 *
 * Credenciais: GOOGLE_APPLICATION_CREDENTIALS, ou os emuladores
 * (FIRESTORE_EMULATOR_HOST + FIREBASE_AUTH_EMULATOR_HOST; nesse caso --yes é dispensado).
 * Senhas das duas contas de demonstração: DEMO_ORGANIZER_PASSWORD e DEMO_CUSTOMER_PASSWORD.
 *
 * Compradores são inventados; o catálogo segue o do site original. IDs e sorteio são fixos, então rodar
 * de novo sobrescreve em vez de duplicar. As datas são relativas ao dia da execução.
 */
import { existsSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

const COLLECTIONS = [
  "users", "events", "tickets", "cupons", "promoters",
  "reviews", "feedback", "validationAttempts", "favorites",
];
const BATCH_SIZE = 400;
const ORGANIZER = { uid: "demo-organizador-1", email: "organizador.demo@example.com" };
const CUSTOMER = { uid: "demo-cliente-01", email: "cliente.demo@example.com" };

function fail(message) {
  console.error(`Erro: ${message}`);
  process.exit(1);
}

// ---------------------------------------------------------------- opções e travas

let options;
try {
  options = parseArgs({
    options: {
      project: { type: "string" },
      yes: { type: "boolean", default: false },
      clean: { type: "boolean", default: false },
    },
  }).values;
} catch (error) {
  fail(error.message);
}

const projectId = (options.project ?? "").trim();
if (!projectId) fail("informe o projeto com --project <id>.");
if (!/^[a-z][a-z0-9-]{3,29}$/.test(projectId)) fail("ID de projeto inválido.");

const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
// Só um dos dois definido gravaria metade no emulador e metade no projeto real.
if (!!firestoreHost !== !!authHost) {
  fail("defina FIRESTORE_EMULATOR_HOST e FIREBASE_AUTH_EMULATOR_HOST juntos, ou nenhum dos dois.");
}
const onEmulator = !!firestoreHost;

if (onEmulator) {
  for (const host of [firestoreHost, authHost]) {
    if (!/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(host)) fail("o emulador precisa estar nesta máquina.");
  }
} else {
  if (!options.yes) fail(`isto altera o projeto real "${projectId}". Confirme com --yes.`);
  const file = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!file || !existsSync(file)) fail("GOOGLE_APPLICATION_CREDENTIALS precisa apontar para um arquivo existente.");
  let credentialProject;
  try {
    credentialProject = JSON.parse(readFileSync(file, "utf8")).project_id;
  } catch {
    fail("o arquivo de GOOGLE_APPLICATION_CREDENTIALS não é um JSON válido.");
  }
  if (credentialProject !== projectId) fail("a credencial não é uma conta de serviço do projeto informado em --project.");
}

const passwords = {
  organizer: process.env.DEMO_ORGANIZER_PASSWORD,
  customer: process.env.DEMO_CUSTOMER_PASSWORD,
};
if (!options.clean) {
  for (const [name, value] of [["DEMO_ORGANIZER_PASSWORD", passwords.organizer], ["DEMO_CUSTOMER_PASSWORD", passwords.customer]]) {
    if (!value) fail(`defina a variável de ambiente ${name}.`);
    if (value.length < 8) fail(`${name} precisa de pelo menos 8 caracteres.`);
  }
}

// ---------------------------------------------------------------- sorteio fixo e datas

let seed = 20260101;
function random() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (min, max) => min + Math.floor(random() * (max - min + 1));
const pick = (list) => list[int(0, list.length - 1)];
function uuid() {
  const hex = Array.from({ length: 32 }, () => int(0, 15).toString(16));
  hex[12] = "4";
  hex[16] = "89ab"[int(0, 3)];
  return hex.join("").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const NOW = Date.now();
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(NOW);
const todayStart = Date.parse(`${today}T00:00:00-03:00`);
/** Data no formato do <input type="date"> da tela de novo evento. */
const dateString = (offset) => new Date(Date.parse(`${today}T00:00:00Z`) + offset * DAY).toISOString().slice(0, 10);
/** Milissegundos de um dia relativo a hoje, no horário de Brasília, nunca no futuro. */
const at = (offset, hour, minute = 0) => Math.min(todayStart + offset * DAY + hour * HOUR + minute * MINUTE, NOW - 5 * MINUTE);
const ts = (ms) => Timestamp.fromMillis(ms);
const pad = (n) => String(n).padStart(2, "0");

// ---------------------------------------------------------------- dados

const docs = []; // [coleção, id, dados]
const add = (collection, id, data) => {
  docs.push([collection, id, { ...data, demo: true }]);
  return { id, ...data };
};

const organizers = [
  { uid: ORGANIZER.uid, email: ORGANIZER.email, name: "Benedet Eventos Ltda.", photo: "1492684223066-81342ee5ff30", description: "Festivais, shows e encontros de tecnologia, gastronomia e negócios. Perfil de demonstração." },
  { uid: "demo-organizador-2", email: "palcosul@example.com", name: "Palco Demo Sul", photo: "1507676184212-d03ab07a01bf", description: "Shows e cultura geek no sul de Santa Catarina. Perfil de demonstração." },
  { uid: "demo-organizador-3", email: "festivais@example.com", name: "Festivais Exemplo", photo: "1501281668745-f7f57925c3b4", description: "Festivais, congressos e grandes shows. Perfil de demonstração." },
  { uid: "demo-organizador-4", email: "encontrostech@example.com", name: "Encontros Tech Demo", photo: "1485827404703-89b55fcc595e", description: "Encontros de tecnologia e negócios. Perfil de demonstração." },
  { uid: "demo-organizador-5", email: "atelie@example.com", name: "Ateliê Amostra", photo: "1460661419201-fd4cecdf8a8b", description: "Feiras de arte, oficinas e cinema. Perfil de demonstração." },
  { uid: "demo-organizador-6", email: "campomodelo@example.com", name: "Campo Modelo Feiras", photo: "1500382017468-9049fed747ef", description: "Feiras e simpósios do agronegócio. Perfil de demonstração." },
];
organizers.forEach((o, i) => add("users", o.uid, {
  uid: o.uid,
  email: o.email,
  type: "company",
  name: o.name,
  description: o.description,
  photoURL: `https://images.unsplash.com/photo-${o.photo}?auto=format&fit=crop&crop=entropy&w=400&h=400&q=80`,
  status: "member",
  createdAt: ts(at(-240 + i * 5, 10, 15)),
}));

const CATEGORIES = ["Música", "Arte", "Esportes", "Tecnologia", "Teatro", "Gastronomia", "Educação", "Negócios", "Saúde"];
// [nome, cidade, gênero, nascimento]; sem cidade = compra como convidado (um cadastro por compra)
const people = [
  ["Marina Exemplo Duarte", "São Paulo", "Feminino", "1996-04-18"],
  ["Caio Teste Bandeira", "São Paulo", "Masculino", "1991-09-02"],
  ["Lívia Amostra Prado", "Recife", "Feminino", "1999-01-27"],
  ["Renato Modelo Farias", "Belo Horizonte", "Masculino", "1984-07-11"],
  ["Teresa Fictícia Lemos", "Curitiba", "Feminino", "1972-12-05"],
  ["Davi Exemplo Moura", "Rio de Janeiro", "Masculino", "2001-03-30"],
  ["Bianca Teste Rocha", "Salvador", "Feminino", "1994-10-14"],
  ["Otávio Amostra Reis", "Fortaleza", "Masculino", "1988-06-21"],
  ["Helena Modelo Castro", "São Paulo", "Feminino", "1979-02-09"],
  ["Igor Fictício Nunes", "Porto Alegre", "Masculino", "1997-08-16"],
  ["Noemi Exemplo Tavares", "Recife", "Outro", "1993-05-25"],
  ["Samuel Teste Aragão", "Florianópolis", "Masculino", "1968-11-03"],
  ["Yasmin Amostra Leal", "Brasília", "Feminino", "2003-09-19"],
  ["Heitor Modelo Pires", "São Paulo", "Masculino", "1986-01-08"],
  ["Cecília Fictícia Bastos", "Belo Horizonte", "Feminino", "1990-04-04"],
  ["Murilo Exemplo Viana", "Rio de Janeiro", "Prefiro não dizer", "1998-12-22"],
  ["Alice Teste Fontes", "Curitiba", "Feminino", "1995-07-07"],
  ["Jonas Amostra Peixoto", "Salvador", "Masculino", "1976-03-13"],
  ["Rita Modelo Queiroz", "Fortaleza", "Feminino", "1982-10-29"],
  ["Enzo Fictício Barros", "São Paulo", "Masculino", "2002-06-15"],
  ["Clara Exemplo Siqueira", "Recife", "Feminino", "1987-08-31"],
  ["Tomás Teste Guedes", "Porto Alegre", "Masculino", "1992-02-17"],
  ["Iara Amostra Couto"],
  ["Vicente Modelo Salles"],
  ["Lara Fictícia Meira"],
];
const slug = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, ".");
const customers = people.map(([name, city, gender, birth], i) => {
  const uid = `demo-cliente-${pad(i + 1)}`;
  const email = i === 0 ? CUSTOMER.email : `${slug(name)}@example.com`;
  const createdAt = ts(at(-int(150, 205), int(8, 22), int(0, 59)));
  if (!city) return { email, name, status: "guest", type: "person" };
  const first = int(0, CATEGORIES.length - 1);
  const interests = i === 0
    ? ["Música", "Gastronomia", "Arte"]
    : [CATEGORIES[first], CATEGORIES[(first + int(1, 4)) % CATEGORIES.length]];
  return add("users", uid, {
    uid,
    email,
    type: "person",
    name,
    city,
    gender,
    birthDate: birth,
    interests,
    status: "member",
    tixioPoints: i === 0 ? 180 : 60 + int(0, 8) * 10,
    createdAt,
  });
});

const O = organizers;
const CLOUDINARY = "https://res.cloudinary.com/dmhtoeo9i/image/upload";
const DEFAULT_INFO = "Traga um documento oficial com foto.\n\nChegue com 30 minutos de antecedência.\n\nIngressos são pessoais e intransferíveis.\n\nApresente o QR Code do ingresso na entrada (impresso ou no celular).";
/**
 * Baseado no catálogo público do site original, com artistas e marcas reais trocados por nomes inventados.
 * day: dia relativo a hoje ({ano} vira o ano do evento). types: [nome, preço, capacidade]; o primeiro é o preço base.
 * sold: ingressos vendidos. coupon: quantos pedidos usam o cupom do organizador.
 * customer: a conta de cliente da demonstração compra neste evento. photo: foto do Unsplash; image: foto no Cloudinary do projeto.
 */
const eventPlans = [
  // Passados
  { org: 2, day: -40, name: "Mente Sã, Vida Plena: Congresso de Saúde Mental e Bem-Estar {ano}", place: "São José do Rio Preto, SP - Pq. São Miguel", geo: [-20.797946770306552, -49.34941649436951], cats: ["Saúde", "Educação", "Outros", "Psicologia", "Mindfulness", "Bem-Estar"], fee: 5, sold: 13, coupon: 1, image: "v1762188052/tixio-events/xmy0ld8dwaj81ricuq8o.jpg", types: [["Passe Profissional (3 Dias)", 650, 800], ["Passe de Estudante", 325, 200], ["Day Pass (Sábado - Público Geral)", 250, 200]], text: "Três dias dedicados à saúde integral. Aprenda sobre pesquisas em neurociência, técnicas de gerenciamento de estresse e práticas de mindfulness, com painéis de discussão e workshops práticos.\n\nAtrações: palestra de abertura sobre neurociência comportamental, sessões de meditação guiada e exposição de produtos de bem-estar.\n\nRegras: o uso de celular é proibido durante as sessões de meditação. Certificado de participação de 20 horas mediante presença.", info: "Seu ingresso dá acesso ao auditório principal e à área de exposições. Retire seu material na recepção. Traga um tapete de yoga, se for participar dos workshops práticos de relaxamento." },
  { org: 1, day: -33, name: "Show - Maré de Dub", photo: "1429962714451-bb934ecdc4ec", place: "Criciúma, SC - Próspera", geo: [-28.678777778597162, -49.348912239074714], cats: ["Música"], fee: 8, sold: 11, coupon: 1, rating: "18", reason: "Venda de bebidas alcoólicas", types: [["Inteira", 40, 500]], text: "Prepare-se para uma noite inesquecível com a banda fictícia Maré de Dub!\nO grupo chega a Criciúma com um repertório vibrante que mistura reggae raiz, mensagens de amor e positividade.\nO evento contará também com DJ convidado, barracas de comida artesanal e drinks especiais.\nClassificação: 18 anos.\nProibida a entrada de bebidas externas." },
  { org: 1, day: -24, name: "Noite das Máscaras de Ferro", photo: "1459749411175-04bf5292ceea", place: "Criciúma, SC - Centro", geo: [-28.6821745190441, -49.36897516250611], cats: ["Música", "Arte", "Metal", "Rock", "Show Ao Vivo"], fee: 8, sold: 12, rating: "16", reason: "Venda de bebidas alcoólicas", types: [["Inteira", 150, 300], ["Meia", 75, 100]], text: "Prepare-se para uma noite intensa de metal! A banda fictícia Bigorna Mascarada traz peso autoral, performances com máscaras e figurinos feitos à mão. O evento contará com iluminação e efeitos especiais que prometem uma experiência imersiva para todos os fãs de metal. Bar com bebidas e comidas disponíveis no local." },
  { org: 0, day: -12, name: "Festival \"Conexões Criativas\"", photo: "1514525253161-7a46d19cd819", place: "Brasília, DF - Setor Comercial Norte", cats: ["Música", "Outros", "Educação", "Gastronomia", "Negócios", "Tecnologia", "Saúde", "Inovação e Empreendedorismo"], fee: 0, sold: 10, coupon: 2, customer: true, types: [["Inteira", 100, 160], ["Meia Entrada", 50, 100], ["VIP", 300, 40]], text: "O Festival \"Conexões Criativas\", realizado pela Benedet Eventos Ltda., é uma celebração diversificada de talentos e inovação. Durante o evento, teremos apresentações de música ao vivo, performances de teatro de rua, stands de tecnologia interativa e uma praça de alimentação com o melhor da gastronomia local. Para quem busca conhecimento, haverá palestras rápidas sobre educação, saúde e pequenos negócios. É um programa completo para toda a família." },
  { org: 0, day: -4, name: "Masterclass de Sushi e Sashimi: Sabores de Tóquio", photo: "1579871494447-9811cf80d66c", place: "Florianópolis, SC - Capoeiras", cats: ["Gastronomia", "Culinária Japonesa", "Workshop", "Degustação"], fee: 0, sold: 7, coupon: 2, customer: true, types: [["Ingresso Padrão", 150, 15], ["Lote 1 (Early Bird)", 120, 10], ["Meia-entrada (Estudante)", 75, 5]], text: "Aprenda técnicas milenares de preparo de sushi e sashimi. Inclui aulas práticas sobre corte de peixes (salmão e atum), preparo do arroz de sushi (shari) e montagem de temakis. Atrações: demonstração do corte de peixes e degustação harmonizada de saquês. Regras: uso obrigatório do avental fornecido. Não é permitido levar peixes crus de casa.", info: "Traga seu ingresso impresso ou no celular. Chegue 15 minutos antes para a retirada do kit. O kit inclui avental e utensílios. Traje recomendado: casual." },
  // Hoje e próximos, na ordem em que foram cadastrados
  { org: 0, day: 0, name: "Show Trovão de Vidro", photo: "1498038432885-c6f3f1b912ee", place: "São Paulo, SP - Mooca", cats: ["Música", "Rock"], fee: 0, sold: 13, coupon: 3, rating: "16", reason: "Venda de bebidas alcoólicas", types: [["Inteira", 240, 100], ["Vip", 380, 20]], text: "Uma noite de rock pesado com a banda fictícia Trovão de Vidro: guitarras em afinação baixa, letras em português e um repertório que vai do sussurro ao grito. A área VIP dá acesso à passagem de som e a um lounge ao lado do palco." },
  { org: 3, day: 62, name: "Inovação Disruptiva: Tech & Business Summit {ano}", photo: "1540575467063-178a50c2df87", place: "Montes Claros, MG - Vila São Mateus", geo: [-16.71052058261123, -43.86840820312501], cats: ["Tecnologia", "Negócios", "Startups", "Inteligência Artificial", "Marketing Digital"], fee: 5, sold: 9, coupon: 1, types: [["Inteira", 497, 700], ["Lote Promocional", 397, 150], ["VIP Experience", 897, 50], ["Meia", 248.5, 100]], text: "Encontro para empreendedores, investidores e profissionais de tecnologia. Serão dois dias de imersão em tendências de ponta, incluindo Inteligência Artificial, Blockchain e estratégias de crescimento para startups.\n\nAtrações:\n\nPainéis de discussão sobre o futuro do trabalho e a digitalização de negócios.\n\nÁrea de networking com rodadas de negócios.\n\nPitch Competition para startups.\n\nRegras importantes:\n\nO credenciamento será aberto 1 hora antes do início do evento.\n\nÉ proibido o porte de objetos cortantes.", info: "Seu ingresso é pessoal e intransferível. Apresente-o (impresso ou digital) com um documento oficial com foto. Dirija-se ao guichê de \"Ingressos Online\" para receber sua credencial. A entrada será liberada a partir das 8h." },
  { org: 1, day: 27, name: "Encontro Neko Geek", photo: "1578632767115-351597cf2477", place: "Criciúma, SC - Centro", geo: [-28.678196544913238, -49.37376022338868], cats: ["Arte", "Música", "Educação"], fee: 8, sold: 13, coupon: 1, rating: "12", reason: "Menores de 12 anos acompanhados de responsável", types: [["Inteira", 120, 500], ["Meia", 60, 200]], text: "Um encontro de fãs de anime e mangá! O evento contará com palestras sobre criação de mangás, workshops de desenho, concursos de cosplay, shows de música pop e apresentações de dança. Além disso, haverá uma feira de produtos colecionáveis, quadrinhos, action figures e muito mais, com encontros sobre dublagem e cultura geek." },
  { org: 2, day: 75, name: "Estrada de Pólvora: Turnê Rosa de Aço", photo: "1470229722913-7c0e2dbbafd3", place: "Londrina, PR - Jardim Alpes", cats: ["Música", "Esportes", "Rock", "Show", "Arena", "Hard Rock"], fee: 10, sold: 12, coupon: 1, rating: "16", reason: "Menores de 16 anos acompanhados de responsável", types: [["Pista Comum", 280, 30000], ["Pista Premium", 550, 5000], ["Cadeira Inferior", 350, 10000], ["Meia-entrada (Pista Comum)", 140, 5000]], text: "A banda fictícia Estrada de Pólvora volta aos palcos em uma turnê épica de hard rock! O show terá banda de abertura (sujeito a alteração). Atrações: palco principal com efeitos pirotécnicos e telões de alta definição. Regras: proibida a entrada com objetos cortantes, bebidas alcoólicas e alimentos. Menores de 16 anos devem estar acompanhados dos pais ou responsável legal.", info: "Abertura dos portões às 18h. Chegue cedo para evitar filas. Seu ingresso é nominal, apresente documento de identificação com foto." },
  { org: 4, day: 16, name: "Oficina de Cerâmica ao Entardecer", photo: "1493106641515-6b5631de4bb9", place: "Brasília, DF - Asa Norte", cats: ["Arte", "Educação"], fee: 10, sold: 16, types: [["Vaga individual", 145, 16]], text: "Três horas de modelagem para iniciantes, com queima e esmaltação das peças incluídas no valor. Turma pequena, material fornecido." },
  { org: 2, day: 6, name: "Corrida Aurora 5K e 10K", photo: "1452626038306-9aae5e071dd3", place: "Florianópolis, SC - Beira-Mar", cats: ["Esportes", "Saúde"], fee: 7, sold: 12, types: [["5 km", 75, 200], ["10 km", 95, 150]], text: "Largada ao nascer do sol, percurso plano à beira d'água e café da manhã coletivo na chegada. Kit com camiseta e número de peito.", info: "Retire o kit até uma hora antes da largada, com documento oficial com foto." },
  { org: 4, day: 21, name: "Cinema de Bolso ao Ar Livre", photo: "1517604931442-7e0c8ed2963c", place: "Rio de Janeiro, RJ - Santa Teresa", cats: ["Teatro", "Arte"], fee: 10, sold: 12, customer: true, types: [["Inteira", 40, 100], ["Meia-entrada", 20, 80]], text: "Curtas autorais fictícios projetados no jardim, com cenas interpretadas ao vivo por um grupo de teatro. Leve sua canga; a pipoca está incluída no ingresso." },
  { org: 5, day: 90, name: "Jornada da Semente ao Lucro: Simpósio de Agronomia e Manejo de Culturas", place: "Cuiabá, MT - Centro Sul", geo: [-15.600883986765222, -56.09736621379853], cats: ["Educação", "Tecnologia", "Negócios", "Agronomia", "Manejo", "Sustentabilidade"], fee: 5, sold: 9, coupon: 1, image: "v1762194177/tixio-events/d19gdp6leekojruxhxkt.jpg", types: [["Ingresso Padrão - Profissional", 120, 350], ["Meia-entrada (Estudante/Professor)", 60, 100], ["Ingresso Corporativo (Lote 5+)", 99, 50]], text: "O Simpósio \"Jornada da Semente ao Lucro\" é um evento técnico de um dia para agrônomos, técnicos agrícolas, consultores e grandes produtores.\n\nMódulos Técnicos (Manhã): novas linhagens de sementes, manejo integrado de pragas e doenças (MIP) e nutrição de plantas.\n\nMódulos de Inovação (Tarde): uso de inteligência artificial na análise de solo e mapas de aplicação variável.\n\nCertificado de Participação: 8 horas para todos os participantes.\n\nRegras importantes:\n\nO material de apoio será distribuído digitalmente.\n\nAs vagas para os workshops da tarde são limitadas, por ordem de chegada.\n\nSilencie o celular durante as palestras.", info: "Este ingresso garante acesso a todas as palestras e workshops.\n\nLeve um caderno e caneta para anotações, e um dispositivo móvel para acessar o material didático." },
  { org: 0, day: 45, name: "Audio Summit Brasil {ano}: A Experiência High-End", photo: "1545454675-3531b543be5d", place: "Brasília, DF - Asa Norte", cats: ["Tecnologia", "Música", "Outros", "Hi-Fi", "Audiófilo", "Fones de Ouvido"], fee: 0, sold: 1, types: [["Lote 1 - Ingresso Geral", 120, 700], ["Lote 2 - Ingresso Geral", 160, 200], ["VIP Pass (Acesso + Brindes)", 350, 100]], text: "O Audio Summit é um encontro de entusiastas de áudio de alta fidelidade, para quem busca a pureza sonora e quer testar equipamentos cobiçados.\n\nAtrações:\n\nEstações de Audição: teste dezenas de fones de ouvido (incluindo modelos planar-magnéticos e eletrostáticos), DACs e amplificadores dedicados.\n\nSalas de Audição Premium: salas tratadas acusticamente para testar caixas de som de nível audiófilo.\n\nPalestras: engenheiros de áudio e produtores musicais discutirão as novas tendências em áudio lossless e espacial.", info: "O acesso às salas de audição premium será controlado por ordem de chegada e agendamento no local, para garantir a qualidade da experiência." },
  { org: 5, day: 105, name: "AgroTech Goiás - Feira de Inovação e Negócios do Agro", place: "Campo Grande, MS - Nova Campo Grande", geo: [-20.4621959066007, -54.69431877136231], cats: ["Tecnologia", "Negócios", "Outros", "Agropecuária", "Inovação", "Sustentabilidade"], fee: 5, sold: 10, image: "v1762193709/tixio-events/yyhdqp9htss7xwp6gdtm.jpg", types: [["Ingresso Padrão - Inteira", 50, 7500], ["Ingresso Padrão - Meia-entrada (Estudantes, Idosos)", 25, 2000], ["Credencial de Negócios (VIP)", 300, 500]], text: "A AgroTech Goiás é um ponto de encontro do agronegócio no Centro-Oeste!\n\nSerão 5 dias de imersão completa em tecnologia, negócios e sustentabilidade.\n\nExposição de Máquinas e Equipamentos: lançamentos e demonstrações de tratores, implementos e drones agrícolas.\n\nRodadas de Negócios e Crédito.\n\nPalestras e Painéis: agricultura de precisão, pecuária de corte e leite, e manejo de culturas.\n\nArenas Temáticas: agricultura familiar, bioeconomia e energias renováveis no campo.\n\nPraça de Alimentação e Shows: gastronomia local e atrações musicais regionais ao final do dia.\n\nRegras importantes:\n\nÉ proibida a entrada de animais domésticos nas áreas de exposição, exceto cães-guia.\n\nO uso de capacete é obrigatório nas áreas de demonstração de máquinas.\n\nMenores de 16 anos devem estar acompanhados pelos pais ou responsáveis.", info: "Apresente este ingresso (impresso ou digital) e um documento oficial com foto na entrada.\n\nO ingresso é válido para 1 (um) dia de evento.\n\nChegue com antecedência para evitar filas, especialmente no período da manhã." },
  { org: 4, day: 34, name: "ARTES VIVAS: Feira de Arte Contemporânea e Workshop", place: "Brasília, DF - Plano Piloto", geo: [-15.716296939676255, -47.99720764160157], cats: ["Arte", "Educação", "Arte Contemporânea", "Escultura", "Pintura", "Grafite", "Galeria"], fee: 8, sold: 13, coupon: 1, image: "v1762372758/tixio-events/sjssqq2wyjfdbusigicu.jpg", types: [["Inteira", 40, 2200], ["Meia", 20, 800]], text: "A ARTES VIVAS é uma feira vibrante de três dias dedicada a celebrar e comercializar a produção artística contemporânea. Nosso foco é dar visibilidade a artistas independentes e emergentes, conectando-os diretamente com colecionadores, galeristas e o público geral.\n\nAtrações:\n\nExposição e Venda: mais de 50 artistas expondo obras em diversas mídias (pintura, escultura, fotografia, arte digital).\n\nWorkshops Práticos: introdução ao grafite e técnicas mistas (inscrição à parte).\n\nPainel de Debate: \"O Futuro do Mercado da Arte no Brasil\".\n\nEspaço Gastronômico: food trucks e cervejas artesanais.\n\nConservação: é estritamente proibido tocar nas obras em exposição, exceto onde expressamente autorizado.", info: "Este ingresso é válido para os 3 dias do evento (sexta, sábado e domingo). Guarde-o para reentrada.\nRetire um mapa da feira no balcão de informações.\nAo adquirir uma obra, certifique-se de receber o certificado de autenticidade no estande do artista." },
  { org: 2, day: 2, name: "Jazz no Terraço Violeta", photo: "1511192336575-5a79af67a629", place: "São Paulo, SP - Vila Mariana", cats: ["Música"], fee: 10, sold: 27, customer: true, rating: "14", reason: "Venda de bebidas alcoólicas", types: [["Mesa compartilhada", 95, 20], ["Mesa na beirada", 150, 10]], text: "Quarteto acústico fictício, plateia pequena e vista da cidade ao anoitecer. Últimos lugares." },
  { org: 0, day: 20, name: "Futuro Exponencial: Summit de Inovação e IA", photo: "1518770660439-4636190af475", place: "São Paulo, SP - Bela Vista", cats: ["Tecnologia", "Negócios", "Liderança"], fee: 0, sold: 3, types: [["Inteira", 250, 50], ["VIP", 500, 10], ["Meia", 125, 40]], text: "O \"Futuro Exponencial\" é um evento sobre a convergência entre Inteligência Artificial e estratégia de negócios. Reuniremos líderes e early adopters para explorar como a IA está remodelando o mercado, desde a automação de processos até a criação de novos modelos de receita. Palestras e painéis interativos focarão em casos práticos de implementação de IA, machine learning e ética no ambiente corporativo. Ideal para CEOs, diretores de tecnologia e empreendedores que buscam se manter à frente da curva de inovação." },
  { org: 2, day: 48, name: "Festival Nova Geração {ano}", place: "São Paulo, SP - Barra Funda", geo: [-23.519843198533433, -46.68192207813264], cats: ["Música", "Indie", "Pop Rock", "MPB"], fee: 10, sold: 14, coupon: 1, customer: true, rating: "16", reason: "Menores de 16 anos acompanhados de responsável", image: "v1762122835/tixio-events/pktafcyil14iacaxss5l.webp", types: [["Lote 1 - Pista", 150, 2000], ["Lote 1 - Pista (Meia-Entrada)", 75, 800], ["Ingresso VIP (Acesso ao Front Stage)", 400, 200]], text: "O Festival Nova Geração está de volta em sua 5ª edição! Prepare-se para 10 horas de música ao vivo com bandas da cena indie e pop rock.\n\nAtrações fictícias confirmadas: Os Guarda-Chuvas Amarelos (show especial), Nuvem Elétrica e Quintal de Júpiter.\n\nO evento contará com uma praça de alimentação completa (food trucks) e feira de arte e vinil.\n\nRegras:\n\nMenores de 16 anos somente acompanhados dos pais ou responsável legal.\n\nProibida a entrada com bebidas alcoólicas ou alimentos.", info: "Apresente este ingresso (impresso ou no celular) na entrada do evento. O QR code é único e será validado apenas uma vez. Em caso de meia-entrada, é obrigatória a apresentação do documento de comprovação na entrada." },
  { org: 0, day: 9, name: "Show Sertanejo {ano} – Noite de Moda e Viola", place: "Uberlândia, MG - Praça Uberlândia", cats: ["Música"], fee: 0, sold: 11, customer: true, rating: "18", reason: "Venda de bebidas alcoólicas", image: "v1762793138/tixio-events/u1wrwxkzykll3i0lhr0y.jpg", types: [["Inteira", 80, 3000], ["Meia-entrada", 40, 1500], ["VIP", 149.99, 500]], text: "Prepare-se para uma noite inesquecível de música e emoção! O Show Sertanejo {ano} – Noite de Moda e Viola reúne sertanejo universitário e música raiz em um evento cheio de energia, romantismo e tradição.\nAtrações fictícias confirmadas: Porteira & Luar, Marli do Cerradinho, Nhô Pitanga e convidados especiais.\nÁrea gastronômica com comidas típicas do interior, chopes artesanais e food trucks.\nEspaço de dança, camarotes VIP e área open bar disponível.\nProibida a entrada de menores de 18 anos desacompanhados." },
];

// [organizador, código, tipo, valor]
const coupons = [
  [0, "INFLUENCER10", "percent", 10],
  [1, "PALCO15", "percent", 15],
  [2, "FESTIVAL20", "fixed", 20],
  [3, "BELL50", "fixed", 50],
  [4, "ARTE5", "fixed", 5],
  [5, "CAMPO10", "percent", 10],
].map(([org, codigo, tipo, valor], i) => ({ id: `demo-cupom-${i + 1}`, organizerUid: O[org].uid, codigo, tipo, valor, usos: 0 }));

// [organizador, nome, tipo de comissão, valor]
const promoters = [
  [0, "Joana Exemplo Divulga", "percent", 10],
  [0, "Beto Teste Indica", "fixed", 5],
  [0, "Coletivo Amostra", "tickets", 3],
  [1, "Dora Modelo Agenda", "percent", 8],
  [2, "Nando Fictício Convida", "fixed", 4],
  [4, "Lia Exemplo Mostra", "percent", 7],
].map(([org, name, commissionType, commissionValue], i) => add("promoters", `demo-promoter-${i + 1}`, {
  organizerUid: O[org].uid,
  name,
  email: `${slug(name)}@example.com`,
  commissionType,
  commissionValue,
  linkCode: `promo_demo_${i + 1}`,
  createdAt: ts(at(-145 + i, 11, 20)),
}));

const tickets = [];
const toCents = (value) => Math.round(value * 100);

/** Mesma conta de src/lib/pricing.ts: desconto sobre o subtotal, em centavos. */
function discountCents(coupon, subtotal) {
  if (!coupon) return 0;
  const value = coupon.tipo === "percent" ? Math.round((subtotal * coupon.valor) / 100) : toCents(coupon.valor);
  return Math.min(value, subtotal);
}

const events = eventPlans.map((plan, index) => {
  const id = `demo-evento-${pad(index + 1)}`;
  const organizer = O[plan.org];
  const past = plan.day < 0;
  // Os passados são mais antigos que todos os futuros: a home mostra os 8 criados por último.
  const createdDay = past ? plan.day - 62 : -58 + Math.round(index * 2.5);
  const date = dateString(plan.day);
  const withYear = (text) => text.replaceAll("{ano}", date.slice(0, 4));
  const types = plan.types.map(([label, price, stock], i) => ({ id: i === 0 ? "default" : `tipo-${i + 1}`, label, price, tickets: stock }));
  const capacity = types.reduce((sum, t) => sum + t.tickets, 0);
  const remaining = () => types.reduce((sum, t) => sum + t.tickets, 0);
  const ownPromoters = promoters.filter((p) => p.organizerUid === organizer.uid);
  const ownCoupon = coupons.find((c) => c.organizerUid === organizer.uid);

  let buyers = [];
  for (let n = 0, left = plan.sold; left > 0; n++) {
    if (buyers.length === 0) buyers = customers.slice(1).map((c) => [random(), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
    let buyer = n === 0 && plan.customer ? customers[0] : buyers.pop();
    const open = types.filter((t) => t.tickets > 0);
    const type = random() < 0.6 ? open[0] : pick(open);
    const quantity = Math.min(left, type.tickets, pick([1, 1, 1, 2, 2, 3]));
    type.tickets -= quantity;
    left -= quantity;

    const coupon = n < (plan.coupon ?? 0) ? ownCoupon : null;
    if (coupon) coupon.usos++;
    const unitPrice = toCents(type.price);
    const discount = discountCents(coupon, unitPrice * quantity);
    const promoter = ownPromoters.length && random() < 0.3 ? pick(ownPromoters) : null;

    // Vendas espalhadas entre a abertura e o evento (ou hoje), com mais peso no fim.
    const lastDay = Math.min(plan.day, 0) - 1;
    const saleDay = createdDay + 1 + Math.floor((lastDay - createdDay) * Math.pow(random(), 0.7));
    const createdAt = at(Math.min(saleDay, lastDay), int(8, 22), int(0, 59));

    const checkinRoll = random();
    const minutesAgo = int(6, 170);
    const checkinHour = [int(17, 19), int(0, 59)];
    const checkedIn = past ? checkinRoll < 0.88 : plan.day === 0 && checkinRoll < 0.5;
    const checkedInAt = past ? at(plan.day, ...checkinHour) : NOW - minutesAgo * MINUTE;

    const number = tickets.length + 1;
    const paymentIntentId = `demo_${number}`;
    if (buyer.status === "guest") buyer = add("users", `demo-convidado-${number}`, { ...buyer, createdAt: ts(createdAt) });
    tickets.push(add("tickets", paymentIntentId, {
      userUid: buyer.id,
      eventId: id,
      organizerUid: organizer.uid,
      quantity,
      price: (unitPrice * quantity - discount) / 100,
      unitPrice: unitPrice / 100,
      discount: discount / 100,
      code: uuid(),
      paymentIntentId,
      ticketTypeId: type.id,
      ticketType: type.label,
      status: checkedIn ? "validado" : "ativo",
      createdAt: ts(createdAt),
      buyerName: buyer.name,
      buyerEmail: buyer.email,
      buyerCpf: null,
      promoterLinkCode: promoter?.linkCode ?? null,
      ...(checkedIn && { checkedIn: true, checkedInAt: ts(checkedInAt), checkedInBy: organizer.uid }),
    }));
  }

  const event = add("events", id, {
    organizerUid: organizer.uid,
    organizerName: organizer.name,
    eventName: withYear(plan.name),
    location: plan.place,
    ...(plan.geo && { latitude: plan.geo[0], longitude: plan.geo[1] }),
    price: plan.types[0][1],
    date,
    tickets: remaining(),
    ticketTypes: types,
    category: plan.cats[0],
    categories: plan.cats,
    description: `${withYear(plan.text)}\n\nEvento de demonstração.`,
    instructions: plan.info ?? DEFAULT_INFO,
    capacity,
    imageUrl: plan.photo ? `https://images.unsplash.com/photo-${plan.photo}?auto=format&fit=crop&w=1600&h=900&q=80` : `${CLOUDINARY}/${plan.image}`,
    feePercent: plan.fee,
    ageRating: plan.rating ?? "L",
    ...(plan.reason && { ageRatingReason: plan.reason }),
    active: true,
    draft: false,
    createdAt: ts(at(createdDay, 7, 30)),
  });
  return { ...event, day: plan.day };
});

for (const { id, ...coupon } of coupons) add("cupons", id, { ...coupon, createdAt: ts(at(-150, 10, 40)) });

// Avaliações e NPS: só de quem entrou em evento passado, uma por pessoa e evento.
const COMMENTS = {
  5: ["Organização impecável, entrada rápida pelo QR Code.", "Superou o que eu esperava. Já quero a próxima edição.", "Equipe atenciosa e espaço muito agradável.", null],
  4: ["Muito bom, só faltaram mais lugares para sentar.", "Gostei bastante. O som podia estar um pouco mais alto.", null],
  3: ["Foi legal, mas começou com quarenta minutos de atraso.", "Conteúdo bom, espaço apertado para o tanto de gente."],
};
const reviewed = new Set();
let feedbackCount = 0;
for (const event of events.filter((e) => e.day < 0)) {
  for (const ticket of tickets.filter((t) => t.eventId === event.id && t.checkedIn)) {
    const buyer = customers.find((c) => c.id === ticket.userUid); // convidado não tem login, então não avalia
    if (!buyer) continue;
    const rating = pick([5, 5, 5, 5, 4, 4, 4, 3]);
    const comment = pick(COMMENTS[rating]);
    const npsScore = rating === 5 ? int(9, 10) : rating === 4 ? int(7, 9) : int(4, 7);
    const [reviews, answers] = [random() < 0.7, random() < 0.75];
    const createdAt = ts(at(event.day + int(1, 3), int(9, 21), int(0, 59)));
    const key = `${event.id}-${buyer.id}`;
    if (reviewed.has(key)) continue;
    reviewed.add(key);
    if (reviews) {
      add("reviews", `demo-review-${pad(reviewed.size)}`, {
        eventId: event.id,
        eventName: event.eventName,
        organizerUid: event.organizerUid,
        userUid: buyer.id,
        rating,
        comment,
        createdAt,
      });
    }
    if (answers) {
      add("feedback", `demo-feedback-${pad(++feedbackCount)}`, {
        eventId: event.id,
        ticketId: ticket.id,
        userUid: buyer.id,
        npsScore,
        rating,
        feedback: comment,
        createdAt,
      });
    }
  }
}

// Check-ins recusados. Os de hoje aparecem no painel de segurança, que olha as últimas 24 horas.
const eventOn = (day) => events.find((e) => e.day === day);
const usedTicket = (event) => tickets.find((t) => t.eventId === event.id && t.checkedIn);
const todayEvent = eventOn(0);
const pastEvent = eventOn(-12);
const used = usedTicket(todayEvent);
const attempts = [
  ...[4, 3, 2, 1].map((minutes) => [todayEvent, used?.code ?? "DEMO-REPETIDO", used ? "ALREADY_CHECKED_IN" : "NOT_FOUND", NOW - minutes * MINUTE]),
  [todayEvent, usedTicket(pastEvent).code, "WRONG_EVENT", NOW - 55 * MINUTE],
  [todayEvent, "DEMO-CODIGO-INEXISTENTE", "NOT_FOUND", NOW - 95 * MINUTE],
  [pastEvent, usedTicket(pastEvent).code, "ALREADY_CHECKED_IN", at(-12, 20, 12)],
  [pastEvent, "DEMO-QR-ILEGIVEL", "NOT_FOUND", at(-12, 20, 31)],
  [pastEvent, tickets.find((t) => t.organizerUid !== pastEvent.organizerUid).code, "UNAUTHORIZED", at(-12, 20, 47)],
  [eventOn(-24), "DEMO-CODIGO-ANTIGO", "NOT_FOUND", at(-24, 20, 5)],
];
attempts.forEach(([event, ticketCode, errorCode, time], i) => add("validationAttempts", `demo-tentativa-${pad(i + 1)}`, {
  ticketCode,
  organizerUid: event.organizerUid,
  eventId: event.id,
  status: "failed",
  errorCode,
  ipAddress: `192.0.2.${10 + i}`, // faixa reservada para documentação
  timestamp: ts(time),
}));

const upcoming = events.filter((e) => e.day > 0);
customers.filter((c) => c.status === "member").forEach((customer, i) => {
  const amount = i === 0 ? 4 : int(0, 2);
  const start = int(0, upcoming.length - 1);
  for (let n = 0; n < amount; n++) {
    const event = upcoming[(start + n * 3) % upcoming.length];
    add("favorites", `${customer.id}_${event.id}`, {
      userId: customer.id,
      eventId: event.id,
      eventName: event.eventName,
      createdAt: ts(at(-int(1, 9), int(9, 22), int(0, 59))),
      userEmail: customer.email,
    });
  }
});

// ---------------------------------------------------------------- execução

const accounts = [
  { ...ORGANIZER, displayName: organizers[0].name, password: passwords.organizer },
  { ...CUSTOMER, displayName: people[0][0], password: passwords.customer },
];

async function findAccount(auth, lookup) {
  try {
    return await lookup(auth);
  } catch (error) {
    if (error.code === "auth/user-not-found") return null;
    throw error;
  }
}

/** Confere as duas contas antes de qualquer escrita, para nunca tomar a conta de outra pessoa. */
async function checkAccounts(auth) {
  const existing = new Map();
  for (const { uid, email } of accounts) {
    const byUid = await findAccount(auth, (a) => a.getUser(uid));
    const byEmail = await findAccount(auth, (a) => a.getUserByEmail(email));
    if ((byUid && byUid.email !== email) || (byEmail && byEmail.uid !== uid)) {
      fail(`já existe no Auth uma conta diferente usando ${email} ou o UID ${uid}. Nada foi alterado.`);
    }
    if (byUid) existing.set(uid, byUid);
  }
  return existing;
}

async function assertOnlyDemoData(db) {
  for (const name of ["users", "events"]) {
    const snap = await db.collection(name).select("demo").get();
    const foreign = snap.docs.filter((doc) => doc.get("demo") !== true).length;
    if (foreign) fail(`o projeto tem ${foreign} documento(s) em "${name}" sem demo: true. Nada foi alterado.`);
  }
}

async function commitInBatches(db, items, apply) {
  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const batch = db.batch();
    items.slice(i, i + BATCH_SIZE).forEach((item) => apply(batch, item));
    await batch.commit();
  }
}

async function clean(db, auth, existing) {
  for (const name of COLLECTIONS) {
    const snap = await db.collection(name).where("demo", "==", true).get();
    await commitInBatches(db, snap.docs, (batch, doc) => batch.delete(doc.ref));
    console.log(`  ${name}: ${snap.size} apagado(s)`);
  }
  for (const uid of existing.keys()) await auth.deleteUser(uid);
  console.log(`  contas de acesso: ${existing.size} apagada(s)`);
}

async function write(db, auth, existing) {
  for (const { uid, ...profile } of accounts) {
    if (existing.has(uid)) await auth.updateUser(uid, profile);
    else await auth.createUser({ uid, ...profile });
  }
  await commitInBatches(db, docs, (batch, [collection, id, data]) => batch.set(db.collection(collection).doc(id), data));
  for (const name of COLLECTIONS) console.log(`  ${name}: ${docs.filter(([collection]) => collection === name).length}`);
  console.log(`  contas de acesso: ${ORGANIZER.email} (organizador) e ${CUSTOMER.email} (cliente)`);
}

const app = initializeApp(onEmulator ? { projectId } : { projectId, credential: applicationDefault() });
const db = getFirestore(app);
const auth = getAuth(app);

try {
  console.log(`${options.clean ? "Limpando" : "Gravando"} em ${projectId}${onEmulator ? " (emulador)" : ""}...`);
  if (!onEmulator) await assertOnlyDemoData(db);
  const existing = await checkAccounts(auth);
  await (options.clean ? clean : write)(db, auth, existing);
  console.log("Pronto.");
} catch (error) {
  const hints = {
    5: "o banco Firestore ainda não foi criado neste projeto",
    7: "a conta de serviço não tem permissão no Firestore, ou a API está desativada",
    "auth/configuration-not-found": "ative o Authentication (login por e-mail e senha) no console do Firebase",
  };
  fail(hints[error.code] ?? `${error.code ?? error.name}: ${error.message}`);
}
