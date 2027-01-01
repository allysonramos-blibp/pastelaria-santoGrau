import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import {
  serverDb,
  createAuthToken,
  verifyAuthToken,
  ensureDbReady,
  flushPendingWrites,
  getStorageStatus,
} from './server-db.js';
import {
  createMercadoPagoPixPayment,
  fetchMercadoPagoPayment,
  getPublicPaymentConfig,
  isMercadoPagoConfigured,
  verifyMercadoPagoWebhookSignature,
} from './server-mercadopago.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const distDir = path.join(__dirname, 'dist');

app.set('trust proxy', 1);
app.use(express.json({ limit: '15mb' }));

// Ensure Postgres hydration before handling API requests and flush writes on serverless
app.use('/api', async (req, res, next) => {
  const isWrite = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
  const isReadOnlyPost =
    req.method === 'POST' &&
    (req.path === '/auth/login' || req.path === '/coupons/validate');
  const isMutation = isWrite && !isReadOnlyPost;
  try {
    await ensureDbReady(isMutation);
    if (process.env.VERCEL && isMutation) {
      const st = getStorageStatus();
      if (st.hasDatabaseUrl && !st.persistent) {
        return res.status(503).json({
          error: `Banco de dados indisponível: ${st.error || 'não foi possível conectar ao Postgres.'}`,
        });
      }
      const originalJson = res.json.bind(res);
      res.json = (body) => {
        flushPendingWrites().then((result) => {
          if (!result.ok && res.statusCode >= 200 && res.statusCode < 300) {
            res.status(503);
            originalJson({
              error: `Não foi possível salvar no banco de dados: ${result.error || 'verifique a conexão ou cota do Postgres.'}`,
            });
            return;
          }
          originalJson(body);
        });
        return res;
      };
    }
    next();
  } catch (err) {
    console.error('Erro ao preparar banco de dados:', err);
    next();
  }
});

function requireStaff(req, res, next) {
  const user = verifyAuthToken(req.headers['authorization'] || '');
  if (!user || (user.role !== 'ADMIN' && user.role !== 'GERENTE')) {
    return res.status(403).json({ error: 'Acesso restrito à equipe da loja.' });
  }
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  const user = verifyAuthToken(req.headers['authorization'] || '');
  if (!user || user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Acesso exclusivo da administradora (Dona da Loja).' });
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
  res.json({
    status: 'UP',
    service: 'Um Minuto API',
    storage: getStorageStatus(),
    time: new Date().toISOString(),
  });
});

// Public store sync bundle (NO sensitive user/order data!)
app.get('/api/sync', (_req, res) => {
  res.json(serverDb.getSyncBundle());
});

// Products
app.get('/api/products', (req, res) => {
  const user = verifyAuthToken(req.headers['authorization'] || '');
  const isStaff = Boolean(user && (user.role === 'ADMIN' || user.role === 'GERENTE'));
  res.json(serverDb.getProducts(isStaff));
});

app.get('/api/products/:id/file', async (req, res) => {
  const user = verifyAuthToken(req.headers['authorization'] || '');
  const result = await serverDb.getProductFile(req.params.id, user);
  if (result.error) return res.status(result.status || 403).json({ error: result.error });
  res.json(result);
});

app.post('/api/products', requireStaff, async (req, res) => {
  if (!req.body?.name) return res.status(400).json({ error: 'Nome do recurso é obrigatório.' });
  const saved = await serverDb.saveProduct(req.body);
  res.status(201).json(saved);
});

app.put('/api/products/:id', requireStaff, async (req, res) => {
  const saved = await serverDb.saveProduct({ ...req.body, id: req.params.id });
  res.json(saved);
});

