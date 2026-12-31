import { AuthUser } from '../types';

const LEGACY_SESSION_KEY = 'um_minuto_session_v1';

interface StoredSession {
  token: string;
  user: AuthUser;
}

let memorySession: StoredSession | null = null;

// Clean up any legacy token previously saved in localStorage
try {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(LEGACY_SESSION_KEY);
  }
} catch {
  // ignore storage access errors
}

function readSession(): StoredSession | null {
  return memorySession;
}

export const authService = {
  getSession(): StoredSession | null {
    return readSession();
  },

  getCurrentUser(): AuthUser | null {
    return readSession()?.user || null;
  },

  getToken(): string | null {
    return readSession()?.token || null;
  },

  saveSession(token: string, user: AuthUser): void {
    memorySession = { token, user };
  },

  clearSession(): void {
    memorySession = null;
  },

  isAdmin(user: AuthUser | null = null): boolean {
    const target = user || readSession()?.user;
    return target?.role === 'ADMIN';
  },

  isStaff(user: AuthUser | null = null): boolean {
    const target = user || readSession()?.user;
    return target?.role === 'ADMIN' || target?.role === 'GERENTE';
  },

  async login(
    username: string,
    password: string
  ): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
    const cleanUser = username.trim();
    const cleanPass = password.trim();
    if (!cleanUser || !cleanPass) {
      return { success: false, error: 'Informe seu e-mail/usuário e senha.' };
    }

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUser, password: cleanPass }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        return {
          success: false,
          error: 'O servidor da loja não respondeu neste endereço. Atualize o deploy no Vercel e tente novamente.',
        };
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.token || !data?.user) {
        return {
          success: false,
          error: data?.error || 'Usuário, e-mail ou senha incorretos.',
        };
      }
      this.saveSession(data.token, data.user);
      return { success: true, user: data.user };
    } catch {
      return {
        success: false,
        error: 'Não foi possível conectar ao servidor de autenticação. Tente novamente.',
      };
    }
  },

  async register(payload: {
    name: string;
    email: string;
    whatsapp?: string;
    password: string;
  }): Promise<{ success: boolean; user?: AuthUser; error?: string }> {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        return {
          success: false,
          error: 'O servidor da loja não respondeu neste endereço. Atualize o deploy no Vercel e tente novamente.',
        };
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.token || !data?.user) {
        return {
          success: false,
          error: data?.error || 'Não foi possível criar sua conta agora.',
        };
      }
      this.saveSession(data.token, data.user);
      return { success: true, user: data.user };
    } catch {
      return {
        success: false,
        error: 'Erro de conexão ao criar conta. Tente novamente.',
      };
    }
  },

  async refreshSession(): Promise<AuthUser | null> {
    const token = this.getToken();
    if (!token) return null;
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        this.clearSession();
        return null;
      }
      const data = await res.json().catch(() => ({}));
      if (data?.user) {
        this.saveSession(token, data.user);
        return data.user as AuthUser;
      }
      return null;
    } catch {
      return this.getCurrentUser();
    }
  },

  logout(): void {
    this.clearSession();
  },
};
