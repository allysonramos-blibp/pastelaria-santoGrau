import {
  AuthUser,
  ContactMessage,
  Coupon,
  CustomerRecord,
  DigitalOrder,
  OrderStatus,
  Product,
  StoreSettings,
  SyncBundle,
} from '../types';
import { authService } from './auth';

function authHeaders(extra: Record<string, string> = {}): HeadersInit {
  const token = authService.getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

async function handleJson<T>(res: Response): Promise<T> {
  if (res.status === 413) {
    throw new Error(
      'Arquivo muito grande para envio direto (limite 3 MB). Envie o PDF no Google Drive e cole o link no campo de download.'
    );
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string })?.error || `Erro HTTP ${res.status}`);
  }
  return data as T;
}

export const apiService = {
  async getSyncBundle(): Promise<SyncBundle> {
    const res = await fetch('/api/sync');
    return handleJson<SyncBundle>(res);
  },

  async getProducts(): Promise<Product[]> {
    const res = await fetch('/api/products', { headers: authHeaders() });
    return handleJson<Product[]>(res);
  },

  async getProductFile(id: string): Promise<{
    fileName: string;
    downloadUrl?: string;
    fileDataUrl?: string;
    bundleFiles?: Array<{
      productId: string;
      name: string;
      fileName: string;
      downloadUrl?: string;
      fileDataUrl?: string;
    }>;
  }> {
    const res = await fetch(`/api/products/${id}/file`, { headers: authHeaders() });
    return handleJson(res);
  },

  async saveProduct(product: Partial<Product>): Promise<Product> {
    const isUpdate = Boolean(product.id);
    const url = isUpdate ? `/api/products/${product.id}` : '/api/products';
    const res = await fetch(url, {
      method: isUpdate ? 'PUT' : 'POST',
      headers: authHeaders(),
      body: JSON.stringify(product),
    });
    return handleJson<Product>(res);
  },

  async deleteProduct(id: string): Promise<void> {
    const res = await fetch(`/api/products/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    await handleJson(res);
  },

  async getCoupons(): Promise<Coupon[]> {
    const res = await fetch('/api/coupons', { headers: authHeaders() });
    return handleJson<Coupon[]>(res);
  },

  async validateCoupon(
    code: string,
    subtotal: number
  ): Promise<{ valid: boolean; coupon?: Coupon; error?: string }> {
    const res = await fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, subtotal }),
    });
    return handleJson(res);
  },

  async saveCoupon(coupon: Partial<Coupon>): Promise<Coupon> {
    const res = await fetch('/api/coupons', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(coupon),
    });
    return handleJson<Coupon>(res);
  },

  async deleteCoupon(id: string): Promise<void> {
    const res = await fetch(`/api/coupons/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    await handleJson(res);
  },

  async getPaymentConfig(): Promise<{
    mercadopagoConfigured: boolean;
    webhookPath: string;
    webhookUrl: string | null;
    storage?: {
      persistent: boolean;
      mode: string;
      isServerless: boolean;
      hasDatabaseUrl: boolean;
      error?: string | null;
    };
  }> {
    const res = await fetch('/api/payments/config');
    return handleJson(res);
  },

  async createPixPayment(payload: Record<string, unknown>): Promise<{
    order: DigitalOrder;
    orderCheckToken: string;
    customer?: AuthUser | null;
    token?: string | null;
    mercadopagoConfigured: boolean;
  }> {
    const res = await fetch('/api/payments/pix', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async getOrderPaymentStatus(
    orderId: string,
    orderCheckToken?: string
  ): Promise<{
    order: DigitalOrder;
    paid: boolean;
    customer?: AuthUser | null;
    token?: string | null;
  }> {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/payment-status`, {
      headers: authHeaders(orderCheckToken ? { 'X-Order-Token': orderCheckToken } : {}),
    });
    return handleJson(res);
  },

  async createOrder(
    payload: Record<string, unknown>
  ): Promise<{ order: DigitalOrder; customer?: AuthUser | null; token?: string | null }> {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    return handleJson(res);
  },

  async getOrders(): Promise<DigitalOrder[]> {
    const res = await fetch('/api/orders', { headers: authHeaders() });
    return handleJson<DigitalOrder[]>(res);
  },

  async getMyOrders(): Promise<DigitalOrder[]> {
    const res = await fetch('/api/my-orders', { headers: authHeaders() });
    return handleJson<DigitalOrder[]>(res);
  },

  async updateOrderStatus(id: string, status: OrderStatus): Promise<DigitalOrder> {
    const res = await fetch(`/api/orders/${id}/status`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ status }),
    });
    return handleJson<DigitalOrder>(res);
  },

  async activateSubscription(
    customerId: string,
    plan: 'mensal' | 'anual'
  ): Promise<{ success: boolean; user: AuthUser }> {
    const res = await fetch('/api/subscriptions/activate', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ customerId, plan }),
    });
    return handleJson(res);
  },

  async getMessages(): Promise<ContactMessage[]> {
    const res = await fetch('/api/messages', { headers: authHeaders() });
    return handleJson<ContactMessage[]>(res);
  },

  async sendMessage(payload: {
    name: string;
    contact: string;
    text: string;
  }): Promise<ContactMessage> {
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return handleJson<ContactMessage>(res);
  },

  async getCustomers(): Promise<CustomerRecord[]> {
    const res = await fetch('/api/customers', { headers: authHeaders() });
    return handleJson<CustomerRecord[]>(res);
  },

  async saveSettings(settings: Partial<StoreSettings>): Promise<StoreSettings> {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify(settings),
    });
    return handleJson<StoreSettings>(res);
  },

  async getUsers(): Promise<AuthUser[]> {
    const res = await fetch('/api/users', { headers: authHeaders() });
    return handleJson<AuthUser[]>(res);
  },

  async saveUser(user: Partial<AuthUser> & { password?: string }): Promise<AuthUser> {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(user),
    });
    return handleJson<AuthUser>(res);
  },

  async deleteUser(id: string): Promise<void> {
    const res = await fetch(`/api/users/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    await handleJson(res);
  },

  async resetDemoData(): Promise<{ success: boolean; bundle: SyncBundle }> {
    const res = await fetch('/api/reset', {
      method: 'POST',
      headers: authHeaders(),
    });
    return handleJson(res);
  },
};
