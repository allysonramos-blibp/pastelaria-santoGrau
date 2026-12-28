import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import pg from 'pg';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const storageDir = path.join(__dirname, 'storage');
const dbFile = path.join(storageDir, 'database.json');

const DATABASE_URL = process.env.DATABASE_URL || '';
const JWT_SECRET =
  process.env.JWT_SECRET ||
  crypto.createHash('sha256').update(`um-minuto-pedagogico:${__dirname}`).digest('hex');

const DEFAULT_ADMIN_PASS = process.env.ADMIN_DEFAULT_PASSWORD || '123';
const DEFAULT_MANAGER_PASS = process.env.MANAGER_DEFAULT_PASSWORD || '2308';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password, stored) {
  const candidate = String(password || '').trim();
  const saved = String(stored || '');
  if (!candidate || !saved) return false;

  if (saved.startsWith('scrypt:')) {
    const [, salt, hashHex] = saved.split(':');
    if (!salt || !hashHex) return false;
    const derived = crypto.scryptSync(candidate, salt, 64);
    const expected = Buffer.from(hashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }

  return candidate === saved;
}

let pgPool = null;
let pgInitialized = false;

if (DATABASE_URL) {
  try {
    pgPool = new Pool({
      connectionString: DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 5000,
    });
    pgPool
      .query(`
        CREATE TABLE IF NOT EXISTS um_minuto_store (
          id VARCHAR(50) PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `)
      .then(async () => {
        pgInitialized = true;
        const res = await pgPool.query('SELECT data FROM um_minuto_store WHERE id = $1', ['catalog']);
        if (res.rowCount === 0) {
          const initial = readDb();
          await pgPool.query(
            'INSERT INTO um_minuto_store (id, data) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING',
            ['catalog', initial]
          );
        } else if (res.rows[0]?.data) {
          ensureDb();
          fs.writeFileSync(dbFile, JSON.stringify(res.rows[0].data, null, 2), 'utf-8');
        }
      })
      .catch((err) => {
        console.warn('PostgreSQL indisponível. Usando banco servidor JSON:', err.message);
        pgInitialized = false;
      });
  } catch (err) {
    console.warn('Falha ao inicializar pool Postgres:', err.message);
  }
}

const DEFAULT_SETTINGS = {
  storeName: 'Um Minuto',
  slogan: 'Ideias que ensinam, inspiram e transformam.',
  subtitle: 'Recursos Pedagógicos em PDF prontos para imprimir',
  instagramHandle: '@umminuto.pedagogico',
  instagramUrl: 'https://instagram.com/umminuto.pedagogico',
  whatsappNumber: '5511999998888',
  supportEmail: 'contato@umminutopedagogico.com.br',
  pixKey: '11999998888',
  pixKeyType: 'telefone',
  city: 'SAO PAULO',
  aboutText:
    'O Um Minuto nasceu para apoiar professoras, pedagogas e famílias com materiais criativos, inclusivos e práticos. Aqui você encontra recursos em PDF de Educação Infantil, Educação Especial, Projetos, Dicas para Professoras, Motivação, Humor e Oração — tudo com download imediato e feito com carinho.',
  clubMonthlyPrice: 24.9,
  clubAnnualPrice: 199.0,
  announcementText: '10% de desconto na primeira compra! Use o cupom: minhaprimeiracompra',
  orderBumpProductId: 'prod-planejamento-fund',
  orderBumpDiscountPercent: 20,
};

const DEFAULT_COUPONS = [
  {
    id: 'cpn-primeira',
    code: 'minhaprimeiracompra',
    discountPercent: 10,
    active: true,
    minOrder: 0,
    description: '10% de desconto na sua primeira compra!',
  },
  {
    id: 'cpn-prof15',
    code: 'profa15',
    discountPercent: 15,
    active: true,
    minOrder: 25,
    description: '15% de desconto em pedidos acima de R$ 25,00',
  },
];

const DEFAULT_PRODUCTS = [
  {
    id: 'prod-cenario-circo',
    name: 'Cenário ABC – Tema Circo',
    slug: 'cenario-abc-tema-circo',
    category: 'projetos',
    price: 8.9,
    originalPrice: 14.9,
    isFree: false,
    isNew: true,
    available: true,
    shortDescription: 'Painel ampliado colorido com cortinas, estrelas e personagens circenses para formatura ABC.',
    fullDescription:
      'Olá Prô! Deixe a festa de formatura do ABC ainda mais mágica e inesquecível com nosso cenário temático completo pronto para imprimir em folhas A4 e montar facilmente.',
    contents: [
      'Painel já ampliado dividido em folhas A4',
      'Letreiro Formatura ABC decorado',
      'Personagens circenses em alta resolução',
      'Estrelas e bandeirolas para recorte',
      'Guia rápido de montagem e impressão',
    ],
    pagesCount: 28,
    ageRange: '4 a 7 anos',
    format: 'PDF Alta Resolução (A4)',
    bnccCodes: ['EI03TS02', 'EI03CG05'],
    fileName: 'Um-Minuto-Cenario-ABC-Circo.pdf',
    themeColor: '#ef4444',
    coverVariant: 'circo',
    createdAt: '2026-12-20T10:00:00.000Z',
  },
  {
    id: 'prod-cenario-formatura',
    name: 'Cenário Formatura Noite Estrelada',
    slug: 'cenario-formatura-noite-estrelada',
    category: 'projetos',
    price: 8.9,
    isFree: false,
    isNew: true,
    available: true,
    shortDescription: 'Painel azul estrelado com lua, nuvens e formandos fofos para fotos incríveis.',
    fullDescription:
      'Um cenário encantador em tons de azul e dourado para celebrar a conquista dos pequenos na Educação Infantil. Perfeito para fundo fotográfico e decoração de sala.',
    contents: [
      'Painel ampliado em PDF (24 páginas A4)',
      'Faixa Formatura dourada com chapéu',
      'Lua e estrelinhas sorridentes para recorte',
      'Plaquinhas divertidas para fotos',
      'Versão em moldura vertical e horizontal',
    ],
    pagesCount: 24,
    ageRange: '4 a 7 anos',
    format: 'PDF Alta Resolução (A4)',
    bnccCodes: ['EI03EO03', 'EI03TS02'],
    fileName: 'Um-Minuto-Cenario-Formatura.pdf',
    themeColor: '#2563eb',
    coverVariant: 'formatura',
    createdAt: '2026-12-19T10:00:00.000Z',
  },
  {
    id: 'prod-kit-alimentacao',
    name: 'Kit Alimentação Saudável 2',
    slug: 'kit-alimentacao-saudavel-2',
    category: 'educacao_infantil',
    price: 8.0,
    isFree: false,
    isNew: true,
    available: true,
    shortDescription: 'Painel ampliado, caixinhas interativas, coroas, livrinhos, jogo da memória e atividades.',
    fullDescription:
      'Olá Prô! Precisa trabalhar alimentação saudável com seus pequenos? Temos a solução completa e lúdica para transformar sua aula em um momento saboroso de aprendizagem!',
    contents: [
      'Painel já ampliado',
      'Caixinhas interativas para alimentos saudáveis e não saudáveis',
      'Coroas coloridas e para colorir',
      'Livrinho para colorir frutas',
      'Livrinho para colorir legumes',
      'Jogo da memória colorido e para colorir',
      'Moldura para foto',
      '5 atividades de folhinha prontas',
    ],
    pagesCount: 36,
    ageRange: '3 a 7 anos',
    format: 'PDF Alta Resolução (A4)',
    bnccCodes: ['EI02CG04', 'EI03CG04', 'EF01CI01'],
    fileName: 'Um-Minuto-Kit-Alimentacao-Saudavel-2.pdf',
    themeColor: '#16a34a',
    coverVariant: 'alimentacao',
    createdAt: '2026-12-18T10:00:00.000Z',
  },
  {
    id: 'prod-roleta-silabica',
    name: 'Roleta Silábica "Sílabas Simples"',
    slug: 'roleta-silabica-silabas-simples',
    category: 'pedagogicos',
    price: 9.0,
    isFree: false,
    isNew: true,
    available: true,
    shortDescription: 'Recurso lúdico giratório com famílias silábicas simples para alfabetização interativa.',
    fullDescription:
      'Desenvolva consciência fonológica, leitura e escrita de forma leve e divertida! Basta imprimir em papel firme, recortar e prender o ponteiro com bailarina.',
    contents: [
      'Roletas de todas as sílabas simples (B ao Z)',
      'Fichas ilustradas de apoio para leitura',
      'Quadro de registro de palavras formadas',
      'Versão colorida e versão para colorir',
      'Dicas de uso em sala e reforço escolar',
    ],
    pagesCount: 22,
    ageRange: '5 a 8 anos',
    format: 'PDF Alta Resolução (A4)',
    bnccCodes: ['EF01LP06', 'EF01LP08'],
    fileName: 'Um-Minuto-Roleta-Silabica.pdf',
    themeColor: '#6d28d9',
    coverVariant: 'roleta',
    createdAt: '2026-12-17T10:00:00.000Z',
  },
  {
    id: 'prod-niveis-voz',
    name: 'Níveis de Voz para Sala de Aula',
    slug: 'niveis-de-voz',
    category: 'dicas',
    price: 7.0,
    isFree: false,
    isNew: false,
    available: true,
    shortDescription: 'Cartaz interativo com termômetro de 0 a 5 para combinar o volume da voz com a turma.',
    fullDescription:
      'Ajude seus alunos a entenderem o tom de voz ideal para cada momento da aula: Modo Silêncio, Sussurro, Dupla, Grupo, Repórter e Rock Star!',
    contents: [
      'Painel termômetro vertical colorido',
      'Seta indicadora para prender com pregador ou velcro',
      '6 níveis ilustrados com personagens divertidos',
      'Versão compacta para mesa do professor',
    ],
    pagesCount: 8,
    ageRange: '4 a 10 anos',
    format: 'PDF Alta Resolução (A4)',
    bnccCodes: ['EI03EO04', 'EF15LP09'],
    fileName: 'Um-Minuto-Niveis-de-Voz.pdf',
    themeColor: '#0d9488',
    coverVariant: 'voz',
    createdAt: '2026-12-16T10:00:00.000Z',
  },
  {
    id: 'prod-dado-emocoes',
    name: 'Kit Dado das Emoções',
    slug: 'kit-dado-das-emocoes',
    category: 'educacao_especial',
    price: 7.0,
    isFree: false,
    isNew: false,
    available: true,
    shortDescription: 'Dado montável com expressões, rostinhos para desenhar e plano de aula socioemocional.',
    fullDescription:
      'Recurso maravilhoso para trabalhar Educação Especial, TEA e competências socioemocionais. Ajuda a criança a identificar, nomear e expressar sentimentos.',
    contents: [
      'Dado gigante das emoções pronto para montar',
      'Fichas de rostinhos (menina e menino) para completar',
      'Mini plano de aula pronto com BNCC',
      'Cartões de comunicação visual alternativa',
    ],
    pagesCount: 16,
    ageRange: '3 a 9 anos',
    format: 'PDF Alta Resolução (A4)',
    bnccCodes: ['EI03EO01', 'EI03EO05'],
    fileName: 'Um-Minuto-Kit-Dado-das-Emocoes.pdf',
    themeColor: '#f59e0b',
    coverVariant: 'emocoes',
    createdAt: '2026-12-15T10:00:00.000Z',
  },
  {
    id: 'prod-pescaria-saber',
    name: 'Pescaria do Saber',
    slug: 'pescaria-do-saber',
    category: 'pedagogicos',
    price: 9.9,
    isFree: false,
    isNew: false,
    available: true,
    shortDescription: 'Jogo interativo de pescaria com peixinhos do alfabeto, sílabas e números.',
    fullDescription:
      'Transforme a revisão de leitura e matemática em pura diversão! Inclui caixinhas organizadoras e peixinhos prontos para colar clipes e pescar.',
    contents: [
      '3 caixinhas temáticas (Alfabeto, Sílabas e Números)',
      'Peixinhos coloridos com letras, sílabas e numerais',
      'Letreiro "Pescaria do Saber"',
      'Instruções para confeccionar a varinha',
    ],
    pagesCount: 30,
    ageRange: '4 a 8 anos',
    format: 'PDF Alta Resolução (A4)',
    bnccCodes: ['EF01MA01', 'EF01LP04'],
    fileName: 'Um-Minuto-Pescaria-do-Saber.pdf',
    themeColor: '#0284c7',
    coverVariant: 'pescaria',
    createdAt: '2026-12-14T10:00:00.000Z',
  },
  {
    id: 'prod-sala-espaco',
    name: 'Kit Sala Viajando pelo Espaço',
    slug: 'kit-sala-viajando-pelo-espaco',
    category: 'educacao_infantil',
    price: 20.0,
    isFree: false,
    isNew: false,
    available: true,
    shortDescription: 'Decoração completa de sala: calendário, alfabeto, numerais, ajudante do dia e clima.',
    fullDescription:
      'Um kit completo para deixar sua sala de aula encantadora o ano inteiro! Tema espacial unissex, colorido e com leitura nítida para as crianças.',
    contents: [
      'Alfabeto de parede completo em bastão',
      'Numerais de 0 a 10 com quantidades',
      'Calendário interativo completo',
      'Placa "Como está o tempo hoje?"',
      'Ajudante do Dia e Quantos Somos',
      'Combinados da turma ilustrados',
    ],
    pagesCount: 64,
    ageRange: '3 a 8 anos',
    format: 'PDF Alta Resolução (A4)',
    bnccCodes: ['EI03ET07', 'EF01LP10'],
    fileName: 'Um-Minuto-Kit-Sala-Espaco.pdf',
    themeColor: '#7c3aed',
    coverVariant: 'espaco',
    createdAt: '2026-12-13T10:00:00.000Z',
  },
  {
    id: 'prod-super-combo-alfabetizacao',
    name: 'Super Combo Alfabetização',
    slug: 'super-combo-alfabetizacao',
    category: 'pedagogicos',
    price: 37.0,
    originalPrice: 149.0,
    isFree: false,
    isNew: false,
    available: true,
    shortDescription: 'Mais de 18 recursos e apostilas completas de fluência leitora, sílabas e consciência fonológica.',
    fullDescription:
      'O combo mais amado pelas professoras alfabetizadoras! Reúne jogos, bingos, textos fatiados, apostilas de sílabas simples e complexas e bônus exclusivos.',
    contents: [
      'Fluência leitora e consciência fonológica',
      'Textos fatiados e Bingo das letras',
      'Alfabeto ilustrado, fônico e tracejado',
      'Dominó alfabético e Loto leitura',
      'Quebra-cabeça alfabético e Encontre as sílabas',
      'Apostilas: sílabas simples, complexas e cursiva',
      'Brindes exclusivos inclusos',
    ],
    pagesCount: 190,
    ageRange: '5 a 8 anos',
    format: 'Pacote PDF (A4)',
    bnccCodes: ['EF01LP05', 'EF01LP06', 'EF01LP08', 'EF02LP02'],
    fileName: 'Um-Minuto-Super-Combo-Alfabetizacao.pdf',
    themeColor: '#ec4899',
    coverVariant: 'combo',
    createdAt: '2026-12-12T10:00:00.000Z',
  },
  {
    id: 'prod-planejamento-fund',
    name: 'Planejamento Anual Educação Fundamental',
    slug: 'planejamento-anual-educacao-fundamental',
    category: 'dicas',
    price: 37.6,
    originalPrice: 97.0,
    isFree: false,
    isNew: false,
    isOrderBump: true,
    available: true,
    shortDescription: 'Planejamento anual preenchido + fichas editáveis alinhadas à BNCC e PDI incluso.',
    fullDescription:
      'Economize horas de planejamento! Material completo e estruturado com todas as disciplinas, avaliação diagnóstica, relatórios e PDI para Educação Especial.',
    contents: [
      'Planejamento anual preenchido e editável',
      'Planejamento de todas as disciplinas',
      'Sugestões de conteúdo anual alinhado à BNCC',
      'Planejamento anual PDI – Educação Fundamental',
      'Fichas iniciais de avaliação diagnóstica e relatórios',
      'Bônus: checklists semanais de organização',
    ],
    pagesCount: 145,
    ageRange: 'Séries Iniciais',
    format: 'PDF + Modelo Editável',
    bnccCodes: ['EF15LP01', 'EF01MA01', 'EF02CI01'],
    fileName: 'Um-Minuto-Planejamento-Anual.pdf',
    themeColor: '#9333ea',
    coverVariant: 'planejamento',
    createdAt: '2026-12-11T10:00:00.000Z',
  },
  {
    id: 'prod-gratis-oracao-diaria',
    name: 'Cartões de Oração & Motivação para Professoras',
    slug: 'cartoes-oracao-motivacao-professoras',
    category: 'oracao',
    price: 0,
    isFree: true,
    isNew: true,
    available: true,
    shortDescription: 'Material gratuito! 20 cartões diários de fé, ânimo, gratidão e leveza para o seu dia.',
    fullDescription:
      'Um presente do Um Minuto para o seu coração, Prô! Imprima, recorte e deixe na sua bolsa ou mesa da sala para começar cada aula com propósito e paz.',
    contents: [
      '10 cartões de Oração antes da aula',
      '10 cartões de Motivação e encorajamento',
      'Marcador de página especial "Você faz a diferença"',
      'Envelope decorado para guardar os cartões',
    ],
    pagesCount: 6,
    ageRange: 'Professoras',
    format: 'PDF Gratuito (A4)',
    fileName: 'Um-Minuto-GRATIS-Oracao-e-Motivacao.pdf',
    themeColor: '#d97706',
    coverVariant: 'oracao',
    createdAt: '2026-12-10T10:00:00.000Z',
  },
  {
    id: 'prod-gratis-humor-sala',
    name: 'Plaquinhas de Humor & Dinâmica Quebra-Gelo',
    slug: 'plaquinhas-humor-quebra-gelo',
    category: 'humor',
    price: 0,
    isFree: true,
    isNew: false,
    available: true,
    shortDescription: 'Arquivo grátis para descontrair reuniões de pais, acolhimento e dia das professoras.',
    fullDescription:
      'Rir também ensina e acolhe! Baixe gratuitamente nosso kit de plaquinhas leves e divertidas para fotos de equipe pedagógica e momentos de acolhimento.',
    contents: [
      '8 plaquinhas divertidas de rotina escolar',
      'Cartão "Sobrevivi à segunda-feira com café"',
      'Moldura de foto para equipe docente',
    ],
    pagesCount: 5,
    ageRange: 'Equipe Docente',
    format: 'PDF Gratuito (A4)',
    fileName: 'Um-Minuto-GRATIS-Humor-Pedagogico.pdf',
    themeColor: '#14b8a6',
    coverVariant: 'humor',
    createdAt: '2026-12-09T10:00:00.000Z',
  },
];

const DEFAULT_TESTIMONIALS = [
  {
    id: 'test-1',
    name: 'Prô Camila Ferreira',
    role: 'Educação Infantil · MG',
    incoming: 'Ameiii o material! Já imprimi e as crianças ficaram encantadas 😍',
    reply: 'Obaaa! Fico muito feliz, aproveite seu Kit com a turminha ✨',
    time: '20:43',
  },
  {
    id: 'test-2',
    name: 'Prô Renata Oliveira',
    role: '1º Ano Fundamental · SP',
    incoming: 'A Roleta Silábica salvou minha semana de revisão. Muito prática e linda!',
    reply: 'Que alegria ler isso, Prô! Qualquer dúvida pode me chamar aqui 💕',
    time: '19:15',
  },
  {
    id: 'test-3',
    name: 'Prô Juliana Mendes',
    role: 'Educação Especial / AEE · BA',
    incoming: 'Comprei pelo PIX e baixei na mesma hora. O Dado das Emoções é maravilhoso!',
    reply: 'Gratidão pelo carinho, Ju! Feito com muito amor para a inclusão 🧩❤️',
    time: '14:28',
  },
  {
    id: 'test-4',
    name: 'Prô Débora Santos',
    role: 'Coordenadora · PR',
    incoming: 'Assinei o Clube Um Minuto e foi o melhor investimento do ano para minha escola!',
    reply: 'Seja muito bem-vinda à família Um Minuto! Toda semana tem novidade 🎉',
    time: '11:09',
  },
];

function getDefaultUsers() {
  return [
    {
      id: 'usr-admin-allyson',
      name: 'Allyson (ADM)',
      username: 'admin',
      email: 'admin@umminuto.com',
      password: hashPassword(DEFAULT_ADMIN_PASS),
      role: 'ADMIN',
      createdAt: '2026-10-15T21:14:32.103Z',
    },
    {
      id: 'usr-alessandra-ramos',
      name: 'Alessandra Ramos',
      username: 'alessandraramos',
      email: 'alessandra@umminuto.com',
      password: hashPassword(DEFAULT_MANAGER_PASS),
      role: 'GERENTE',
      createdAt: '2026-10-15T23:06:56.205Z',
    },
  ];
}

function getInitialSeedData() {
  return {
    products: [...DEFAULT_PRODUCTS],
    deletedProductIds: [],
    coupons: [...DEFAULT_COUPONS],
    orders: [
      {
        id: 'ord-demo-1001',
        orderNumber: 1001,
        customerFirstName: 'Mariana',
        customerLastName: 'Souza',
        customerEmail: 'mariana.profa@exemplo.com',
        customerWhatsapp: '11988887777',
        items: [
          {
            id: 'ci-demo-1',
            productId: 'prod-roleta-silabica',
            name: 'Roleta Silábica "Sílabas Simples"',
            price: 9.0,
            quantity: 1,
            totalPrice: 9.0,
            fileName: 'Um-Minuto-Roleta-Silabica.pdf',
          },
          {
            id: 'ci-demo-2',
            productId: 'prod-kit-alimentacao',
            name: 'Kit Alimentação Saudável 2',
            price: 8.0,
            quantity: 1,
            totalPrice: 8.0,
            fileName: 'Um-Minuto-Kit-Alimentacao-Saudavel-2.pdf',
          },
        ],
        subtotal: 17.0,
        discount: 1.7,
        couponCode: 'minhaprimeiracompra',
        total: 15.3,
        paymentMethod: 'pix',
        status: 'pago',
        downloadUnlocked: true,
        createdAt: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
      },
    ],
    customers: [],
    messages: [],
    testimonials: [...DEFAULT_TESTIMONIALS],
    settings: { ...DEFAULT_SETTINGS },
    users: getDefaultUsers(),
  };
}

function ensureDb() {
  if (!fs.existsSync(storageDir)) {
    fs.mkdirSync(storageDir, { recursive: true });
  }
  if (!fs.existsSync(dbFile)) {
    fs.writeFileSync(dbFile, JSON.stringify(getInitialSeedData(), null, 2), 'utf-8');
  }
}

export function readDb() {
  ensureDb();
  try {
    const raw = fs.readFileSync(dbFile, 'utf-8');
    const data = JSON.parse(raw);

    // If database is still from the legacy pastelaria schema, migrate cleanly
    const looksLegacy =
      Array.isArray(data.extras) ||
      (Array.isArray(data.products) && data.products.some((p) => String(p.id).startsWith('past-')));

    if (looksLegacy) {
      const migrated = getInitialSeedData();
      if (Array.isArray(data.users) && data.users.length > 0) {
        migrated.users = data.users.map((u) => ({
          ...u,
          password: String(u.password || '').startsWith('scrypt:')
            ? u.password
            : hashPassword(u.password || DEFAULT_ADMIN_PASS),
        }));
      }
      fs.writeFileSync(dbFile, JSON.stringify(migrated, null, 2), 'utf-8');
      return migrated;
    }

    let dirty = false;
    if (!Array.isArray(data.users) || data.users.length === 0) {
      data.users = getDefaultUsers();
      dirty = true;
    }
    if (!Array.isArray(data.products) || data.products.length === 0) {
      data.products = [...DEFAULT_PRODUCTS];
      dirty = true;
    }
    if (!Array.isArray(data.deletedProductIds)) {
      data.deletedProductIds = [];
      dirty = true;
    }
    if (!Array.isArray(data.coupons)) {
      data.coupons = [...DEFAULT_COUPONS];
      dirty = true;
    }
    if (!Array.isArray(data.orders)) {
      data.orders = [];
      dirty = true;
    }
    if (!Array.isArray(data.customers)) {
      data.customers = [];
      dirty = true;
    }
    if (!Array.isArray(data.messages)) {
      data.messages = [];
      dirty = true;
    }
    if (!Array.isArray(data.testimonials) || data.testimonials.length === 0) {
      data.testimonials = [...DEFAULT_TESTIMONIALS];
      dirty = true;
    }
    if (!data.settings || typeof data.settings !== 'object') {
      data.settings = { ...DEFAULT_SETTINGS };
      dirty = true;
    }
    if (dirty) {
      fs.writeFileSync(dbFile, JSON.stringify(data, null, 2), 'utf-8');
    }
    return data;
  } catch (e) {
    console.error('Erro ao ler database.json:', e);
    const fresh = getInitialSeedData();
    fs.writeFileSync(dbFile, JSON.stringify(fresh, null, 2), 'utf-8');
    return fresh;
  }
}

export function writeDb(data) {
  ensureDb();
  fs.writeFileSync(dbFile, JSON.stringify(data, null, 2), 'utf-8');

  if (pgPool && pgInitialized) {
    pgPool
      .query(
        `INSERT INTO um_minuto_store (id, data, updated_at)
         VALUES ('catalog', $1, NOW())
         ON CONFLICT (id) DO UPDATE SET data = $1, updated_at = NOW()`,
        [data]
      )
      .catch((e) => console.warn('Erro ao sincronizar com Postgres:', e.message));
  }
}

export function createAuthToken(user) {
  const payload = {
    sub: user.username || user.email,
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role || 'CUSTOMER',
    isSubscriber: Boolean(user.isSubscriber),
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 14,
  };
  const headerB64 = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${headerB64}.${payloadB64}`)
    .digest('base64url');
  return `${headerB64}.${payloadB64}.${sig}`;
}

export function verifyAuthToken(token) {
  if (!token || typeof token !== 'string') return null;
  const clean = token.replace(/^Bearer\s+/i, '').trim();
  const parts = clean.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${headerB64}.${payloadB64}`)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));
    if (payload.exp && Date.now() / 1000 > payload.exp) return null;
    const db = readDb();

    if (payload.role === 'CUSTOMER') {
      const cust = (db.customers || []).find(
        (c) => c.id === payload.id || c.email.toLowerCase() === String(payload.email || '').toLowerCase()
      );
      if (cust) {
        const { password: _, ...safe } = cust;
        return { ...safe, username: safe.email, role: 'CUSTOMER' };
      }
      return null;
    }

    const found = (db.users || []).find(
      (u) => u.id === payload.id || u.username.toLowerCase() === String(payload.sub || '').toLowerCase()
    );
    if (found) {
      const { password: _, ...safe } = found;
      return safe;
    }
    return null;
  } catch {
    return null;
  }
}