app.delete('/api/products/:id', requireAdmin, (req, res) => {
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

// Payments (Mercado Pago Automatic PIX)
app.get('/api/payments/config', (_req, res) => {
  res.json({
    ...getPublicPaymentConfig(),
    storage: getStorageStatus(),
  });
});

app.post('/api/payments/pix', async (req, res) => {
  const body = req.body || {};
  const authUser = verifyAuthToken(req.headers['authorization'] || '');
  if (
    !body.customerEmail ||
    (!body.isSubscriptionOrder && (!Array.isArray(body.items) || body.items.length === 0))
  ) {
    return res.status(400).json({ error: 'E-mail e itens do pedido são obrigatórios.' });
  }

  const created = serverDb.createOrder(body, authUser);
  if (created.error) {
    return res.status(400).json({ error: created.error });
  }

  let { order } = created;
  if (order.total > 0 && isMercadoPagoConfigured()) {
    try {
      const desc =
        order.items.length === 1
          ? `Um Minuto — ${order.items[0].name}`
          : `Um Minuto — Pedido #${order.orderNumber} (${order.items.length} itens)`;
      const mp = await createMercadoPagoPixPayment({ order, description: desc });
      if (mp.configured) {
        order = serverDb.attachPaymentToOrder(order.id, {
          paymentProvider: 'mercadopago',
          mpPaymentId: mp.mpPaymentId,
          mpStatus: mp.mpStatus,
          pixQrCode: mp.pixQrCode,
          pixQrCodeBase64: mp.pixQrCodeBase64,
          pixTicketUrl: mp.pixTicketUrl,
          pixExpiresAt: mp.pixExpiresAt,
        });
      }
    } catch (err) {
      console.error('Mercado Pago PIX error:', err);
      return res.status(502).json({
        error: `Não foi possível gerar o PIX no Mercado Pago: ${err.message || 'verifique o token de acesso.'}`,
      });
    }
  }

  res.status(201).json({
    ...created,
    order,
    mercadopagoConfigured: isMercadoPagoConfigured(),
  });
});

app.get('/api/orders/:id/payment-status', async (req, res) => {
  const authUser = verifyAuthToken(req.headers['authorization'] || '');
  const checkToken = String(req.headers['x-order-token'] || req.query?.token || '');
  const rawOrder = serverDb.getOrderById(req.params.id);
  if (!rawOrder) return res.status(404).json({ error: 'Pedido não encontrado.' });

  if (!serverDb.canCheckOrder(rawOrder, authUser, checkToken)) {
    return res.status(403).json({ error: 'Acesso não autorizado a este pedido.' });
  }

  let safeOrder = { ...rawOrder };
  delete safeOrder.paymentCheckToken;
  let updatedCustomer = null;
  let newToken = null;

  if (rawOrder.status === 'pendente' && rawOrder.mpPaymentId && isMercadoPagoConfigured()) {
    try {
      const mpInfo = await fetchMercadoPagoPayment(rawOrder.mpPaymentId);
      if (
        mpInfo &&
        mpInfo.status === 'approved' &&
        (!mpInfo.externalReference || mpInfo.externalReference === rawOrder.id) &&
        mpInfo.transactionAmount >= Number(rawOrder.total || 0) - 0.01
      ) {
        const confirmed = serverDb.confirmOrderPayment(rawOrder.id, {
          mpStatus: mpInfo.status,
          mpPaymentId: mpInfo.id,
        });
        if (confirmed) {
          safeOrder = confirmed.order;
          if (
            authUser &&
            String(authUser.email || '').toLowerCase() ===
              String(rawOrder.customerEmail || '').toLowerCase() &&
            confirmed.customer
          ) {
            updatedCustomer = confirmed.customer;
            newToken = createAuthToken(confirmed.customer);
          }
        }
      } else if (mpInfo && (mpInfo.status === 'cancelled' || mpInfo.status === 'rejected')) {
        safeOrder = serverDb.updateOrderStatus(rawOrder.id, 'cancelado') || safeOrder;
      }
    } catch (err) {
      console.warn('Mercado Pago poll warning:', err.message);
    }
  }

  res.json({
    order: safeOrder,
    paid: safeOrder.status === 'pago' && Boolean(safeOrder.downloadUnlocked),
    ...(updatedCustomer ? { customer: updatedCustomer, token: newToken } : {}),
  });
});

app.post('/api/webhooks/mercadopago', async (req, res) => {
  try {
    const body = req.body || {};
    const queryId = req.query?.['data.id'] || req.query?.id || '';
    const dataId = String(body?.data?.id || queryId || '').trim();
    const topic = String(body?.type || body?.topic || req.query?.type || req.query?.topic || '');

    if (!dataId) {
      return res.status(200).json({ received: true });
    }

    const sigValid = verifyMercadoPagoWebhookSignature({
      xSignature: req.headers['x-signature'] || '',
      xRequestId: req.headers['x-request-id'] || '',
      dataId,
    });
    if (!sigValid) {
      return res.status(401).json({ error: 'Assinatura webhook inválida.' });
    }

    if (topic && topic !== 'payment') {
      return res.status(200).json({ received: true });
    }

    const mpInfo = await fetchMercadoPagoPayment(dataId);
    if (mpInfo && mpInfo.status === 'approved') {
      const targetOrder =
        (mpInfo.externalReference && serverDb.getOrderById(mpInfo.externalReference)) ||
        serverDb.getOrderByMpPaymentId(mpInfo.id);
      if (targetOrder && mpInfo.transactionAmount >= Number(targetOrder.total || 0) - 0.01) {
        serverDb.confirmOrderPayment(targetOrder.id, {
          mpStatus: mpInfo.status,
          mpPaymentId: mpInfo.id,
        });
      }
    }

    res.status(200).json({ received: true });
  } catch (err) {
    console.error('Webhook Mercado Pago error:', err);
    res.status(200).json({ received: true });
  }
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
  const authUser = verifyAuthToken(req.headers['authorization'] || '');
  if (!body.customerEmail || !Array.isArray(body.items) || body.items.length === 0) {
    return res.status(400).json({ error: 'E-mail e itens do pedido são obrigatórios.' });
  }
  const result = serverDb.createOrder(body, authUser);
  if (result.error) return res.status(400).json({ error: result.error });
  res.status(201).json(result);
});

app.patch('/api/orders/:id/status', requireStaff, (req, res) => {
  const updated = serverDb.updateOrderStatus(req.params.id, req.body?.status);
  if (!updated) return res.status(404).json({ error: 'Pedido não encontrado.' });
  res.json(updated);
});

// Admin-only manual subscription activation (customers pay via /api/payments/pix)
app.post('/api/subscriptions/activate', requireAdmin, (req, res) => {
  const targetCustomerId = req.body?.customerId;
  if (!targetCustomerId) {
    return res.status(400).json({ error: 'ID do cliente é obrigatório.' });
  }
  const updated = serverDb.activateSubscription(targetCustomerId, req.body?.plan || 'mensal');
  if (!updated) return res.status(404).json({ error: 'Cliente não encontrado.' });
  res.json({ success: true, user: updated });
});

// Messages (WhatsApp / Contact)
app.get('/api/messages', requireStaff, (_req, res) => {
  res.json(serverDb.getMessages());
});

app.post('/api/messages', (req, res) => {
  if (!req.body?.text) return res.status(400).json({ error: 'Mensagem vazia.' });
  res.status(201).json(serverDb.saveMessage(req.body));
});

// Settings (Admin-only write)
app.get('/api/settings', (_req, res) => {
  res.json(serverDb.getSettings());
});

app.put('/api/settings', requireAdmin, (req, res) => {
  res.json(serverDb.saveSettings(req.body || {}));
});

// Customers list (staff)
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

// Staff management (Admin-only)
app.get('/api/users', requireAdmin, (_req, res) => {
  res.json(serverDb.getUsers());
});

app.post('/api/users', requireAdmin, (req, res) => {
  if (!req.body?.name || !req.body?.username) {
    return res.status(400).json({ error: 'Nome e usuário são obrigatórios.' });
  }
  res.status(201).json(serverDb.saveUser(req.body));
});

app.delete('/api/users/:id', requireAdmin, (req, res) => {
  const result = serverDb.deleteUser(req.params.id, req.user?.id);
  if (result?.error) return res.status(result.status || 400).json({ error: result.error });
  res.json({ success: true });
});

// Reset demo catalog (Admin-only)
app.post('/api/reset', requireAdmin, (_req, res) => {
  res.json({ success: true, bundle: serverDb.resetDemoData() });
});

// Static frontend serving (used on Render / Node servers; Vercel serves static dist directly)
if (!process.env.VERCEL) {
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
}

export default app;
