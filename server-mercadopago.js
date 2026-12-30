import crypto from 'crypto';

const MP_API_BASE = 'https://api.mercadopago.com';

export function isMercadoPagoConfigured() {
  return Boolean(String(process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim());
}

function getAccessToken() {
  return String(process.env.MERCADOPAGO_ACCESS_TOKEN || '').trim();
}

function getWebhookUrl() {
  const appUrl = String(process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (!appUrl || !/^https:\/\//i.test(appUrl)) return undefined;
  return `${appUrl}/api/webhooks/mercadopago`;
}

export function getPublicPaymentConfig() {
  return {
    mercadopagoConfigured: isMercadoPagoConfigured(),
    webhookPath: '/api/webhooks/mercadopago',
    webhookUrl: getWebhookUrl() || null,
  };
}

export async function createMercadoPagoPixPayment({ order, description }) {
  const token = getAccessToken();
  if (!token) {
    return { configured: false };
  }

  const amount = Number(Number(order.total || 0).toFixed(2));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Valor inválido para pagamento PIX.');
  }

  const notificationUrl = getWebhookUrl();
  const payload = {
    transaction_amount: amount,
    description: String(description || `Pedido #${order.orderNumber} — Um Minuto`).slice(0, 200),
    payment_method_id: 'pix',
    external_reference: String(order.id),
    payer: {
      email: String(order.customerEmail || '').trim().toLowerCase(),
      first_name: String(order.customerFirstName || 'Cliente').trim().slice(0, 60),
      last_name: String(order.customerLastName || 'Um Minuto').trim().slice(0, 60),
    },
    ...(notificationUrl ? { notification_url: notificationUrl } : {}),
  };

  const res = await fetch(`${MP_API_BASE}/v1/payments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'X-Idempotency-Key': String(order.id),
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      data?.message ||
      data?.cause?.[0]?.description ||
      `Erro Mercado Pago (HTTP ${res.status})`;
    throw new Error(msg);
  }

  const txData = data?.point_of_interaction?.transaction_data || {};
  return {
    configured: true,
    mpPaymentId: String(data.id || ''),
    mpStatus: String(data.status || 'pending'),
    pixQrCode: String(txData.qr_code || ''),
    pixQrCodeBase64: String(txData.qr_code_base64 || ''),
    pixTicketUrl: String(txData.ticket_url || ''),
    pixExpiresAt: data.date_of_expiration || null,
  };
}

export async function fetchMercadoPagoPayment(mpPaymentId) {
  const token = getAccessToken();
  if (!token) return null;

  const cleanId = String(mpPaymentId || '').trim();
  if (!/^[0-9]{4,30}$/.test(cleanId)) {
    return null;
  }

  const res = await fetch(`${MP_API_BASE}/v1/payments/${encodeURIComponent(cleanId)}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    },
  });

  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  if (!data || !data.id) return null;

  return {
    id: String(data.id),
    status: String(data.status || ''),
    statusDetail: String(data.status_detail || ''),
    externalReference: String(data.external_reference || ''),
    transactionAmount: Number(data.transaction_amount || 0),
  };
}

export function verifyMercadoPagoWebhookSignature({ xSignature, xRequestId, dataId }) {
  const secret = String(process.env.MERCADOPAGO_WEBHOOK_SECRET || '').trim();
  if (!secret) {
    // When webhook secret is not configured, caller still re-verifies payment via MP REST API
    return true;
  }
  if (!xSignature || !dataId) return false;

  const parts = String(xSignature)
    .split(',')
    .reduce((acc, part) => {
      const [k, v] = part.split('=').map((s) => s.trim());
      if (k && v) acc[k] = v;
      return acc;
    }, {});

  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  const manifest = `id:${String(dataId).toLowerCase()};request-id:${String(xRequestId || '')};ts:${ts};`;
  const expected = crypto.createHmac('sha256', secret).update(manifest).digest('hex');

  const sigBuf = Buffer.from(v1, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}
