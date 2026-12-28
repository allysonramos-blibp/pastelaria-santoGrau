import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { serverDb, createAuthToken, verifyAuthToken } from './server-db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const distDir = path.join(__dirname, 'dist');

app.use(express.json({ limit: '5mb' }));

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

function requireStaff(req, res, next) {
  const user = verifyAuthToken(req.headers['authorization'] || '');
  if (!user || (user.role !== 'ADMIN' && user.role !== 'GERENTE')) {
    return res.status(403).json({ error: 'Acesso restrito à administração.' });
  }
  req.user = user;
  next();
}

function requireAuth(req, res, next) {
  const user = verifyAuthToken(req.headers['authorization'] || '');
  if (!user) {
    return res.status(401).json({ error: 'Faça login para continuar.' });
  }
  req.user = user;
  next();
}

// Health
app.get('/api/health', (_req, res) => {
  res.json({ status: 'UP', service: 'Um Minuto API', time: new Date().toISOString() });
});

// Public store sync bundle (NO sensitive user/order data!)
app.get('/api/sync', (_req, res) => {
  res.json(serverDb.getSyncBundle());
});

// Products
app.get('/api/products', (_req, res) => {
  res.json(serverDb.getProducts());
});

app.post('/api/products', requireStaff, (req, res) => {
  if (!req.body?.name) return res.status(400).json({ error: 'Nome do recurso é obrigatório.' });
  res.status(201).json(serverDb.saveProduct(req.body));
});

app.put('/api/products/:id', requireStaff, (req, res) => {
  res.json(serverDb.saveProduct({ ...req.body, id: req.params.id }));
});

app.delete('/api/products/:id', requireStaff, (req, res) => {
  serverDb.deleteProduct(req.params.id);
  res.json({ success: true });
});

// Coupons
app.get('/api/coupons', requireStaff, (_req, res) => {
  res.json(serverDb.getCoupons());
});

app.post('/api/coupons/validate', (req, res) => {
  const { code, subtotal } = req.body || {};
  res.json(serverDb.validateCoupon(code, Number(subtotal) || 0));
});

app.post('/api/coupons', requireStaff, (req, res) => {
  if (!req.body?.code) return res.status(400).json({ error: 'Código do cupom é obrigatório.' });
  res.status(201).json(serverDb.saveCoupon(req.body));
});

app.delete('/api/coupons/:id', requireStaff, (req, res) => {
  serverDb.deleteCoupon(req.params.id);
  res.json({ success: true });
});

// Orders
app.get('/api/orders', requireStaff, (_req, res) => {
  res.json(serverDb.getOrders());
});

app.get('/api/my-orders', requireAuth, (req, res) => {
  if (req.user.role === 'ADMIN' || req.user.role === 'GERENTE') {
    return res.json(serverDb.getOrders());
  }
  res.json(serverDb.getCustomerOrders(req.user.email));
});

app.post('/api/orders', (req, res) => {
  const body = req.body || {};
  if (!body.customerEmail || !Array.isArray(body.items) || body.items.length === 0) {
    return res.status(400).json({ error: 'E-mail e itens do pedido são obrigatórios.' });
  }
  const result = serverDb.createOrder(body);
  res.status(201).json(result);
});

app.patch('/api/orders/:id/status', requireStaff, (req, res) => {
  const updated = serverDb.updateOrderStatus(req.params.id, req.body?.status);
  if (!updated) return res.status(404).json({ error: 'Pedido não encontrado.' });
  res.json(updated);
});

// Customer subscription activation
app.post('/api/subscriptions/activate', requireAuth, (req, res) => {
  const updated = serverDb.activateSubscription(req.user.id, req.body?.plan || 'mensal');
  if (!updated) return res.status(404).json({ error: 'Cliente não encontrado.' });
  const token = createAuthToken(updated);
  res.json({ success: true, user: updated, token });
});

// Messages (WhatsApp / Contact)
app.get('/api/messages', requireStaff, (_req, res) => {
  res.json(serverDb.getMessages());
});

app.post('/api/messages', (req, res) => {
  if (!req.body?.text) return res.status(400).json({ error: 'Mensagem vazia.' });
  res.status(201).json(serverDb.saveMessage(req.body));
});

// Settings
app.get('/api/settings', (_req, res) => {
  res.json(serverDb.getSettings());
});

app.put('/api/settings', requireStaff, (req, res) => {
  res.json(serverDb.saveSettings(req.body || {}));
});

// Customers list (admin only)
app.get('/api/customers', requireStaff, (_req, res) => {
  res.json(serverDb.getCustomers());
});

// Auth
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const user = serverDb.getUserByCredentials(username, password);
  if (!user) {
    return res.status(401).json({ error: 'Usuário, e-mail ou senha incorretos.' });
  }
  const token = createAuthToken(user);
  res.json({ success: true, token, user });
});

app.post('/api/auth/register', (req, res) => {
  const result = serverDb.registerCustomer(req.body || {});
  if (result.error) return res.status(400).json({ error: result.error });
  const token = createAuthToken(result.user);
  res.status(201).json({ success: true, token, user: result.user });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ success: true, user: req.user });
});

// Staff management
app.get('/api/users', requireStaff, (_req, res) => {
  res.json(serverDb.getUsers());
});

app.post('/api/users', requireStaff, (req, res) => {
  if (!req.body?.name || !req.body?.username) {
    return res.status(400).json({ error: 'Nome e usuário são obrigatórios.' });
  }
  res.status(201).json(serverDb.saveUser(req.body));
});

app.delete('/api/users/:id', requireStaff, (req, res) => {
  serverDb.deleteUser(req.params.id);
  res.json({ success: true });
});

// Reset demo catalog
app.post('/api/reset', requireStaff, (_req, res) => {
  res.json({ success: true, bundle: serverDb.resetDemoData() });
});

// Static frontend serving
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('*', (_req, res) => {
    res.send('<h1>Um Minuto — Recursos Pedagógicos</h1><p>Execute "npm run build" para gerar a versão de produção.</p>');
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor Um Minuto rodando na porta ${PORT}`);
});
