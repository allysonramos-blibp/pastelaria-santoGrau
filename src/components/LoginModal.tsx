import React, { useState } from 'react';
import { Eye, EyeOff, Lock, UserPlus, X } from 'lucide-react';
import { AuthUser } from '../types';
import { authService } from '../services/auth';
import { OFFICIAL_LOGO_URL } from '../data/initialData';

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ open, onClose, onSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await authService.login(identifier, password);
        if (!res.success || !res.user) {
          setError(res.error || 'Credenciais inválidas.');
          return;
        }
        setIdentifier('');
        setPassword('');
        onSuccess(res.user);
      } else {
        const res = await authService.register({
          name: name.trim(),
          email: identifier.trim(),
          whatsapp: whatsapp.trim(),
          password,
        });
        if (!res.success || !res.user) {
          setError(res.error || 'Não foi possível cadastrar sua conta.');
          return;
        }
        setName('');
        setIdentifier('');
        setWhatsapp('');
        setPassword('');
        onSuccess(res.user);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-purple-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border-2 border-purple-200 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={OFFICIAL_LOGO_URL}
              alt="Um Minuto"
              className="w-12 h-12 rounded-2xl object-cover border border-purple-200"
            />
            <div>
              <h2 className="font-display font-bold text-xl text-purple-950">
                {mode === 'login' ? 'Acessar Conta' : 'Criar Conta'}
              </h2>
              <p className="text-xs text-purple-600 font-semibold">
                {mode === 'login'
                  ? 'Clientes, assinantes Clube e equipe Um Minuto'
                  : 'Cadastre-se para salvar seus materiais e downloads'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-purple-700 hover:bg-purple-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode toggle */}
        <div className="grid grid-cols-2 bg-purple-50 p-1 rounded-2xl border border-purple-100">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-2 rounded-xl text-xs font-bold transition-all ${
              mode === 'login'
                ? 'bg-white text-purple-900 shadow-xs'
                : 'text-purple-600 hover:text-purple-900'
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-2 rounded-xl text-xs font-bold transition-all ${
              mode === 'register'
                ? 'bg-white text-purple-900 shadow-xs'
                : 'text-purple-600 hover:text-purple-900'
            }`}
          >
            Criar conta
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <>
              <div>
                <label className="text-xs font-bold text-purple-800 block mb-1">
                  Nome completo
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Professora Ana"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-purple-200 text-sm outline-none focus:border-purple-600"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-purple-800 block mb-1">
                  WhatsApp
                </label>
                <input
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-purple-200 text-sm outline-none focus:border-purple-600"
                />
              </div>
            </>
          )}

          <div>
            <label className="text-xs font-bold text-purple-800 block mb-1">
              {mode === 'login' ? 'E-mail ou usuário' : 'E-mail'}
            </label>
            <input
              type={mode === 'register' ? 'email' : 'text'}
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={mode === 'login' ? 'seuemail@exemplo.com' : 'voce@exemplo.com'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-purple-200 text-sm outline-none focus:border-purple-600"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-purple-800 block mb-1">Senha</label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                required
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Digite sua senha"
                className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-purple-200 text-sm outline-none focus:border-purple-600"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-purple-600"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-bold text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-purple font-bold text-sm py-3 rounded-xl flex items-center justify-center gap-2"
          >
            {mode === 'login' ? (
              <>
                <Lock className="w-4 h-4 text-yellow-300" />
                {loading ? 'Entrando...' : 'Entrar'}
              </>
            ) : (
              <>
                <UserPlus className="w-4 h-4 text-yellow-300" />
                {loading ? 'Criando conta...' : 'Cadastrar e entrar'}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
