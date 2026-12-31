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
  const [plan, setPlan] = useState<'mensal' | 'anual'>('anual');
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
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
        {/* Clean White Header (No solid purple gradient) */}
        <div className="bg-white border-b border-slate-200 p-5 sm:p-6 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={OFFICIAL_MASCOT_URL}
              alt="Clube Um Minuto"
              className="w-14 h-14 rounded-xl bg-[#F8FAFC] p-1 object-contain border border-slate-200 shrink-0"
            />
            <div>
              <div className="inline-flex items-center gap-1 text-[#6D28D9] text-[11px] font-bold uppercase tracking-wider mb-0.5">
                <Sparkles className="w-3.5 h-3.5" />
                Acesso Total ao Catálogo
              </div>
              <h2 className="font-display font-bold text-xl sm:text-2xl text-[#0F172A] leading-tight">
                Clube de Assinatura Um Minuto
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Baixe todos os recursos pedagógicos em PDF sem limites.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 shrink-0 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6">
          {pendingOrder ? (
            approved ? (
              <div className="text-center py-6 space-y-3">
                <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" />
                <h3 className="font-display font-bold text-xl text-[#0F172A]">
                  Assinatura Clube Ativada!
                </h3>
                <p className="text-sm text-[#475569]">
                  Todos os materiais da loja já estão liberados para você!
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="text-center space-y-1">
                  <span className="inline-flex items-center gap-1.5 bg-purple-50 text-[#6D28D9] border border-purple-200 text-xs font-bold px-3 py-1 rounded-lg tabular-nums">
                    <QrCode className="w-3.5 h-3.5" />
                    PIX Assinatura · {formatBRL(pendingOrder.total)}
                  </span>
                  <p className="text-xs text-[#475569]">
                    Pague o PIX abaixo para liberar todo o catálogo automaticamente.
                  </p>
                </div>

                {pendingOrder.pixQrCodeBase64 && (
                  <div className="flex justify-center">
                    <img
                      src={`data:image/png;base64,${pendingOrder.pixQrCodeBase64}`}
                      alt="QR Code PIX Clube Um Minuto"
                      className="w-48 h-48 rounded-xl border border-slate-200 p-2 bg-white"
                    />
                  </div>
                )}

                <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-4 space-y-3">
                  <div className="bg-white border border-slate-200 rounded-lg p-2.5 font-mono text-[11px] text-[#475569] break-all max-h-20 overflow-y-auto">
                    {activePixCode}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="w-full btn-purple font-semibold text-xs py-2.5 rounded-xl inline-flex items-center justify-center gap-1.5"
                  >
                    {copiedPix ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copiedPix ? 'Código PIX Copiado!' : 'Copiar Código PIX'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 bg-purple-50/70 border border-purple-200 rounded-xl px-4 py-3">
                  <span className="text-xs font-semibold text-[#0F172A] inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#6D28D9]" />
                    Aguardando pagamento PIX...
                  </span>
                  <button
                    type="button"
                    onClick={() => checkStatus(false)}
                    disabled={checking}
                    className="text-xs font-semibold text-[#0F172A] bg-white border border-slate-200 hover:border-[#6D28D9] px-3 py-1.5 rounded-lg inline-flex items-center gap-1 transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
                    Verificar
                  </button>
                </div>
              </div>
            )
          ) : (
            <>
              <ul className="space-y-2.5 bg-[#F8FAFC] border border-slate-200 rounded-xl p-4">
                {benefits.map((b, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm font-medium text-[#0F172A]"
                  >
                    <Check className="w-4 h-4 text-[#6D28D9] shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Plano Mensal */}
                <button
                  type="button"
                  onClick={() => setPlan('mensal')}
                  className={`p-5 rounded-xl text-left transition-all ${
                    plan === 'mensal'
                      ? 'border-2 border-[#6D28D9] bg-purple-50/40 ring-2 ring-[#6D28D9]/10'
                      : 'border border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-[#475569]">
                      Plano Mensal
                    </span>
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        plan === 'mensal' ? 'border-[#6D28D9]' : 'border-slate-300'
                      }`}
                    >
                      {plan === 'mensal' && (
                        <span className="w-2 h-2 rounded-full bg-[#6D28D9]" />
                      )}
                    </span>
                  </div>
                  <div className="font-bold text-2xl text-[#0F172A] mt-2 tabular-nums">
                    {formatBRL(settings.clubMonthlyPrice)}
                    <span className="text-xs font-medium text-[#475569] ml-0.5">/mês</span>
                  </div>
                  <div className="text-xs text-[#475569] mt-1">Cancele quando quiser</div>
                </button>

                {/* Plano Anual — Highlighted with 2px purple border & soft purple tint + #FACC15 badge */}
                <button
                  type="button"
                  onClick={() => setPlan('anual')}
                  className={`relative p-5 rounded-xl text-left transition-all border-2 border-[#6D28D9] ${
                    plan === 'anual'
                      ? 'bg-[#F5F3FF] ring-2 ring-[#6D28D9]/15'
                      : 'bg-[#F5F3FF]/60 hover:bg-[#F5F3FF]'
                  }`}
                >
                  <span className="absolute -top-2.5 right-3 bg-[#FACC15] text-[#0F172A] text-[10px] font-extrabold px-2.5 py-0.5 rounded-md shadow-xs uppercase tracking-wide">
                    Mais vantajoso
                  </span>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wide text-[#6D28D9]">
                      Plano Anual
                    </span>
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        plan === 'anual' ? 'border-[#6D28D9]' : 'border-purple-300'
                      }`}
                    >
                      {plan === 'anual' && (
                        <span className="w-2 h-2 rounded-full bg-[#6D28D9]" />
                      )}
                    </span>
                  </div>
                  <div className="font-bold text-2xl text-[#0F172A] mt-2 tabular-nums">
                    {formatBRL(settings.clubAnnualPrice)}
                    <span className="text-xs font-medium text-[#475569] ml-0.5">/ano</span>
                  </div>
                  <div className="text-xs text-[#475569] mt-1 tabular-nums">
                    Equivale a <strong className="text-[#6D28D9]">{formatBRL(settings.clubAnnualPrice / 12)}/mês</strong>
                  </div>
                </button>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-3.5 py-2.5 rounded-xl">
                  {error}
                </div>
              )}

              <button
                type="button"
                onClick={handleSubscribe}
                disabled={loading}
                className="w-full btn-purple font-semibold text-sm py-3.5 rounded-xl"
              >
                {user
                  ? loading
                    ? 'Gerando PIX da assinatura...'
                    : `Assinar Clube ${plan === 'mensal' ? 'Mensal' : 'Anual'} via PIX`
                  : 'Entrar ou criar conta para assinar'}
              </button>
              <p className="text-xs text-center text-[#475569]">
                Liberação automática após a confirmação do pagamento PIX.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
