import { AuthUser } from '../types';

const SESSION_KEY = 'um_minuto_session_v1';

interface StoredSession {
  token: string;
  user: AuthUser;
}

function readSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.token || !parsed?.user) return null;
    return parsed as StoredSession;
  } catch {
    return null;
  }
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
    localStorage.setItem(SESSION_KEY, JSON.stringify({ token, user }));
  },

  clearSession(): void {
    localStorage.removeItem(SESSION_KEY);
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
