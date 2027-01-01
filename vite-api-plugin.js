import { serverDb, createAuthToken, verifyAuthToken, getStorageStatus } from './server-db.js';
import {
  createMercadoPagoPixPayment,
  fetchMercadoPagoPayment,
  getPublicPaymentConfig,
  isMercadoPagoConfigured,
  verifyMercadoPagoWebhookSignature,
} from './server-mercadopago.js';

export function viteApiPlugin() {
  return {
    name: 'vite-api-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '';
        if (!url.startsWith('/api')) return next();

        const readBody = () =>
          new Promise((resolve) => {
            let body = '';
            req.on('data', (chunk) => {
              body += chunk;
            });
            req.on('end', () => {
              try {
                resolve(body ? JSON.parse(body) : {});
              } catch {
                resolve({});
              }
            });
          });

        const send = (status, payload) => {
          res.statusCode = status;
          res.end(JSON.stringify(payload));
        };

        res.setHeader('Content-Type', 'application/json');

        if (req.method === 'OPTIONS') return send(200, {});

        const [pathOnly, queryString = ''] = url.split('?');
        const queryParams = new URLSearchParams(queryString);
        const parts = pathOnly.split('/');
        const authUser = verifyAuthToken(req.headers['authorization'] || '');
        const isAdmin = Boolean(authUser && authUser.role === 'ADMIN');
        const isStaff = Boolean(authUser && (authUser.role === 'ADMIN' || authUser.role === 'GERENTE'));

        try {
          if (pathOnly === '/api/health' && req.method === 'GET') {
            return send(200, {
              status: 'UP',
              service: 'Um Minuto API',
              storage: getStorageStatus(),
              time: new Date().toISOString(),
            });
          }

          if (pathOnly === '/api/sync' && req.method === 'GET') {
            return send(200, serverDb.getSyncBundle());
          }

          if (pathOnly === '/api/products') {
            if (req.method === 'GET') return send(200, serverDb.getProducts(Boolean(isStaff)));
            if (req.method === 'POST') {
              if (!isStaff) return send(403, { error: 'Acesso restrito.' });
              const body = await readBody();
              if (!body?.name) return send(400, { error: 'Nome obrigatório.' });
              return send(201, await serverDb.saveProduct(body));
            }
          }

          if (pathOnly.startsWith('/api/products/') && parts[4] === 'file' && req.method === 'GET') {
            const id = decodeURIComponent(parts[3] || '');
            const result = await serverDb.getProductFile(id, authUser);
            if (result.error) return send(result.status || 403, { error: result.error });
            return send(200, result);
          }

          if (pathOnly.startsWith('/api/products/')) {
            const id = decodeURIComponent(parts[3] || '');
            if (req.method === 'PUT') {
              if (!isStaff) return send(403, { error: 'Acesso restrito.' });
              const body = await readBody();
              return send(200, await serverDb.saveProduct({ ...body, id }));
            }
            if (req.method === 'DELETE') {
              if (!isAdmin) return send(403, { error: 'Acesso exclusivo da administradora (Dona da Loja).' });
              serverDb.deleteProduct(id);
              return send(200, { success: true });
            }
          }

          if (pathOnly === '/api/coupons/validate' && req.method === 'POST') {
            const body = await readBody();
            return send(200, serverDb.validateCoupon(body?.code, Number(body?.subtotal) || 0));
          }

          if (pathOnly === '/api/coupons') {
            if (!isStaff) return send(403, { error: 'Acesso restrito.' });
            if (req.method === 'GET') return send(200, serverDb.getCoupons());
            if (req.method === 'POST') return send(201, serverDb.saveCoupon(await readBody()));
          }

          if (pathOnly.startsWith('/api/coupons/') && req.method === 'DELETE') {
            if (!isStaff) return send(403, { error: 'Acesso restrito.' });
            serverDb.deleteCoupon(decodeURIComponent(parts[3] || ''));
            return send(200, { success: true });
          }

          if (pathOnly === '/api/payments/config' && req.method === 'GET') {
            return send(200, { ...getPublicPaymentConfig(), storage: getStorageStatus() });
          }

          if (pathOnly === '/api/payments/pix' && req.method === 'POST') {
            const body = await readBody();
            if (
              !body?.customerEmail ||
              (!body?.isSubscriptionOrder && (!Array.isArray(body?.items) || body.items.length === 0))
            ) {
              return send(400, { error: 'E-mail e itens são obrigatórios.' });
            }
            const created = serverDb.createOrder(body, authUser);
            if (created.error) return send(400, { error: created.error });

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
                return send(502, {
                  error: `Não foi possível gerar o PIX no Mercado Pago: ${err.message || 'verifique o token.'}`,
                });
              }
            }
            return send(201, {
              ...created,
              order,
              mercadopagoConfigured: isMercadoPagoConfigured(),
            });
          }

          if (pathOnly.startsWith('/api/orders/') && parts[4] === 'payment-status' && req.method === 'GET') {
            const orderId = decodeURIComponent(parts[3] || '');
            const checkToken = String(
              req.headers['x-order-token'] || queryParams.get('token') || ''
            );
            const rawOrder = serverDb.getOrderById(orderId);
            if (!rawOrder) return send(404, { error: 'Pedido não encontrado.' });
            if (!serverDb.canCheckOrder(rawOrder, authUser, checkToken)) {
              return send(403, { error: 'Acesso não autorizado a este pedido.' });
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

            return send(200, {
              order: safeOrder,
              paid: safeOrder.status === 'pago' && Boolean(safeOrder.downloadUnlocked),
              ...(updatedCustomer ? { customer: updatedCustomer, token: newToken } : {}),
            });
          }

          if (pathOnly === '/api/webhooks/mercadopago' && req.method === 'POST') {
            const body = await readBody();
            const dataId = String(
              body?.data?.id || queryParams.get('data.id') || queryParams.get('id') || ''
            ).trim();
            const topic = String(
              body?.type || body?.topic || queryParams.get('type') || queryParams.get('topic') || ''
            );

            if (dataId) {
              const sigValid = verifyMercadoPagoWebhookSignature({
                xSignature: req.headers['x-signature'] || '',
                xRequestId: req.headers['x-request-id'] || '',
                dataId,
              });
              if (!sigValid) return send(401, { error: 'Assinatura webhook inválida.' });
              if (!topic || topic === 'payment') {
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
              }
            }
            return send(200, { received: true });
          }

          if (pathOnly === '/api/orders') {
            if (req.method === 'GET') {
              if (!isStaff) return send(403, { error: 'Acesso restrito.' });
              return send(200, serverDb.getOrders());
            }
            if (req.method === 'POST') {
              const body = await readBody();
              if (!body?.customerEmail || !Array.isArray(body?.items) || body.items.length === 0) {
                return send(400, { error: 'E-mail e itens são obrigatórios.' });
              }
              const result = serverDb.createOrder(body, authUser);
              if (result.error) return send(400, { error: result.error });
              return send(201, result);
            }
          }

          if (pathOnly === '/api/my-orders' && req.method === 'GET') {
            if (!authUser) return send(401, { error: 'Faça login.' });
            if (isStaff) return send(200, serverDb.getOrders());
            return send(200, serverDb.getCustomerOrders(authUser.email));
          }

          if (pathOnly.startsWith('/api/orders/') && parts[4] === 'status' && req.method === 'PATCH') {
            if (!isStaff) return send(403, { error: 'Acesso restrito.' });
            const body = await readBody();
            const updated = serverDb.updateOrderStatus(decodeURIComponent(parts[3] || ''), body?.status);
            return updated ? send(200, updated) : send(404, { error: 'Pedido não encontrado.' });
          }

          if (pathOnly === '/api/subscriptions/activate' && req.method === 'POST') {
            if (!isAdmin) return send(403, { error: 'Acesso exclusivo da administradora (Dona da Loja).' });
            const body = await readBody();
            if (!body?.customerId) return send(400, { error: 'ID do cliente é obrigatório.' });
            const updated = serverDb.activateSubscription(body.customerId, body?.plan || 'mensal');
            if (!updated) return send(404, { error: 'Cliente não encontrado.' });
            return send(200, { success: true, user: updated });
          }

          if (pathOnly === '/api/messages') {
            if (req.method === 'GET') {
              if (!isStaff) return send(403, { error: 'Acesso restrito.' });
              return send(200, serverDb.getMessages());
            }
            if (req.method === 'POST') {
              const body = await readBody();
              if (!body?.text) return send(400, { error: 'Mensagem vazia.' });
              return send(201, serverDb.saveMessage(body));
            }
          }

          if (pathOnly === '/api/customers' && req.method === 'GET') {
            if (!isStaff) return send(403, { error: 'Acesso restrito.' });
            return send(200, serverDb.getCustomers());
          }

          if (pathOnly === '/api/settings') {
            if (req.method === 'GET') return send(200, serverDb.getSettings());
            if (req.method === 'PUT' || req.method === 'POST') {
              if (!isAdmin) return send(403, { error: 'Acesso exclusivo da administradora (Dona da Loja).' });
              return send(200, serverDb.saveSettings(await readBody()));
            }
          }

          if (pathOnly === '/api/auth/login' && req.method === 'POST') {
            const { username, password } = await readBody();
            const user = serverDb.getUserByCredentials(username, password);
            if (!user) return send(401, { error: 'Usuário, e-mail ou senha incorretos.' });
            return send(200, { success: true, token: createAuthToken(user), user });
          }

          if (pathOnly === '/api/auth/register' && req.method === 'POST') {
            const result = serverDb.registerCustomer(await readBody());
            if (result.error) return send(400, { error: result.error });
            return send(201, { success: true, token: createAuthToken(result.user), user: result.user });
          }

          if (pathOnly === '/api/auth/me' && req.method === 'GET') {
            if (!authUser) return send(401, { error: 'Sessão inválida.' });
            return send(200, { success: true, user: authUser });
          }

          if (pathOnly === '/api/users') {
            if (!isAdmin) return send(403, { error: 'Acesso exclusivo da administradora (Dona da Loja).' });
            if (req.method === 'GET') return send(200, serverDb.getUsers());
            if (req.method === 'POST') return send(201, serverDb.saveUser(await readBody()));
          }

          if (pathOnly.startsWith('/api/users/') && req.method === 'DELETE') {
            if (!isAdmin) return send(403, { error: 'Acesso exclusivo da administradora (Dona da Loja).' });
            const result = serverDb.deleteUser(decodeURIComponent(parts[3] || ''), authUser?.id);
            if (result?.error) return send(result.status || 400, { error: result.error });
            return send(200, { success: true });
          }

          if (pathOnly === '/api/reset' && req.method === 'POST') {
            if (!isAdmin) return send(403, { error: 'Acesso exclusivo da administradora (Dona da Loja).' });
            return send(200, { success: true, bundle: serverDb.resetDemoData() });
          }

          return next();
        } catch (err) {
          console.error('API Error:', err);
          return send(500, { error: 'Erro interno na API' });
        }
      });
    },
  };
}
