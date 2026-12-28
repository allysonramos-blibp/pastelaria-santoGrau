import React, { useState } from 'react';
import { Check, Sparkles, X } from 'lucide-react';
import { AuthUser, StoreSettings } from '../types';
import { formatBRL } from '../utils/format';
import { apiService } from '../services/api';
import { authService } from '../services/auth';
import { OFFICIAL_MASCOT_URL } from '../data/initialData';

interface ClubModalProps {
  open: boolean;
  settings: StoreSettings;
  user: AuthUser | null;
  onClose: () => void;
  onOpenLogin: () => void;
  onSubscribed: (user: AuthUser) => void;
}

export const ClubModal: React.FC<ClubModalProps> = ({
  open,
  settings,
  user,
  onClose,
  onOpenLogin,
  onSubscribed,
}) => {
  const [plan, setPlan] = useState<'mensal' | 'anual'>('mensal');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const benefits = [
    'Acesso ilimitado a todos os recursos pedagógicos em PDF',
    'Novidades exclusivas adicionadas toda semana',
    'Materiais alinhados à BNCC e Educação Especial',
    'Cartões de Oração, Motivação e Humor para professoras',
    'Download imediato sem limite de impressões',
  ];

  const handleSubscribe = async () => {
    setError('');
    if (!user) {
      onClose();
      onOpenLogin();
      return;
    }
    setLoading(true);
    try {
      const res = await apiService.activateSubscription(plan);
      if (res.token && res.user) {
        authService.saveSession(res.token, res.user);
        onSubscribed(res.user);
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível ativar sua assinatura agora.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-purple-950/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border-2 border-purple-200 max-h-[92vh] overflow-y-auto">
        <div className="bg-gradient-to-r from-purple-700 via-violet-700 to-fuchsia-600 p-5 sm:p-6 text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={OFFICIAL_MASCOT_URL}
              alt="Clube Um Minuto"
              className="w-16 h-16 rounded-2xl bg-white p-1 object-contain border-2 border-yellow-300 shrink-0"
            />
            <div>
              <div className="inline-flex items-center gap-1 bg-yellow-300 text-purple-950 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase mb-1">
                <Sparkles className="w-3 h-3" />
                Acesso Total
              </div>
              <h2 className="font-display font-bold text-xl sm:text-2xl leading-tight">
                Clube de Assinatura Um Minuto
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <ul className="space-y-2">
            {benefits.map((b, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm font-semibold text-purple-900">
                <Check className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <span>{b}</span>
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setPlan('mensal')}
              className={`p-4 rounded-2xl border-2 text-left transition-all ${
                plan === 'mensal'
                  ? 'border-purple-600 bg-purple-50 shadow-sm'
                  : 'border-purple-200 hover:border-purple-400'
              }`}
            >
              <div className="text-xs font-extrabold uppercase text-purple-600">Plano Mensal</div>
              <div className="font-mono font-bold text-2xl text-purple-950 mt-1">
                {formatBRL(settings.clubMonthlyPrice)}
                <span className="text-xs font-sans font-semibold text-purple-600">/mês</span>
              </div>
              <div className="text-xs text-purple-700 mt-1">Cancele quando quiser</div>
            </button>

            <button
              type="button"
              onClick={() => setPlan('anual')}
              className={`relative p-4 rounded-2xl border-2 text-left transition-all ${
                plan === 'anual'
                  ? 'border-pink-500 bg-pink-50 shadow-sm'
                  : 'border-purple-200 hover:border-pink-300'
              }`}
            >
              <span className="absolute -top-2.5 right-3 bg-yellow-300 text-purple-950 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                Mais vantajoso
              </span>
              <div className="text-xs font-extrabold uppercase text-pink-600">Plano Anual</div>
              <div className="font-mono font-bold text-2xl text-purple-950 mt-1">
                {formatBRL(settings.clubAnnualPrice)}
                <span className="text-xs font-sans font-semibold text-purple-600">/ano</span>
              </div>
              <div className="text-xs text-purple-700 mt-1">
                Equivale a {formatBRL(settings.clubAnnualPrice / 12)}/mês
              </div>
            </button>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-bold px-3.5 py-2.5 rounded-xl">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleSubscribe}
            disabled={loading}
            className="w-full btn-yellow font-bold text-base py-3.5 rounded-2xl"
          >
            {user
              ? loading
                ? 'Ativando seu acesso...'
                : `Ativar Clube ${plan === 'mensal' ? 'Mensal' : 'Anual'} (Demonstração)`
              : 'Entrar ou criar conta para assinar'}
          </button>
          <p className="text-[11px] text-center text-purple-500">
            Modo demonstrativo: a ativação libera instantaneamente todos os downloads do catálogo para teste.
          </p>
        </div>
      </div>
    </div>
  );
};
