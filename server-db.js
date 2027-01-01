import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import pg from 'pg';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const bundledStorageDir = path.join(__dirname, 'storage');
const bundledDbFile = path.join(bundledStorageDir, 'database.json');
const storageDir = isServerless ? path.join('/tmp', 'um-minuto-storage') : bundledStorageDir;
const filesDir = path.join(storageDir, 'files');
const dbFile = path.join(storageDir, 'database.json');

const DATABASE_URL =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL ||
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.NEON_DATABASE_URL ||
  process.env.STORAGE_DATABASE_URL ||
  '';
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
let pgInitPromise = null;
let lastPgWritePromise = Promise.resolve();
let lastPgWriteError = null;
let lastPgError = null;
let lastSyncTs = 0;
let syncInFlightPromise = null;

function sanitizePgError(err) {
  const msg = String(err?.message || err || 'Erro de conexão com o banco de dados.');
  if (/exceeded the quota|quota|limit/i.test(msg)) {
    return 'Limite/cota gratuita do banco Postgres atingida no provedor (ex.: Neon).';
  }
  return msg.replace(/postgres(?:ql)?:\/\/[^\s]+/gi, 'postgresql://***').slice(0, 200);
}

function safeFileId(productId) {
  return String(productId || 'file').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

function ensureFilesDir() {
  if (!fs.existsSync(filesDir)) {
    fs.mkdirSync(filesDir, { recursive: true });
  }
}

function writeLocalStoredFile(productId, fileDataUrl) {
  ensureFilesDir();
  const filePath = path.join(filesDir, `${safeFileId(productId)}.dat`);
  if (!fileDataUrl) {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    return;
  }
  fs.writeFileSync(filePath, String(fileDataUrl), 'utf-8');
}

function readLocalStoredFile(productId) {
  const filePath = path.join(filesDir, `${safeFileId(productId)}.dat`);
  if (fs.existsSync(filePath)) {
    return fs.readFileSync(filePath, 'utf-8');
  }
  return '';
}

function queuePgWrite(taskFn) {
  lastPgWriteError = null;
  lastPgWritePromise = lastPgWritePromise
    .catch(() => undefined)
    .then(async () => {
      try {
        await taskFn();
        lastPgError = null;
        lastSyncTs = Date.now();
      } catch (err) {
        const cleanErr = sanitizePgError(err);
        lastPgError = cleanErr;
        lastPgWriteError = cleanErr;
        console.warn('Erro ao gravar no Postgres:', cleanErr);
        throw new Error(cleanErr);
      }
    });
  return lastPgWritePromise;
}

function saveStoredFile(productId, fileName, fileDataUrl) {
  writeLocalStoredFile(productId, fileDataUrl);
  if (pgPool && pgInitialized) {
    if (!fileDataUrl) {
      queuePgWrite(() =>
        pgPool.query('DELETE FROM um_minuto_files WHERE product_id = $1', [productId])
      );
    } else {
      queuePgWrite(() =>
        pgPool.query(
          `INSERT INTO um_minuto_files (product_id, file_name, file_data_url, updated_at)
           VALUES ($1, $2, $3, NOW())
           ON CONFLICT (product_id) DO UPDATE
             SET file_name = $2, file_data_url = $3, updated_at = NOW()`,
          [productId, String(fileName || '').slice(0, 250), String(fileDataUrl)]
        )
      );
    }
  }
}

async function readStoredFile(productId) {
  if (pgPool && pgInitialized) {
    try {
      const res = await pgPool.query(
        'SELECT file_data_url FROM um_minuto_files WHERE product_id = $1',
        [productId]
      );
      if (res.rows[0]?.file_data_url) {
        return res.rows[0].file_data_url;
      }
    } catch (err) {
      lastPgError = sanitizePgError(err);
      console.warn('Erro ao ler PDF no Postgres:', lastPgError);
    }
  }
  return readLocalStoredFile(productId);
}

async function migrateInlineFilesOutOfCatalog(data) {
  if (!data || !Array.isArray(data.products)) return false;
  let migrated = false;
  for (const prod of data.products) {
    if (prod && typeof prod.fileDataUrl === 'string' && prod.fileDataUrl.length > 0) {
      const inlineData = prod.fileDataUrl;
      writeLocalStoredFile(prod.id, inlineData);
      if (pgPool && pgInitialized) {
        await pgPool.query(
          `INSERT INTO um_minuto_files (product_id, file_name, file_data_url, updated_at)
           VALUES ($1, $2, $3, NOW())
           ON CONFLICT (product_id) DO UPDATE
             SET file_name = $2, file_data_url = $3, updated_at = NOW()`,
          [prod.id, String(prod.fileName || '').slice(0, 250), inlineData]
        );
      }
      prod.hasStoredFile = true;
      delete prod.fileDataUrl;
      migrated = true;
    }
  }
  if (migrated) {
    ensureDb();
    fs.writeFileSync(dbFile, JSON.stringify(data, null, 2), 'utf-8');
    if (pgPool && pgInitialized) {
      await pgPool.query(
        `INSERT INTO um_minuto_store (id, data, updated_at)
         VALUES ('catalog', $1, NOW())
         ON CONFLICT (id) DO UPDATE SET data = $1, updated_at = NOW()`,
        [data]
      );
    }
  }
  return migrated;
}

function initPostgresPool() {
  if (!DATABASE_URL) return Promise.resolve();
  if (pgInitialized && pgPool) return Promise.resolve();
  if (pgInitPromise) return pgInitPromise;

  try {
    if (!pgPool) {
      pgPool = new Pool({
        connectionString: DATABASE_URL,
        ssl: { rejectUnauthorized: false },
        connectionTimeoutMillis: 12000,
        max: isServerless ? 3 : 8,
      });
    }
    pgInitPromise = pgPool
      .query(`
        CREATE TABLE IF NOT EXISTS um_minuto_store (
          id VARCHAR(50) PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS um_minuto_files (
          product_id VARCHAR(120) PRIMARY KEY,
          file_name VARCHAR(255),
          file_data_url TEXT NOT NULL,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `)
      .then(async () => {
        pgInitialized = true;
        lastPgError = null;
        const res = await pgPool.query('SELECT data FROM um_minuto_store WHERE id = $1', ['catalog']);
        if (res.rowCount === 0) {
          const initial = readDb();
          await migrateInlineFilesOutOfCatalog(initial);
          await pgPool.query(
            'INSERT INTO um_minuto_store (id, data) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING',
            ['catalog', initial]
          );
        } else if (res.rows[0]?.data) {
          const loaded = res.rows[0].data;
          await migrateInlineFilesOutOfCatalog(loaded);
          ensureDb();
          fs.writeFileSync(dbFile, JSON.stringify(loaded, null, 2), 'utf-8');
        }
        lastSyncTs = Date.now();
      })
      .catch((err) => {
        lastPgError = sanitizePgError(err);
        console.warn('PostgreSQL indisponível. Usando banco servidor JSON:', lastPgError);
        pgInitialized = false;
        pgInitPromise = null;
      });
    return pgInitPromise;
  } catch (err) {
    lastPgError = sanitizePgError(err);
    console.warn('Falha ao inicializar pool Postgres:', lastPgError);
    pgInitPromise = null;
    return Promise.resolve();
  }
}

if (DATABASE_URL) {
  initPostgresPool();
}

export async function ensureDbReady(forceRefresh = false) {
  if (DATABASE_URL && !pgInitialized) {
    await initPostgresPool();
  }
  if (!isServerless || !pgPool || !pgInitialized) return;

  // Reuse cached lightweight catalog for 3s on GET reads so parallel requests don't hammer Postgres
  const cacheFresh = !forceRefresh && Date.now() - lastSyncTs < 3000;
  if (cacheFresh) return;

  if (syncInFlightPromise) {
    await syncInFlightPromise;
    return;
  }

  syncInFlightPromise = (async () => {
    try {
      const res = await pgPool.query('SELECT data FROM um_minuto_store WHERE id = $1', ['catalog']);
      if (res.rows[0]?.data) {
        const loaded = res.rows[0].data;
        await migrateInlineFilesOutOfCatalog(loaded);
        ensureDb();
        fs.writeFileSync(dbFile, JSON.stringify(loaded, null, 2), 'utf-8');
      }
      lastPgError = null;
      lastSyncTs = Date.now();
    } catch (err) {
      lastPgError = sanitizePgError(err);
      console.warn('Aviso ao sincronizar leitura Postgres:', lastPgError);
      if (/quota|limit/i.test(lastPgError)) {
        pgInitialized = false;
      }
    } finally {
      syncInFlightPromise = null;
    }
  })();

  await syncInFlightPromise;
}

export async function flushPendingWrites() {
  try {
    await lastPgWritePromise;
    return { ok: true, error: null };
  } catch (err) {
    return { ok: false, error: lastPgWriteError || sanitizePgError(err) };
  }
}

export function getStorageStatus() {
  const usingPostgres = Boolean(pgPool && pgInitialized);
  return {
    persistent: usingPostgres || !isServerless,
    mode: usingPostgres ? 'postgres' : isServerless ? 'vercel-tmp-ephemeral' : 'local-json',
    isServerless,
    hasDatabaseUrl: Boolean(DATABASE_URL),
    error: lastPgError,
  };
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
    id: 'prod-kit-sala-capivaras-completo',
    name: 'Kit Sala Capivaras Completo — Pasta com 6 Arquivos',
    slug: 'kit-sala-capivaras-completo-6-arquivos',
    category: 'kit_sala',
    price: 15.0,
    originalPrice: 40.4,
    isFree: false,
    isNew: true,
    available: true,
    shortDescription:
      'Pasta completa com os 6 PDFs do tema Capivaras (99 páginas): Alfabeto 4 Formas, Numerais 0 a 20, Calendário 2027, Cores, Formas Geométricas e Elementos Decorativos.',
    fullDescription:
      'Olá Prô! Leve a pasta completa do Kit Sala Capivaras com todos os 6 arquivos em PDF (99 páginas em alta resolução A4) por apenas R$ 15,00! Você economiza mais de 60% em relação aos arquivos avulsos e baixa tudo junto em 1 clique — pronto para decorar toda a sua sala de aula com harmonia e fofura.',
    contents: [
      'Alfabeto das Capivaras — 4 Formas (27 págs A–Z)',
      'Numerais Capivaras 0 a 20 (21 págs ilustradas)',
      'Calendário 2027 — Tema Capivaras (12 meses completos)',
      'Cores das Capivaras (9 cartazes A4 com 4 exemplos cada)',
      'Formas Geométricas Capivaras (10 cartazes A4)',
      'Elementos Decorativos Capivaras (20 páginas de ilustrações em alta qualidade)',
      'Download imediato da pasta completa (.ZIP com todos os 6 PDFs + liberação individual)',
    ],
    pagesCount: 99,
    ageRange: '3 a 8 anos',
    format: 'Pasta ZIP com 6 PDFs (A4)',
    bnccCodes: ['EI03EF09', 'EI03ET07', 'EF01LP04', 'EF01MA01'],
    fileName: 'Um-Minuto-Kit-Sala-Capivaras-Completo.zip',
    themeColor: '#16a34a',
    coverVariant: 'combo',
    imageUrl: '/assets/previews/elementos-capivaras-1.jpg',
    gallery: [
      '/assets/previews/elementos-capivaras-1.jpg',
      '/assets/previews/alfabeto-capivaras-1.jpg',
      '/assets/previews/numerais-capivaras-2.jpg',
      '/assets/previews/cores-capivaras-1.jpg',
      '/assets/previews/formas-capivaras-1.jpg',
      '/assets/previews/calendario-capivaras-1.jpg',
    ],
    bundleProductIds: [
      'prod-alfabeto-capivaras',
      'prod-numerais-capivaras',
      'prod-calendario-2027-capivaras',
      'prod-cores-capivaras',
      'prod-formas-capivaras',
      'prod-elementos-capivaras',
    ],
    createdAt: '2026-12-29T13:30:00.000Z',
  },
  {
    id: 'prod-alfabeto-capivaras',
    name: 'Alfabeto das Capivaras — 4 Formas',
    slug: 'alfabeto-das-capivaras-4-formas',
    category: 'kit_sala',
    price: 7.9,
    originalPrice: 12.0,
    isFree: false,
    isNew: true,
    available: true,
    shortDescription:
      'Alfabeto de parede completo de A a Z com capivara fofa, figuras coloridas e as 4 formas da letra.',
    fullDescription:
      'Olá Prô! Encante sua turma com o Alfabeto das Capivaras — 4 Formas! Cada ficha traz a letra em destaque, ilustração associativa (A de Anel até Z de Zebra), nossa capivara mascote e o quadro pontilhado com letra bastão e cursiva (maiúscula e minúscula). Pronto para imprimir em A4!',
    contents: [
      '26 fichas ilustradas de A a Z em alta resolução (A4)',
      'As 4 formas da letra (bastão e cursiva, maiúscula e minúscula)',
      'Palavra-chave com letra inicial destacada em vermelho',
      'Moldura temática verde e mascote capivara em todas as páginas',
      'Pronto para decorar parede da sala de aula ou usar como cartões',
    ],
    pagesCount: 27,
    ageRange: '4 a 8 anos',
    format: 'PDF Alta Resolução (A4)',
    bnccCodes: ['EI03EF09', 'EF01LP04', 'EF01LP10'],
    fileName: 'Um-Minuto-Alfabeto-das-Capivaras-4-Formas.pdf',
    downloadUrl: '/assets/aistudio/Alfabeto_das_Capivaras_4_Formas.pdf_20261229_131751_0000_376fcbe5.pdf',
    themeColor: '#16a34a',
    coverVariant: 'espaco',
    imageUrl: '/assets/previews/alfabeto-capivaras-1.jpg',
    gallery: [
      '/assets/previews/alfabeto-capivaras-1.jpg',
      '/assets/previews/alfabeto-capivaras-2.jpg',
      '/assets/previews/alfabeto-capivaras-3.jpg',
    ],
    createdAt: '2026-12-29T13:26:00.000Z',
  },
  {
    id: 'prod-numerais-capivaras',
    name: 'Numerais Capivaras — 0 a 20',
    slug: 'numerais-capivaras-0-a-20',
    category: 'kit_sala',
    price: 6.9,
    originalPrice: 10.0,
    isFree: false,
    isNew: true,
    available: true,
    shortDescription:
      'Cartazes de numerais de 0 a 20 com números grandes, escrita por extenso e capivara ilustrada.',
    fullDescription:
      'Trabalhe contagem, reconhecimento numérico e leitura por extenso (ZERO até VINTE) com os cartazes de Numerais Capivaras! Combinam perfeitamente com o Alfabeto e demais itens do Kit Sala Capivaras.',
    contents: [
      '21 fichas em A4 completas do numeral 0 ao 20',
      'Números grandes e vibrantes para fácil visualização na sala',
      'Nome do número escrito por extenso em caixa alta',
      'Capivara fofa em cenários diferentes e moldura verde coordenada',
    ],
    pagesCount: 21,
    ageRange: '3 a 7 anos',
    format: 'PDF Alta Resolução (A4)',
    bnccCodes: ['EI03ET07', 'EF01MA01', 'EF01MA02'],
    fileName: 'Um-Minuto-Numerais-Capivaras-0-a-20.pdf',
    downloadUrl: '/assets/aistudio/Numerais_Capivaras_0_a_20.pdf_20261229_132139_0000_c6343a7f.pdf',
    themeColor: '#15803d',
    coverVariant: 'espaco',
    imageUrl: '/assets/previews/numerais-capivaras-2.jpg',
    gallery: [
      '/assets/previews/numerais-capivaras-2.jpg',
      '/assets/previews/numerais-capivaras-1.jpg',
      '/assets/previews/numerais-capivaras-3.jpg',
    ],
    createdAt: '2026-12-29T13:25:00.000Z',
  },
  {
    id: 'prod-calendario-2027-capivaras',
    name: 'Calendário 2027 — Tema Capivaras',
    slug: 'calendario-2027-tema-capivaras',
    category: 'kit_sala',
    price: 6.9,
    originalPrice: 10.0,
    isFree: false,
    isNew: true,
    available: true,
    shortDescription:
      'Calendário anual 2027 completo (Janeiro a Dezembro) com ilustrações fofas de capivaras e fases da lua.',
    fullDescription:
      'Deixe a rotina da sua sala de aula ou mesa de estudos ainda mais fofa em 2027! São 12 páginas ilustradas com cenários diferentes de capivaras para cada mês do ano, com feriados em destaque e fases da lua.',
    contents: [
      '12 páginas completas de Janeiro a Dezembro de 2027',
      'Ilustração exclusiva de capivaras diferente em cada mês',
      'Números grandes e fáceis de ler para trabalhar noção temporal',
      'Feriados e domingos destacados em vermelho + fases da lua',
      'Ideal para painel de sala de aula, agenda escolar ou lembrancinha',
    ],
    pagesCount: 12,
    ageRange: 'Todas as idades',
    format: 'PDF Alta Resolução (A4)',
    bnccCodes: ['EI03ET07', 'EF01MA17'],
    fileName: 'Um-Minuto-Calendario-2027-Capivaras.pdf',
    downloadUrl: '/assets/aistudio/Calend_rio_2027_capivaras_20261229_132013_0000_4766e561.pdf',
    themeColor: '#db2777',
    coverVariant: 'espaco',
    imageUrl: '/assets/previews/calendario-capivaras-1.jpg',
    gallery: [
      '/assets/previews/calendario-capivaras-1.jpg',
      '/assets/previews/calendario-capivaras-2.jpg',
      '/assets/previews/calendario-capivaras-3.jpg',
    ],
    createdAt: '2026-12-29T13:24:00.000Z',
  },
  {
    id: 'prod-cores-capivaras',
    name: 'Cartazes das Cores — Tema Capivaras',
    slug: 'cartazes-das-cores-tema-capivaras',
    category: 'kit_sala',
    price: 5.9,
    originalPrice: 9.0,
    isFree: false,
    isNew: true,
    available: true,
    shortDescription:
      '9 cartazes A4 das cores com capivara pintora no balde de tinta e 4 exemplos ilustrados em cada cor.',
    fullDescription:
      'Ensine as cores de forma encantadora! Cada cartaz traz uma capivara com pincel dentro da lata de tinta e 4 figuras associativas nomeadas (Vermelho, Amarelo, Azul, Verde, Laranja, Roxo, Marrom, Branco e Preto).',
    contents: [
      '9 cartazes A4 coloridos: Vermelho, Amarelo, Azul, Verde, Laranja, Roxo, Marrom, Branco e Preto',
      '4 exemplos ilustrados e nomeados em cada página',
      'Moldura coordenada na cor trabalhada para fixação visual',
      'Pronto para imprimir e plastificar para parede ou rodinha',
    ],
    pagesCount: 9,
    ageRange: '2 a 6 anos',
    format: 'PDF Alta Resolução (A4)',
    bnccCodes: ['EI02TS02', 'EI03ET01'],
    fileName: 'Um-Minuto-Cores-Capivaras-A4.pdf',
    downloadUrl: '/assets/aistudio/Cores__capivaras_A4.pdf_20261229_132404_0000_af102d81.pdf',
    themeColor: '#e11d48',
    coverVariant: 'alimentacao',
    imageUrl: '/assets/previews/cores-capivaras-1.jpg',
    gallery: [
      '/assets/previews/cores-capivaras-1.jpg',
      '/assets/previews/cores-capivaras-2.jpg',
      '/assets/previews/cores-capivaras-3.jpg',
    ],
    createdAt: '2026-12-29T13:23:00.000Z',
  },
  {
    id: 'prod-formas-capivaras',
    name: 'Formas Geométricas — Tema Capivaras',
    slug: 'formas-geometricas-tema-capivaras',
    category: 'kit_sala',
    price: 5.9,
    originalPrice: 9.0,
    isFree: false,
    isNew: true,
    available: true,
    shortDescription:
      '10 cartazes A4 com capivara fofa segurando cada forma geométrica: Círculo, Triângulo, Quadrado e mais.',
    fullDescription:
      'Deixe a parede de matemática da sua turma apaixonante! São 10 cartazes em A4 com ilustrações nítidas e nome da forma em destaque para Educação Infantil e 1º ano.',
    contents: [
      '10 cartazes A4: Círculo, Triângulo, Quadrado, Retângulo, Oval, Losango, Estrela, Coração, Trapézio e Hexágono',
      'Ilustrações 3D encantadoras da capivara segurando cada forma',
      'Moldura verde listrada combinando com todo o Kit Sala Capivaras',
      'Pronto para imprimir em alta definição',
    ],
    pagesCount: 10,
    ageRange: '3 a 7 anos',
    format: 'PDF Alta Resolução (A4)',
    bnccCodes: ['EI03ET05', 'EF01MA14'],
    fileName: 'Um-Minuto-Formas-Geometricas-Capivaras.pdf',
    downloadUrl: '/assets/aistudio/Formas_Geometricas_Capivaras_CORRIGIDO.pdf_20261229_132435_0000_fcffc59b.pdf',
    themeColor: '#0d9488',
    coverVariant: 'espaco',
    imageUrl: '/assets/previews/formas-capivaras-1.jpg',
    gallery: [
      '/assets/previews/formas-capivaras-1.jpg',
      '/assets/previews/formas-capivaras-2.jpg',
      '/assets/previews/formas-capivaras-3.jpg',
    ],
    createdAt: '2026-12-29T13:22:00.000Z',
  },
  {
    id: 'prod-elementos-capivaras',
    name: 'Elementos Decorativos Capivaras (20 Páginas)',
    slug: 'elementos-decorativos-capivaras-20-paginas',
    category: 'kit_sala',
    price: 6.9,
    originalPrice: 10.0,
    isFree: false,
    isNew: true,
    available: true,
    shortDescription:
      '20 páginas de capivaras escolares em alta qualidade para decorar porta, mural, crachás e cantinhos da sala.',
    fullDescription:
      'Personalize toda a sala de aula! Este pacote reúne 20 ilustrações grandes e sem achatamento de capivaras em cenas escolares (lendo, pintando, com mochila, óculos, livros e lousa) para recortar e decorar onde quiser.',
    contents: [
      '20 páginas A4 em alta qualidade sem achatamento',
      'Capivaras escolares lendo, pintando, estudando e com mochila',
      'Ideal para porta da sala, murais, cantinho da leitura e lembrancinhas',
      'Fundo limpo pronto para recortar e laminar',
    ],
    pagesCount: 20,
    ageRange: 'Todas as idades',
    format: 'PDF Alta Resolução (A4)',
    bnccCodes: ['EI03TS02'],
    fileName: 'Um-Minuto-Elementos-Decorativos-Capivaras.pdf',
    downloadUrl:
      '/assets/aistudio/Elementos_Decorativos_Capivaras_20_Paginas_Alta_Qualidade_Sem_Achatamento_A_20261229_132514_0000_4d062c60.pdf',
    themeColor: '#9333ea',
    coverVariant: 'espaco',
    imageUrl: '/assets/previews/elementos-capivaras-1.jpg',
    gallery: [
      '/assets/previews/elementos-capivaras-1.jpg',
      '/assets/previews/elementos-capivaras-2.jpg',
      '/assets/previews/elementos-capivaras-3.jpg',
    ],
    createdAt: '2026-12-29T13:21:00.000Z',
  },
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
    category: 'kit_sala',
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
      role: 'ADMIN',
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
    if (isServerless && fs.existsSync(bundledDbFile)) {
      try {
        fs.copyFileSync(bundledDbFile, dbFile);
        return;
      } catch {
        // fallback to seed below
      }
    }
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
    } else {
      // Ensure store owner Alessandra Ramos has full ADMIN role
      const ale = data.users.find(
        (u) => u.id === 'usr-alessandra-ramos' || normalizeText(u.username) === 'alessandraramos'
      );
      if (ale && ale.role !== 'ADMIN') {
        ale.role = 'ADMIN';
        dirty = true;
      }
    }
    if (!Array.isArray(data.products) || data.products.length === 0) {
      data.products = [...DEFAULT_PRODUCTS];
      dirty = true;
    }
    if (!Array.isArray(data.deletedProductIds)) {
      data.deletedProductIds = [];
      dirty = true;
    }
    // Ensure newly added official Capivaras PDFs & complete bundle appear if not deleted by admin
    const existingIds = new Set(data.products.map((p) => p.id));
    const deletedSet = new Set(data.deletedProductIds);
    const officialOrder = [
      'prod-elementos-capivaras',
      'prod-formas-capivaras',
      'prod-cores-capivaras',
      'prod-calendario-2027-capivaras',
      'prod-numerais-capivaras',
      'prod-alfabeto-capivaras',
      'prod-kit-sala-capivaras-completo',
    ];
    for (const officialId of officialOrder) {
      if (!existingIds.has(officialId) && !deletedSet.has(officialId)) {
        const seedItem = DEFAULT_PRODUCTS.find((p) => p.id === officialId);
        if (seedItem) {
          data.products.unshift({ ...seedItem });
          dirty = true;
        }
      }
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
  // Never store giant base64 PDF blobs inside the lightweight catalog row
  const slimData = {
    ...data,
    products: Array.isArray(data.products)
      ? data.products.map((p) => {
          if (!p || !p.fileDataUrl) return p;
          const { fileDataUrl: _inline, ...rest } = p;
          return { ...rest, hasStoredFile: true };
        })
      : [],
  };
  fs.writeFileSync(dbFile, JSON.stringify(slimData, null, 2), 'utf-8');

  if (pgPool && pgInitialized) {
    queuePgWrite(() =>
      pgPool.query(
        `INSERT INTO um_minuto_store (id, data, updated_at)
         VALUES ('catalog', $1, NOW())
         ON CONFLICT (id) DO UPDATE SET data = $1, updated_at = NOW()`,
        [slimData]
      )
    );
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

function toPublicProduct(product, includePrivateLinks = false) {
  const { fileDataUrl, downloadUrl, hasStoredFile, ...rest } = product;
  const hasBundle = Array.isArray(product.bundleProductIds) && product.bundleProductIds.length > 0;
  return {
    ...rest,
    ...(includePrivateLinks || product.isFree ? { downloadUrl: downloadUrl || '' } : {}),
    hasCustomFile: Boolean(hasStoredFile || fileDataUrl || downloadUrl || hasBundle),
  };
}

function expandProductIdsWithBundles(productIds, allProducts) {
  const expanded = new Set(productIds || []);
  for (const pid of Array.from(expanded)) {
    const prod = (allProducts || []).find((p) => p.id === pid);
    if (prod && Array.isArray(prod.bundleProductIds)) {
      prod.bundleProductIds.forEach((childId) => expanded.add(childId));
    }
  }
  return Array.from(expanded);
}

export const serverDb = {
  getProducts(includePrivateLinks = false) {
    const db = readDb();
    const deleted = new Set(db.deletedProductIds || []);
    return (db.products || [])
      .filter((p) => !deleted.has(p.id))
      .map((p) => toPublicProduct(p, includePrivateLinks));
  },

  async getProductFile(productId, authUser = null) {
    const db = readDb();
    const allProducts = db.products || [];
    const product = allProducts.find((p) => p.id === productId);
    if (!product) return { error: 'Material não encontrado.', status: 404 };

    let allowed = Boolean(product.isFree);
    if (!allowed && authUser) {
      if (authUser.role === 'ADMIN' || authUser.role === 'GERENTE' || authUser.isSubscriber) {
        allowed = true;
      } else {
        const cust = (db.customers || []).find(
          (c) =>
            c.id === authUser.id ||
            c.email.toLowerCase() === String(authUser.email || '').toLowerCase()
        );
        const custUnlocked = expandProductIdsWithBundles(cust?.purchasedProductIds || [], allProducts);
        if (cust?.isSubscriber || custUnlocked.includes(productId)) {
          allowed = true;
        } else {
          const emailTarget = String(authUser.email || '').trim().toLowerCase();
          allowed = (db.orders || []).some((o) => {
            if (!(o.downloadUnlocked || o.status === 'pago')) return false;
            if (String(o.customerEmail || '').trim().toLowerCase() !== emailTarget) return false;
            const orderIds = expandProductIdsWithBundles(
              (o.items || []).map((item) => item.productId),
              allProducts
            );
            return orderIds.includes(productId);
          });
        }
      }
    }

    if (!allowed) {
      return { error: 'Adquira este material ou faça login para baixar.', status: 403 };
    }

    const bundleIds = Array.isArray(product.bundleProductIds) ? product.bundleProductIds : [];
    const bundleFiles = [];
    for (const cid of bundleIds) {
      const child = allProducts.find((p) => p.id === cid);
      if (!child) continue;
      const childDataUrl =
        child.fileDataUrl || (child.hasStoredFile ? await readStoredFile(child.id) : '');
      if (child.downloadUrl || childDataUrl) {
        bundleFiles.push({
          productId: child.id,
          name: child.name,
          fileName: child.fileName || `${child.slug || 'material'}.pdf`,
          downloadUrl: child.downloadUrl || '',
          fileDataUrl: childDataUrl,
        });
      }
    }

    const resolvedDataUrl =
      product.fileDataUrl || (product.hasStoredFile ? await readStoredFile(product.id) : '');

    return {
      status: 200,
      fileName: product.fileName || `${product.slug || 'material'}.pdf`,
      downloadUrl: product.downloadUrl || '',
      fileDataUrl: resolvedDataUrl,
      bundleFiles,
    };
  },

  async saveProduct(product) {
    const db = readDb();
    if (!Array.isArray(db.products)) db.products = [];
    if (!Array.isArray(db.deletedProductIds)) db.deletedProductIds = [];

    const id = product.id || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const idx = db.products.findIndex((p) => p.id === id);
    const prev = idx >= 0 ? db.products[idx] : {};

    const nextName = product.name !== undefined ? String(product.name).trim() : prev.name || '';
    const slug =
      product.slug ||
      prev.slug ||
      nextName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

    const nextPrice =
      product.price !== undefined
        ? Math.max(0, Number(product.price) || 0)
        : Math.max(0, Number(prev.price) || 0);

    const nextIsFree =
      product.isFree !== undefined
        ? Boolean(product.isFree) || nextPrice === 0
        : product.price !== undefined
        ? nextPrice === 0
        : Boolean(prev.isFree);

    const nextOriginalPrice =
      product.originalPrice !== undefined
        ? Number(product.originalPrice) > 0
          ? Number(product.originalPrice)
          : undefined
        : prev.originalPrice;

    const sourceForCopy =
      idx < 0 && product.copyFileFromProductId
        ? db.products.find((p) => p.id === product.copyFileFromProductId)
        : null;

    let hasStoredFile = Boolean(prev.hasStoredFile || prev.fileDataUrl);
    const nextFileName = product.fileName || prev.fileName || `${slug || 'material'}.pdf`;

    if (product.fileDataUrl === '') {
      hasStoredFile = false;
      saveStoredFile(id, nextFileName, '');
    } else if (typeof product.fileDataUrl === 'string' && product.fileDataUrl.length > 0) {
      hasStoredFile = true;
      saveStoredFile(id, nextFileName, product.fileDataUrl);
    } else if (sourceForCopy && (sourceForCopy.hasStoredFile || sourceForCopy.fileDataUrl)) {
      const copiedData =
        sourceForCopy.fileDataUrl || (await readStoredFile(sourceForCopy.id));
      if (copiedData) {
        hasStoredFile = true;
        saveStoredFile(id, nextFileName, copiedData);
      }
    }

    const clean = {
      ...prev,
      ...product,
      id,
      name: nextName,
      slug,
      fileName: nextFileName,
      price: nextPrice,
      originalPrice: nextOriginalPrice,
      isFree: nextIsFree,
      available:
        product.available !== undefined
          ? Boolean(product.available)
          : prev.available !== undefined
          ? Boolean(prev.available)
          : true,
      contents: Array.isArray(product.contents) ? product.contents : prev.contents || [],
      bundleProductIds:
        product.bundleProductIds !== undefined
          ? Array.isArray(product.bundleProductIds)
            ? product.bundleProductIds.filter((cid) => cid && cid !== id)
            : []
          : prev.bundleProductIds || [],
      downloadUrl:
        product.downloadUrl !== undefined
          ? String(product.downloadUrl || '').trim()
          : prev.downloadUrl || sourceForCopy?.downloadUrl || '',
      hasStoredFile,
      createdAt: product.createdAt || prev.createdAt || new Date().toISOString(),
    };
    delete clean.fileDataUrl;
    delete clean.hasCustomFile;
    delete clean.copyFileFromProductId;

    db.deletedProductIds = db.deletedProductIds.filter((d) => d !== id);
    if (idx >= 0) {
      db.products[idx] = clean;
    } else {
      db.products.unshift(clean);
    }
    writeDb(db);
    return toPublicProduct(clean, true);
  },

  deleteProduct(id) {
    const db = readDb();
    db.products = (db.products || []).filter((p) => p.id !== id);
    if (!db.deletedProductIds.includes(id)) {
      db.deletedProductIds.push(id);
    }
    saveStoredFile(id, '', '');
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
    return (readDb().orders || []).map(({ paymentCheckToken: _t, ...o }) => o);
  },

  getOrderById(id) {
    return (readDb().orders || []).find((o) => o.id === id) || null;
  },

  getOrderByMpPaymentId(mpPaymentId) {
    const target = String(mpPaymentId || '').trim();
    if (!target) return null;
    return (readDb().orders || []).find((o) => String(o.mpPaymentId || '') === target) || null;
  },

  createOrder(order, authUser = null) {
    const db = readDb();
    if (!Array.isArray(db.orders)) db.orders = [];
    const settings = db.settings || DEFAULT_SETTINGS;
    const allProducts = db.products || [];

    const emailLower = String(order.customerEmail || '').trim().toLowerCase();
    if (!emailLower) {
      return { error: 'E-mail é obrigatório.' };
    }

    // Recalculate prices 100% server-side from catalog / settings
    let verifiedItems = [];
    let isSubscriptionOrder = Boolean(order.isSubscriptionOrder);
    let subscriptionPlan = isSubscriptionOrder
      ? order.subscriptionPlan === 'anual'
        ? 'anual'
        : 'mensal'
      : null;

    if (isSubscriptionOrder) {
      const subPrice =
        subscriptionPlan === 'anual'
          ? Number(settings.clubAnnualPrice || 199)
          : Number(settings.clubMonthlyPrice || 24.9);
      verifiedItems = [
        {
          id: `sub-${subscriptionPlan}`,
          productId: `clube-${subscriptionPlan}`,
          name: `Clube Um Minuto — Plano ${subscriptionPlan === 'anual' ? 'Anual' : 'Mensal'}`,
          price: Number(subPrice.toFixed(2)),
          quantity: 1,
          totalPrice: Number(subPrice.toFixed(2)),
          fileName: 'Clube-Um-Minuto.pdf',
        },
      ];
    } else {
      const rawItems = Array.isArray(order.items) ? order.items : [];
      const bumpDiscountPct = Number(settings.orderBumpDiscountPercent || 20);
      for (const rawItem of rawItems) {
        const prod = allProducts.find((p) => p.id === rawItem.productId);
        if (!prod || prod.available === false) continue;
        const qty = Math.min(20, Math.max(1, Math.floor(Number(rawItem.quantity) || 1)));
        const isEligibleBump =
          Boolean(rawItem.isBump) &&
          (prod.id === settings.orderBumpProductId || Boolean(prod.isOrderBump));
        const unitPrice = prod.isFree
          ? 0
          : isEligibleBump
          ? Number((Number(prod.price || 0) * (1 - bumpDiscountPct / 100)).toFixed(2))
          : Number(Number(prod.price || 0).toFixed(2));
        verifiedItems.push({
          id: String(rawItem.id || `ci-${prod.id}`),
          productId: prod.id,
          name: isEligibleBump ? `${prod.name} (Oferta Especial -${bumpDiscountPct}%)` : prod.name,
          price: unitPrice,
          quantity: qty,
          totalPrice: Number((unitPrice * qty).toFixed(2)),
          fileName: prod.fileName || `${prod.slug || 'material'}.pdf`,
        });
      }
      if (verifiedItems.length === 0) {
        return { error: 'Nenhum produto válido encontrado no pedido.' };
      }
    }

    const subtotal = Number(
      verifiedItems.reduce((sum, i) => sum + Number(i.totalPrice || 0), 0).toFixed(2)
    );

    let appliedCouponCode = null;
    let discount = 0;
    if (!isSubscriptionOrder && order.couponCode) {
      const check = this.validateCoupon(order.couponCode, subtotal);
      if (check.valid && check.coupon) {
        appliedCouponCode = check.coupon.code;
        discount = Number(((subtotal * Number(check.coupon.discountPercent || 0)) / 100).toFixed(2));
      }
    }

    const finalTotal = Math.max(0, Number((subtotal - discount).toFixed(2)));
    const isFreeOrder = finalTotal <= 0;

    const orderNumber =
      db.orders.length > 0
        ? Math.max(...db.orders.map((o) => Number(o.orderNumber) || 1000)) + 1
        : 1001;

    const paymentCheckToken = crypto.randomBytes(24).toString('hex');
    const saved = {
      id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      orderNumber,
      customerFirstName: String(order.customerFirstName || '').trim().slice(0, 80),
      customerLastName: String(order.customerLastName || '').trim().slice(0, 80),
      customerEmail: emailLower,
      customerWhatsapp: String(order.customerWhatsapp || '').trim().slice(0, 40),
      items: verifiedItems,
      subtotal,
      discount,
      couponCode: appliedCouponCode,
      total: finalTotal,
      paymentMethod: 'pix',
      paymentProvider: isFreeOrder ? 'free' : 'pix_manual',
      status: isFreeOrder ? 'pago' : 'pendente',
      downloadUnlocked: isFreeOrder,
      isSubscriptionOrder,
      subscriptionPlan,
      paymentCheckToken,
      createdAt: new Date().toISOString(),
      ...(isFreeOrder ? { paidAt: new Date().toISOString() } : {}),
    };
    db.orders.unshift(saved);

    // Create customer account if new; never grant paid products until payment is approved!
    if (!Array.isArray(db.customers)) db.customers = [];
    let existing = db.customers.find((c) => c.email.toLowerCase() === emailLower);
    let customerAccount = null;
    let canIssueSessionToken = false;

    const unlockedOnCreate = isFreeOrder
      ? expandProductIdsWithBundles(
          verifiedItems.map((i) => i.productId),
          allProducts
        )
      : [];

    if (existing) {
      if (isFreeOrder && unlockedOnCreate.length > 0) {
        existing.purchasedProductIds = Array.from(
          new Set([...(existing.purchasedProductIds || []), ...unlockedOnCreate])
        );
      }
      customerAccount = existing;
      if (
        (authUser && String(authUser.email || '').toLowerCase() === emailLower) ||
        (order.customerPassword && verifyPassword(order.customerPassword, existing.password))
      ) {
        canIssueSessionToken = true;
      }
    } else {
      customerAccount = {
        id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name:
          `${saved.customerFirstName} ${saved.customerLastName}`.trim() ||
          emailLower.split('@')[0],
        firstName: saved.customerFirstName,
        lastName: saved.customerLastName,
        email: emailLower,
        whatsapp: saved.customerWhatsapp,
        password: order.customerPassword
          ? hashPassword(order.customerPassword)
          : hashPassword(crypto.randomBytes(12).toString('hex')),
        isSubscriber: false,
        subscriptionPlan: null,
        purchasedProductIds: unlockedOnCreate,
        createdAt: new Date().toISOString(),
      };
      db.customers.push(customerAccount);
      canIssueSessionToken = true;
    }

    writeDb(db);

    const token =
      customerAccount && canIssueSessionToken
        ? createAuthToken({ ...customerAccount, username: customerAccount.email, role: 'CUSTOMER' })
        : null;
    const safeCustomer =
      customerAccount && canIssueSessionToken
        ? (() => {
            const { password: _, ...s } = customerAccount;
            return { ...s, username: s.email, role: 'CUSTOMER' };
          })()
        : null;
    const { paymentCheckToken: _hidden, ...publicOrder } = saved;

    return {
      order: publicOrder,
      orderCheckToken: paymentCheckToken,
      customer: safeCustomer,
      token,
    };
  },

  attachPaymentToOrder(orderId, paymentData) {
    const db = readDb();
    const ord = (db.orders || []).find((o) => o.id === orderId);
    if (!ord) return null;
    ord.paymentProvider = paymentData.paymentProvider || ord.paymentProvider;
    if (paymentData.mpPaymentId) ord.mpPaymentId = String(paymentData.mpPaymentId);
    if (paymentData.mpStatus) ord.mpStatus = String(paymentData.mpStatus);
    if (paymentData.pixQrCode) ord.pixQrCode = String(paymentData.pixQrCode);
    if (paymentData.pixQrCodeBase64) ord.pixQrCodeBase64 = String(paymentData.pixQrCodeBase64);
    if (paymentData.pixTicketUrl) ord.pixTicketUrl = String(paymentData.pixTicketUrl);
    if (paymentData.pixExpiresAt !== undefined) ord.pixExpiresAt = paymentData.pixExpiresAt;
    writeDb(db);
    const { paymentCheckToken: _t, ...safeOrder } = ord;
    return safeOrder;
  },

  confirmOrderPayment(orderId, mpMeta = {}) {
    const db = readDb();
    const ord = (db.orders || []).find((o) => o.id === orderId);
    if (!ord) return null;

    ord.status = 'pago';
    ord.downloadUnlocked = true;
    ord.paidAt = ord.paidAt || new Date().toISOString();
    if (mpMeta.mpStatus) ord.mpStatus = String(mpMeta.mpStatus);
    if (mpMeta.mpPaymentId) ord.mpPaymentId = String(mpMeta.mpPaymentId);

    const emailLower = String(ord.customerEmail || '').trim().toLowerCase();
    let updatedCustomer = null;
    if (emailLower) {
      if (!Array.isArray(db.customers)) db.customers = [];
      let cust = db.customers.find((c) => c.email.toLowerCase() === emailLower);
      const unlockedIds = ord.isSubscriptionOrder
        ? []
        : expandProductIdsWithBundles(
            (ord.items || []).map((i) => i.productId),
            db.products || []
          );

      if (cust) {
        if (unlockedIds.length > 0) {
          cust.purchasedProductIds = Array.from(
            new Set([...(cust.purchasedProductIds || []), ...unlockedIds])
          );
        }
        if (ord.isSubscriptionOrder) {
          cust.isSubscriber = true;
          cust.subscriptionPlan = ord.subscriptionPlan || 'mensal';
        }
        updatedCustomer = cust;
      } else {
        cust = {
          id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: `${ord.customerFirstName || ''} ${ord.customerLastName || ''}`.trim() || emailLower,
          firstName: ord.customerFirstName || '',
          lastName: ord.customerLastName || '',
          email: emailLower,
          whatsapp: ord.customerWhatsapp || '',
          password: hashPassword(crypto.randomBytes(12).toString('hex')),
          isSubscriber: Boolean(ord.isSubscriptionOrder),
          subscriptionPlan: ord.isSubscriptionOrder ? ord.subscriptionPlan || 'mensal' : null,
          purchasedProductIds: unlockedIds,
          createdAt: new Date().toISOString(),
        };
        db.customers.push(cust);
        updatedCustomer = cust;
      }
    }

    writeDb(db);
    const { paymentCheckToken: _t, ...safeOrder } = ord;
    const safeCustomer = updatedCustomer
      ? (() => {
          const { password: _, ...s } = updatedCustomer;
          return { ...s, username: s.email, role: 'CUSTOMER' };
        })()
      : null;

    return { order: safeOrder, customer: safeCustomer };
  },

  canCheckOrder(order, authUser = null, checkToken = '') {
    if (!order) return false;
    if (authUser) {
      if (authUser.role === 'ADMIN' || authUser.role === 'GERENTE') return true;
      if (
        String(authUser.email || '').trim().toLowerCase() ===
        String(order.customerEmail || '').trim().toLowerCase()
      ) {
        return true;
      }
    }
    const candidate = String(checkToken || '').trim();
    const expected = String(order.paymentCheckToken || '').trim();
    if (candidate && expected) {
      const a = Buffer.from(candidate, 'utf8');
      const b = Buffer.from(expected, 'utf8');
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        return true;
      }
    }
    return false;
  },

  updateOrderStatus(id, status) {
    if (status === 'pago') {
      const confirmed = this.confirmOrderPayment(id);
      return confirmed ? confirmed.order : null;
    }
    const db = readDb();
    const ord = (db.orders || []).find((o) => o.id === id);
    if (!ord) return null;
    ord.status = status;
    ord.downloadUnlocked = false;
    writeDb(db);
    const { paymentCheckToken: _t, ...safeOrder } = ord;
    return safeOrder;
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
    return (readDb().orders || [])
      .filter((o) => String(o.customerEmail || '').trim().toLowerCase() === target)
      .map(({ paymentCheckToken: _t, ...safe }) => safe);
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
    const cleanEmail = user.email ? String(user.email).trim().toLowerCase() : '';
    const safeRole = user.role === 'GERENTE' ? 'GERENTE' : 'ADMIN';
    if (idx >= 0) {
      const existing = db.users[idx];
      const isProtectedOwner =
        existing.username === 'admin' || existing.username === 'alessandraramos';
      db.users[idx] = {
        ...existing,
        name: user.name ? String(user.name).trim() : existing.name,
        username: isProtectedOwner ? existing.username : cleanUsername || existing.username,
        email: cleanEmail || existing.email,
        role: isProtectedOwner ? 'ADMIN' : user.role ? safeRole : existing.role,
        password: user.password ? hashPassword(user.password) : existing.password,
      };
      writeDb(db);
      const { password: _, ...safe } = db.users[idx];
      return safe;
    }
    const created = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: String(user.name || cleanUsername).trim(),
      username: cleanUsername,
      email: cleanEmail || `${cleanUsername}@umminuto.com`,
      password: hashPassword(user.password || '1234'),
      role: safeRole,
      createdAt: new Date().toISOString(),
    };
    db.users.push(created);
    writeDb(db);
    const { password: _, ...safe } = created;
    return safe;
  },

  deleteUser(id, actorId = null) {
    const db = readDb();
    const target = (db.users || []).find((u) => u.id === id);
    if (!target) return { error: 'Usuário não encontrado.', status: 404 };
    if (
      target.username === 'admin' ||
      target.username === 'alessandraramos' ||
      (actorId && target.id === actorId)
    ) {
      return { error: 'Não é permitido remover a conta proprietária ou o usuário atual.', status: 400 };
    }
    db.users = (db.users || []).filter((u) => u.id !== id);
    writeDb(db);
    return { success: true };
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
      products: (db.products || [])
        .filter((p) => !deleted.has(p.id))
        .map((p) => toPublicProduct(p, false)),
      coupons: (db.coupons || []).filter((c) => c.active),
      testimonials: db.testimonials || DEFAULT_TESTIMONIALS,
      settings: db.settings || DEFAULT_SETTINGS,
      timestamp: new Date().toISOString(),
    };
  },
};
