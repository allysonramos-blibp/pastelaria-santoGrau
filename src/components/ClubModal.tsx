import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  QrCode,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { AuthUser, DigitalOrder, StoreSettings } from '../types';
import { formatBRL } from '../utils/format';
import { generatePixPayload } from '../utils/pix';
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
  const [pendingOrder, setPendingOrder] = useState<DigitalOrder | null>(null);
  const [orderCheckToken, setOrderCheckToken] = useState('');
  const [copiedPix, setCopiedPix] = useState(false);
  const [checking, setChecking] = useState(false);
  const [approved, setApproved] = useState(false);

  useEffect(() => {
    if (!open) {
      setPendingOrder(null);
      setOrderCheckToken('');
      setError('');
      setApproved(false);
    }
  }, [open]);

  const checkStatus = useCallback(
    async (silent = false) => {
      if (!pendingOrder || approved) return;
      if (!silent) setChecking(true);
      try {
        const res = await apiService.getOrderPaymentStatus(pendingOrder.id, orderCheckToken);
        if (res.paid) {
          setApproved(true);
          if (res.token && res.customer) {
            authService.saveSession(res.token, res.customer);
          }
          const refreshed = res.customer || (await authService.refreshSession());
          setTimeout(() => {
            if (refreshed) onSubscribed(refreshed);
            onClose();
          }, 900);
        }
      } catch {
        // retry on next tick
      } finally {
        if (!silent) setChecking(false);
      }
    },
    [pendingOrder, orderCheckToken, approved, onSubscribed, onClose]
  );

  useEffect(() => {
    if (!open || !pendingOrder || approved) return;
    const timer = setInterval(() => {
      checkStatus(true);
    }, 3000);
    return () => clearInterval(timer);
  }, [open, pendingOrder, approved, checkStatus]);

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
      const nameParts = (user.name || '').split(' ');
      const res = await apiService.createPixPayment({
        customerFirstName: nameParts[0] || 'Cliente',
        customerLastName: nameParts.slice(1).join(' ') || '',
        customerEmail: user.email,
        customerWhatsapp: user.whatsapp || '',
        isSubscriptionOrder: true,
        subscriptionPlan: plan,
      });
      setOrderCheckToken(res.orderCheckToken || '');
      setPendingOrder(res.order);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar o PIX da assinatura agora.'
      );
    } finally {
      setLoading(false);
    }
  };

  const activePixCode =
    pendingOrder?.pixQrCode ||
    (pendingOrder
      ? generatePixPayload({
          pixKey: settings.pixKey || '11999998888',
          merchantName: settings.storeName || 'UM MINUTO',
          merchantCity: settings.city || 'SAO PAULO',
          amount: Math.max(0.01, pendingOrder.total),
          txId: `CLUBE${pendingOrder.orderNumber}`,
        })
      : '');

  const handleCopy = () => {
    if (!activePixCode) return;
    navigator.clipboard?.writeText(activePixCode).catch(() => undefined);
    setCopiedPix(true);
    setTimeout(() => setCopiedPix(false), 2000);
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
          {pendingOrder ? (
            approved ? (
              <div className="text-center py-6 space-y-3">
                <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
                <h3 className="font-display font-bold text-xl text-emerald-900">
                  Assinatura Clube Ativada!
                </h3>
                <p className="text-sm text-emerald-700 font-semibold">
                  Todos os materiais da loja já estão liberados para você!
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="text-center space-y-1">
                  <span className="inline-flex items-center gap-1.5 bg-teal-100 text-teal-900 text-xs font-extrabold px-3 py-1 rounded-full">
                    <QrCode className="w-3.5 h-3.5" />
                    PIX Assinatura · {formatBRL(pendingOrder.total)}
                  </span>
                  <p className="text-xs text-purple-700 font-semibold">
                    Pague o PIX abaixo para liberar todo o catálogo automaticamente.
                  </p>
                </div>

                {pendingOrder.pixQrCodeBase64 && (
                  <div className="flex justify-center">
                    <img
                      src={`data:image/png;base64,${pendingOrder.pixQrCodeBase64}`}
                      alt="QR Code PIX Clube Um Minuto"
                      className="w-48 h-48 rounded-2xl border-2 border-teal-300 p-2 bg-white"
                    />
                  </div>
                )}

                <div className="bg-teal-50 border border-teal-200 rounded-2xl p-3.5 space-y-2.5">
                  <div className="bg-white border border-teal-200 rounded-xl p-2.5 font-mono text-[11px] break-all max-h-20 overflow-y-auto">
                    {activePixCode}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs py-2.5 rounded-xl inline-flex items-center justify-center gap-1.5"
                  >
                    {copiedPix ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copiedPix ? 'Código PIX Copiado!' : 'Copiar Código PIX'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 bg-purple-50 border border-purple-200 rounded-xl px-3.5 py-2.5">
                  <span className="text-xs font-bold text-purple-900 inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                    Aguardando pagamento PIX...
                  </span>
                  <button
                    type="button"
                    onClick={() => checkStatus(false)}
                    disabled={checking}
                    className="text-xs font-bold text-purple-800 bg-white border border-purple-200 px-3 py-1.5 rounded-lg inline-flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                    Verificar
                  </button>
                </div>
              </div>
            )
          ) : (
            <>
              <ul className="space-y-2">
                {benefits.map((b, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 text-sm font-semibold text-purple-900"
                  >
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
                  <div className="text-xs font-extrabold uppercase text-purple-600">
                    Plano Mensal
                  </div>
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
                    ? 'Gerando PIX da assinatura...'
                    : `Assinar Clube ${plan === 'mensal' ? 'Mensal' : 'Anual'} via PIX`
                  : 'Entrar ou criar conta para assinar'}
              </button>
              <p className="text-[11px] text-center text-purple-500">
                Liberação automática após a confirmação do pagamento PIX.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