function normalizeText(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^@/, '')
    .replace(/\s+/g, '');
}

export const serverDb = {
  getProducts() {
    const db = readDb();
    const deleted = new Set(db.deletedProductIds || []);
    return (db.products || []).filter((p) => !deleted.has(p.id));
  },

  saveProduct(product) {
    const db = readDb();
    if (!Array.isArray(db.products)) db.products = [];
    if (!Array.isArray(db.deletedProductIds)) db.deletedProductIds = [];

    const id = product.id || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const slug =
      product.slug ||
      String(product.name || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

    const clean = {
      ...product,
      id,
      slug,
      price: Number(product.price) || 0,
      originalPrice: product.originalPrice ? Number(product.originalPrice) : undefined,
      isFree: Boolean(product.isFree) || Number(product.price) === 0,
      available: product.available !== undefined ? Boolean(product.available) : true,
      contents: Array.isArray(product.contents) ? product.contents : [],
      createdAt: product.createdAt || new Date().toISOString(),
    };

    db.deletedProductIds = db.deletedProductIds.filter((d) => d !== id);
    const idx = db.products.findIndex((p) => p.id === id);
    if (idx >= 0) {
      db.products[idx] = { ...db.products[idx], ...clean };
    } else {
      db.products.unshift(clean);
    }
    writeDb(db);
    return clean;
  },

  deleteProduct(id) {
    const db = readDb();
    db.products = (db.products || []).filter((p) => p.id !== id);
    if (!db.deletedProductIds.includes(id)) {
      db.deletedProductIds.push(id);
    }
    writeDb(db);
    return true;
  },

  getCoupons() {
    return readDb().coupons || DEFAULT_COUPONS;
  },

  validateCoupon(code, subtotal = 0) {
    const cleanCode = String(code || '').trim().toLowerCase();
    if (!cleanCode) return { valid: false, error: 'Informe um código de cupom.' };
    const found = (readDb().coupons || []).find(
      (c) => c.active && c.code.toLowerCase() === cleanCode
    );
    if (!found) return { valid: false, error: 'Cupom inválido ou expirado.' };
    if (found.minOrder && subtotal < found.minOrder) {
      return {
        valid: false,
        error: `Este cupom exige pedido mínimo de R$ ${Number(found.minOrder).toFixed(2).replace('.', ',')}.`,
      };
    }
    return { valid: true, coupon: found };
  },

  saveCoupon(coupon) {
    const db = readDb();
    if (!Array.isArray(db.coupons)) db.coupons = [];
    const id = coupon.id || `cpn-${Date.now()}`;
    const clean = {
      id,
      code: String(coupon.code || '').trim().toLowerCase(),
      discountPercent: Math.min(90, Math.max(1, Number(coupon.discountPercent) || 10)),
      active: coupon.active !== undefined ? Boolean(coupon.active) : true,
      minOrder: Number(coupon.minOrder) || 0,
      description: String(coupon.description || '').trim(),
    };
    const idx = db.coupons.findIndex((c) => c.id === id);
    if (idx >= 0) db.coupons[idx] = clean;
    else db.coupons.push(clean);
    writeDb(db);
    return clean;
  },

  deleteCoupon(id) {
    const db = readDb();
    db.coupons = (db.coupons || []).filter((c) => c.id !== id);
    writeDb(db);
    return true;
  },

  getOrders() {
    return readDb().orders || [];
  },

  createOrder(order) {
    const db = readDb();
    if (!Array.isArray(db.orders)) db.orders = [];
    const orderNumber =
      order.orderNumber || (db.orders.length > 0 ? Math.max(...db.orders.map((o) => Number(o.orderNumber) || 1000)) + 1 : 1001);

    const saved = {
      ...order,
      id: order.id || `ord-${Date.now()}`,
      orderNumber,
      status: order.status || 'pago',
      downloadUnlocked: order.status !== 'cancelado',
      createdAt: order.createdAt || new Date().toISOString(),
    };
    db.orders.unshift(saved);

    // If customer provided email + password during checkout, auto-create or update customer account
    let customerAccount = null;
    if (order.customerEmail) {
      const emailLower = String(order.customerEmail).trim().toLowerCase();
      if (!Array.isArray(db.customers)) db.customers = [];
      let existing = db.customers.find((c) => c.email.toLowerCase() === emailLower);
      const purchasedIds = (order.items || []).map((i) => i.productId);

      if (existing) {
        existing.purchasedProductIds = Array.from(
          new Set([...(existing.purchasedProductIds || []), ...purchasedIds])
        );
        if (order.isSubscriptionOrder) {
          existing.isSubscriber = true;
          existing.subscriptionPlan = order.subscriptionPlan || 'mensal';
        }
        customerAccount = existing;
      } else {
        customerAccount = {
          id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: `${order.customerFirstName || ''} ${order.customerLastName || ''}`.trim() || emailLower,
          firstName: order.customerFirstName || '',
          lastName: order.customerLastName || '',
          email: emailLower,
          whatsapp: order.customerWhatsapp || '',
          password: order.customerPassword ? hashPassword(order.customerPassword) : hashPassword(crypto.randomBytes(8).toString('hex')),
          isSubscriber: Boolean(order.isSubscriptionOrder),
          subscriptionPlan: order.subscriptionPlan || null,
          purchasedProductIds: purchasedIds,
          createdAt: new Date().toISOString(),
        };
        db.customers.push(customerAccount);
      }
    }

    writeDb(db);
    const token = customerAccount
      ? createAuthToken({ ...customerAccount, username: customerAccount.email, role: 'CUSTOMER' })
      : null;
    const safeCustomer = customerAccount
      ? (() => {
          const { password: _, ...s } = customerAccount;
          return { ...s, username: s.email, role: 'CUSTOMER' };
        })()
      : null;

    return { order: saved, customer: safeCustomer, token };
  },

  updateOrderStatus(id, status) {
    const db = readDb();
    const ord = (db.orders || []).find((o) => o.id === id);
    if (!ord) return null;
    ord.status = status;
    ord.downloadUnlocked = status === 'pago';
    writeDb(db);
    return ord;
  },

  registerCustomer({ name, email, whatsapp, password }) {
    const db = readDb();
    const emailLower = String(email || '').trim().toLowerCase();
    if (!emailLower || !password || String(password).length < 4) {
      return { error: 'Informe um e-mail válido e uma senha com pelo menos 4 caracteres.' };
    }
    if (!Array.isArray(db.customers)) db.customers = [];
    const exists = db.customers.find((c) => c.email.toLowerCase() === emailLower);
    if (exists) {
      return { error: 'Já existe uma conta cadastrada com este e-mail.' };
    }
    const created = {
      id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: String(name || emailLower.split('@')[0]).trim(),
      email: emailLower,
      whatsapp: String(whatsapp || '').trim(),
      password: hashPassword(password),
      isSubscriber: false,
      subscriptionPlan: null,
      purchasedProductIds: [],
      createdAt: new Date().toISOString(),
    };
    db.customers.push(created);
    writeDb(db);
    const { password: _, ...safe } = created;
    return { user: { ...safe, username: safe.email, role: 'CUSTOMER' } };
  },

  activateSubscription(customerId, plan = 'mensal') {
    const db = readDb();
    const cust = (db.customers || []).find((c) => c.id === customerId);
    if (!cust) return null;
    cust.isSubscriber = true;
    cust.subscriptionPlan = plan;
    writeDb(db);
    const { password: _, ...safe } = cust;
    return { ...safe, username: safe.email, role: 'CUSTOMER' };
  },

  getCustomerOrders(email) {
    const target = String(email || '').trim().toLowerCase();
    if (!target) return [];
    return (readDb().orders || []).filter(
      (o) => String(o.customerEmail || '').trim().toLowerCase() === target
    );
  },

  getCustomers() {
    return (readDb().customers || []).map(({ password, ...c }) => c);
  },

  saveMessage(msg) {
    const db = readDb();
    if (!Array.isArray(db.messages)) db.messages = [];
    const created = {
      id: `msg-${Date.now()}`,
      name: String(msg.name || 'Visitante').trim(),
      contact: String(msg.contact || '').trim(),
      text: String(msg.text || '').trim(),
      createdAt: new Date().toISOString(),
    };
    db.messages.unshift(created);
    writeDb(db);
    return created;
  },

  getMessages() {
    return readDb().messages || [];
  },

  getSettings() {
    return readDb().settings || DEFAULT_SETTINGS;
  },

  saveSettings(newSettings) {
    const db = readDb();
    db.settings = { ...(db.settings || DEFAULT_SETTINGS), ...newSettings };
    writeDb(db);
    return db.settings;
  },

  getTestimonials() {
    return readDb().testimonials || DEFAULT_TESTIMONIALS;
  },

  getUsers() {
    return (readDb().users || []).map(({ password, ...u }) => u);
  },

  getUserByCredentials(identifier, password) {
    const db = readDb();
    const rawUser = normalizeText(identifier);
    const rawPass = String(password || '').trim();
    if (!rawUser || !rawPass) return null;

    // 1. Check team users (ADMIN / GERENTE)
    const teamMatch = (db.users || []).find((u) => {
      const uName = normalizeText(u.username);
      const uDisplay = normalizeText(u.name);
      const uEmail = normalizeText(u.email);
      const matched =
        uName === rawUser ||
        uDisplay === rawUser ||
        (uEmail && uEmail === rawUser) ||
        (rawUser === 'alessandra' && uName === 'alessandraramos') ||
        (rawUser === 'allyson' && uName === 'admin');
      return matched && verifyPassword(rawPass, u.password);
    });

    if (teamMatch) {
      const { password: _, ...safe } = teamMatch;
      return safe;
    }

    // 2. Check customer accounts (by email)
    const emailRaw = String(identifier || '').trim().toLowerCase();
    const customerMatch = (db.customers || []).find(
      (c) => c.email.toLowerCase() === emailRaw && verifyPassword(rawPass, c.password)
    );
    if (customerMatch) {
      const { password: _, ...safe } = customerMatch;
      return { ...safe, username: safe.email, role: 'CUSTOMER' };
    }

    return null;
  },

  saveUser(user) {
    const db = readDb();
    if (!Array.isArray(db.users)) db.users = getDefaultUsers();
    const cleanUsername = normalizeText(user.username);
    const idx = db.users.findIndex(
      (u) => u.id === user.id || normalizeText(u.username) === cleanUsername
    );
    if (idx >= 0) {
      db.users[idx] = {
        ...db.users[idx],
        name: user.name ? String(user.name).trim() : db.users[idx].name,
        username: cleanUsername || db.users[idx].username,
        role: user.role || db.users[idx].role,
        password: user.password ? hashPassword(user.password) : db.users[idx].password,
      };
      writeDb(db);
      const { password: _, ...safe } = db.users[idx];
      return safe;
    }
    const created = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: String(user.name || cleanUsername).trim(),
      username: cleanUsername,
      email: user.email || `${cleanUsername}@umminuto.com`,
      password: hashPassword(user.password || '1234'),
      role: user.role || 'GERENTE',
      createdAt: new Date().toISOString(),
    };
    db.users.push(created);
    writeDb(db);
    const { password: _, ...safe } = created;
    return safe;
  },

  deleteUser(id) {
    const db = readDb();
    db.users = (db.users || []).filter((u) => u.id !== id && u.username !== 'admin');
    writeDb(db);
    return true;
  },

  resetDemoData() {
    const initial = getInitialSeedData();
    writeDb(initial);
    return this.getSyncBundle();
  },

  getSyncBundle() {
    const db = readDb();
    const deleted = new Set(db.deletedProductIds || []);
    return {
      products: (db.products || []).filter((p) => !deleted.has(p.id)),
      coupons: (db.coupons || []).filter((c) => c.active),
      testimonials: db.testimonials || DEFAULT_TESTIMONIALS,
      settings: db.settings || DEFAULT_SETTINGS,
      timestamp: new Date().toISOString(),
    };
  },
};
