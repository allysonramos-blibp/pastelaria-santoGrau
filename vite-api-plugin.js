import { serverDb, createAuthToken, verifyAuthToken } from './server-db.js';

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
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept');

        if (req.method === 'OPTIONS') return send(200, {});

        const [pathOnly] = url.split('?');
        const parts = pathOnly.split('/');
        const authUser = verifyAuthToken(req.headers['authorization'] || '');
        const isStaff = authUser && (authUser.role === 'ADMIN' || authUser.role === 'GERENTE');

        try {
          if (pathOnly === '/api/health' && req.method === 'GET') {
            return send(200, { status: 'UP', service: 'Um Minuto API', time: new Date().toISOString() });
          }

          if (pathOnly === '/api/sync' && req.method === 'GET') {
            return send(200, serverDb.getSyncBundle());
          }

          if (pathOnly === '/api/products') {
            if (req.method === 'GET') return send(200, serverDb.getProducts());
            if (req.method === 'POST') {
              if (!isStaff) return send(403, { error: 'Acesso restrito.' });
              const body = await readBody();
              if (!body?.name) return send(400, { error: 'Nome obrigatório.' });
              return send(201, serverDb.saveProduct(body));
            }
          }

          if (pathOnly.startsWith('/api/products/')) {
            const id = decodeURIComponent(parts[3] || '');
            if (!isStaff) return send(403, { error: 'Acesso restrito.' });
            if (req.method === 'PUT') {
              const body = await readBody();
              return send(200, serverDb.saveProduct({ ...body, id }));
            }
            if (req.method === 'DELETE') {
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
              return send(201, serverDb.createOrder(body));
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
            if (!authUser) return send(401, { error: 'Faça login.' });
            const body = await readBody();
            const updated = serverDb.activateSubscription(authUser.id, body?.plan || 'mensal');
            if (!updated) return send(404, { error: 'Cliente não encontrado.' });
            return send(200, { success: true, user: updated, token: createAuthToken(updated) });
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
              if (!isStaff) return send(403, { error: 'Acesso restrito.' });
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
            if (!isStaff) return send(403, { error: 'Acesso restrito.' });
            if (req.method === 'GET') return send(200, serverDb.getUsers());
            if (req.method === 'POST') return send(201, serverDb.saveUser(await readBody()));
          }

          if (pathOnly.startsWith('/api/users/') && req.method === 'DELETE') {
            if (!isStaff) return send(403, { error: 'Acesso restrito.' });
            serverDb.deleteUser(decodeURIComponent(parts[3] || ''));
            return send(200, { success: true });
          }

          if (pathOnly === '/api/reset' && req.method === 'POST') {
            if (!isStaff) return send(403, { error: 'Acesso restrito.' });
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
