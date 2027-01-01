import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  MessageCircle,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  AuthUser,
  CartItem,
  Coupon,
  DigitalOrder,
  Product,
  StoreSettings,
} from '../types';
import { formatBRL } from '../utils/format';
import { generatePixPayload } from '../utils/pix';
import { ProductCoverVisual } from './ProductCoverVisual';
import { apiService } from '../services/api';
import { authService } from '../services/auth';

interface CheckoutViewProps {
  items: CartItem[];
  products: Product[];
  settings: StoreSettings;
  user: AuthUser | null;
  appliedCoupon: Coupon | null;
  couponError: string | null;
  onApplyCoupon: (code: string) => Promise<void>;
  onRemoveCoupon: () => void;
  onBack: () => void;
  onOpenLogin: () => void;
  onOrderCompleted: (result: {
    order: DigitalOrder;
    customer?: AuthUser | null;
    token?: string | null;
  }) => void;
}

export const CheckoutView: React.FC<CheckoutViewProps> = ({
  items,
  products,
  settings,
  user,
  appliedCoupon,
  couponError,
  onApplyCoupon,
  onRemoveCoupon,
  onBack,
  onOpenLogin,
  onOrderCompleted,
}) => {
  const nameParts = (user?.name || '').split(' ');
  const [email, setEmail] = useState(user?.email || '');
  const [confirmEmail, setConfirmEmail] = useState(user?.email || '');
  const [whatsapp, setWhatsapp] = useState(user?.whatsapp || '');
  const [firstName, setFirstName] = useState(nameParts[0] || '');
  const [lastName, setLastName] = useState(nameParts.slice(1).join(' ') || '');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [bumpAdded, setBumpAdded] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [copiedPix, setCopiedPix] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Live Mercado Pago PIX state
  const [mpConfigured, setMpConfigured] = useState<boolean | null>(null);
  const [pendingOrder, setPendingOrder] = useState<DigitalOrder | null>(null);
  const [orderCheckToken, setOrderCheckToken] = useState<string>('');
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [paymentApproved, setPaymentApproved] = useState(false);

  useEffect(() => {
    apiService
      .getPaymentConfig()
      .then((cfg) => setMpConfigured(cfg.mercadopagoConfigured))
      .catch(() => setMpConfigured(false));
  }, []);

  const bumpProduct = useMemo(() => {
    const found =
      products.find((p) => p.id === settings.orderBumpProductId) ||
      products.find((p) => p.isOrderBump);
    if (!found) return null;
    if (items.some((i) => i.productId === found.id)) return null;
    return found;
  }, [products, settings.orderBumpProductId, items]);

  const bumpDiscount = settings.orderBumpDiscountPercent || 20;
  const bumpPrice = bumpProduct
    ? Number((bumpProduct.price * (1 - bumpDiscount / 100)).toFixed(2))
    : 0;

  const itemsSubtotal = items.reduce((sum, i) => sum + i.totalPrice, 0);
  const subtotal = itemsSubtotal + (bumpAdded && bumpProduct ? bumpPrice : 0);
  const couponDiscount = appliedCoupon ? (subtotal * appliedCoupon.discountPercent) / 100 : 0;
  const finalTotal = Math.max(0, subtotal - couponDiscount);

  const fallbackPixPayload = useMemo(() => {
    if (!pendingOrder) return '';
    return generatePixPayload({
      pixKey: settings.pixKey || '11999998888',
      merchantName: settings.storeName || 'UM MINUTO',
      merchantCity: settings.city || 'SAO PAULO',
      amount: Math.max(0.01, pendingOrder.total),
      txId: `UM${pendingOrder.orderNumber}`,
    });
  }, [pendingOrder, settings.pixKey, settings.storeName, settings.city]);

  const activePixCode = pendingOrder?.pixQrCode || fallbackPixPayload;

  const handleCopyPix = () => {
    if (!activePixCode) return;
    navigator.clipboard?.writeText(activePixCode).catch(() => undefined);
    setCopiedPix(true);
    setTimeout(() => setCopiedPix(false), 2200);
  };

  const checkPaymentNow = useCallback(
    async (silent = false) => {
      if (!pendingOrder || paymentApproved) return;
      if (!silent) setCheckingStatus(true);
      try {
        const res = await apiService.getOrderPaymentStatus(pendingOrder.id, orderCheckToken);
        if (res.paid) {
          setPaymentApproved(true);
          setTimeout(() => {
            onOrderCompleted({
              order: res.order,
              customer: res.customer || null,
              token: res.token || null,
            });
          }, 900);
        } else if (res.order.status === 'cancelado') {
          setError('Este pagamento PIX expirou ou foi cancelado. Gere um novo código PIX.');
          setPendingOrder(null);
        }
      } catch {
        // retry on next interval
      } finally {
        if (!silent) setCheckingStatus(false);
      }
    },
    [pendingOrder, orderCheckToken, paymentApproved, onOrderCompleted]
  );

  // Automatic polling every 3s while waiting for PIX approval
  useEffect(() => {
    if (!pendingOrder || paymentApproved) return;
    const timer = setInterval(() => {
      checkPaymentNow(true);
    }, 3000);
    return () => clearInterval(timer);
  }, [pendingOrder, paymentApproved, checkPaymentNow]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (items.length === 0) {
      setError('Sua sacola está vazia.');
      return;
    }
    if (!email.trim() || !confirmEmail.trim()) {
      setError('Informe e confirme seu e-mail para liberar seus downloads.');
      return;
    }
    if (email.trim().toLowerCase() !== confirmEmail.trim().toLowerCase()) {
      setError('Os e-mails digitados não coincidem. Verifique antes de continuar.');
      return;
    }
    if (!firstName.trim()) {
      setError('Informe seu primeiro nome.');
      return;
    }
    if (!user && password.trim().length < 4) {
      setError('Crie uma senha com pelo menos 4 caracteres para acessar seus arquivos.');
      return;
    }

    const orderItems: Array<{ id: string; productId: string; quantity: number; isBump?: boolean }> =
      items.map((i) => ({
        id: i.id,
        productId: i.productId,
        quantity: i.quantity,
      }));

    if (bumpAdded && bumpProduct) {
      orderItems.push({
        id: `bump-${bumpProduct.id}`,
        productId: bumpProduct.id,
        quantity: 1,
        isBump: true,
      });
    }

    setSubmitting(true);
    try {
      const result = await apiService.createPixPayment({
        customerFirstName: firstName.trim(),
        customerLastName: lastName.trim(),
        customerEmail: email.trim().toLowerCase(),
        customerWhatsapp: whatsapp.trim(),
        customerPassword: password.trim() || undefined,
        items: orderItems,
        couponCode: appliedCoupon?.code || null,
      });

      if (result.token && result.customer) {
        authService.saveSession(result.token, result.customer);
      }

      if (result.order.status === 'pago' && result.order.downloadUnlocked) {
        onOrderCompleted(result);
        return;
      }

      setMpConfigured(result.mercadopagoConfigured);
      setOrderCheckToken(result.orderCheckToken || '');
      setPendingOrder(result.order);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar seu código PIX agora. Tente novamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // STEP 2: Live PIX QR Code & Automatic Confirmation Screen
  if (pendingOrder) {
    const cleanPhone = String(settings.whatsappNumber || '').replace(/\D/g, '');
    const waText = encodeURIComponent(
      `Olá! Acabei de fazer o PIX do pedido #${pendingOrder.orderNumber} (${formatBRL(pendingOrder.total)}) — e-mail: ${pendingOrder.customerEmail}. Segue o comprovante:`
    );
    const waUrl = cleanPhone ? `https://wa.me/${cleanPhone}?text=${waText}` : '';

    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-5">
        <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
          {paymentApproved ? (
            <div className="text-center py-6 space-y-3">
              <div className="w-16 h-16 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <h2 className="font-display font-bold text-2xl text-[#0F172A]">
                Pagamento PIX Aprovado!
              </h2>
              <p className="text-sm text-[#475569]">
                Liberando seus arquivos e redirecionando para a Página de Downloads...
              </p>
            </div>
          ) : (
            <>
              <div className="text-center space-y-2">
                <span className="inline-flex items-center gap-1.5 bg-[#F5F3FF] text-[#6D28D9] border border-purple-200 text-xs font-bold px-3 py-1 rounded-lg tabular-nums">
                  <QrCode className="w-3.5 h-3.5" />
                  Pedido #{pendingOrder.orderNumber} · {formatBRL(pendingOrder.total)}
                </span>
                <h1 className="font-display font-bold text-2xl text-[#0F172A]">
                  Pague com PIX para liberar seus PDFs
                </h1>
                <p className="text-xs sm:text-sm text-[#475569]">
                  {pendingOrder.paymentProvider === 'mercadopago'
                    ? 'Escaneie o QR Code ou copie o código abaixo. Assim que o PIX cair, o download libera automaticamente na sua tela.'
                    : 'Copie o código PIX abaixo para pagar. Assim que o pagamento for confirmado, seus arquivos liberam na sua Página de Downloads.'}
                </p>
              </div>

              {pendingOrder.pixQrCodeBase64 && (
                <div className="flex flex-col items-center justify-center gap-2 py-2">
                  <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
                    <img
                      src={`data:image/png;base64,${pendingOrder.pixQrCodeBase64}`}
                      alt="QR Code PIX Mercado Pago"
                      className="w-52 h-52 sm:w-56 sm:h-56 object-contain"
                    />
                  </div>
                  <span className="text-xs font-medium text-[#475569] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#6D28D9]" />
                    PIX Oficial Mercado Pago — aprovação em segundos
                  </span>
                </div>
              )}

              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F172A]">
                    Código PIX Copia e Cola
                  </span>
                  <span className="text-xs font-bold text-[#6D28D9] tabular-nums">
                    {formatBRL(pendingOrder.total)}
                  </span>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-3 font-mono text-[11px] text-[#475569] break-all max-h-24 overflow-y-auto select-all">
                  {activePixCode}
                </div>
                <button
                  type="button"
                  onClick={handleCopyPix}
                  className="w-full btn-purple font-semibold text-sm py-3 rounded-xl flex items-center justify-center gap-2"
                >
                  {copiedPix ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copiedPix ? 'Código PIX Copiado!' : 'Copiar Código PIX'}
                </button>
              </div>

              <div className="rounded-xl bg-[#F5F3FF] border border-purple-200 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs font-semibold text-[#0F172A]">
                  <Loader2 className="w-4 h-4 text-[#6D28D9] animate-spin shrink-0" />
                  <span>
                    {pendingOrder.paymentProvider === 'mercadopago'
                      ? 'Aguardando confirmação automática do PIX...'
                      : 'Aguardando confirmação do pagamento...'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => checkPaymentNow(false)}
                  disabled={checkingStatus}
                  className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-[#0F172A] text-xs font-semibold px-3.5 py-2 rounded-lg shrink-0 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingStatus ? 'animate-spin' : ''}`} />
                  {checkingStatus ? 'Verificando...' : 'Já paguei — verificar'}
                </button>
              </div>

              {pendingOrder.paymentProvider !== 'mercadopago' && waUrl && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-2.5 text-center">
                  <p className="text-xs font-semibold text-amber-900 flex items-center justify-center gap-1.5">
                    <Clock className="w-4 h-4 shrink-0" />
                    Após fazer o PIX, envie o comprovante no WhatsApp para liberação imediata dos seus arquivos:
                  </p>
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold px-4 py-2.5 rounded-xl transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Enviar comprovante no WhatsApp para liberação rápida
                  </a>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
                <span>
                  E-mail de entrega: <strong className="text-[#0F172A]">{pendingOrder.customerEmail}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setPendingOrder(null)}
                  className="font-semibold text-[#6D28D9] hover:underline"
                >
                  Alterar dados do pedido
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#6D28D9] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Voltar para a loja
      </button>

      <div>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#0F172A]">
          Finalização do Pedido
        </h1>
        <p className="text-sm text-[#475569] mt-1">
          Preencha seus dados para liberar seus materiais automaticamente após o PIX.
        </p>
      </div>

      {/* Clean Informational Notice Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-xl bg-white border border-slate-200 p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[#6D28D9] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-display font-bold text-[#0F172A] text-xs uppercase tracking-wide">
              Confira seu e-mail
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">
              O acesso permanente aos seus arquivos em PDF é vinculado ao e-mail informado abaixo.
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#6D28D9] shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-display font-bold text-[#0F172A] text-xs uppercase tracking-wide">
              Liberação automática via PIX
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">
              Assim que o pagamento for confirmado, você será redirecionada para a Página de Downloads.
            </p>
          </div>
        </div>
      </div>

      {/* Login shortcut */}
      {!user && (
        <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 text-center text-xs sm:text-sm text-[#475569]">
          Já é nosso cliente?{' '}
          <button
            type="button"
            onClick={onOpenLogin}
            className="text-[#6D28D9] font-semibold hover:underline"
          >
            Clique aqui para fazer login
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Customer Details */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <h2 className="font-display font-bold text-base text-[#0F172A]">
            Seus dados para acesso aos arquivos
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-xs font-semibold text-[#0F172A] block mb-1.5">
                E-mail <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seuemail@exemplo.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/15 outline-none text-sm text-[#0F172A] placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#0F172A] block mb-1.5">
                WhatsApp <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                required
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="(11) 99999-9999"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/15 outline-none text-sm text-[#0F172A] placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#0F172A] block mb-1.5">
                Primeiro Nome <span className="text-red-500">*</span>
              </label>
              <input
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Primeiro Nome"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/15 outline-none text-sm text-[#0F172A] placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#0F172A] block mb-1.5">
                Sobrenome <span className="text-red-500">*</span>
              </label>
              <input
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Sobrenome"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/15 outline-none text-sm text-[#0F172A] placeholder:text-slate-400"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-[#0F172A] block mb-1.5">
                Confirme seu E-mail <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                required
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                placeholder="Repita seu e-mail"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/15 outline-none text-sm text-[#0F172A] placeholder:text-slate-400"
              />
            </div>

            {!user && (
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-[#0F172A] block mb-1.5">
                  Criar uma senha para sua conta <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo de 4 caracteres"
                    className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-slate-200 focus:border-[#6D28D9] focus:ring-2 focus:ring-[#6D28D9]/15 outline-none text-sm text-[#0F172A] placeholder:text-slate-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0F172A]"
                    aria-label="Mostrar senha"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Order Summary */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-3.5">
          <h2 className="font-display font-bold text-base text-[#0F172A]">Resumo do pedido</h2>

          <div className="divide-y divide-slate-100 text-sm">
            {items.map((item) => (
              <div key={item.id} className="py-2.5 flex justify-between gap-3">
                <span className="text-[#475569] font-medium">
                  {item.name} × {item.quantity}
                </span>
                <span className="font-semibold text-[#0F172A] shrink-0 tabular-nums">
                  {formatBRL(item.totalPrice)}
                </span>
              </div>
            ))}
            {bumpAdded && bumpProduct && (
              <div className="py-2.5 flex justify-between gap-3 text-emerald-700 font-semibold">
                <span>
                  {bumpProduct.name} (-{bumpDiscount}% OFF)
                </span>
                <span className="shrink-0 tabular-nums">{formatBRL(bumpPrice)}</span>
              </div>
            )}
          </div>

          {/* Coupon inside checkout */}
          <div className="pt-2">
            {appliedCoupon ? (
              <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                <span className="flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5" />
                  Cupom {appliedCoupon.code} (-{appliedCoupon.discountPercent}%)
                </span>
                <button
                  type="button"
                  onClick={onRemoveCoupon}
                  className="text-red-600 hover:underline"
                >
                  Remover
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Código do cupom (ex.: minhaprimeiracompra)"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-[#0F172A] placeholder:text-slate-400 outline-none focus:border-[#6D28D9]"
                />
                <button
                  type="button"
                  onClick={() => onApplyCoupon(couponInput.trim())}
                  className="bg-[#0F172A] hover:bg-[#6D28D9] text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition-colors"
                >
                  Aplicar
                </button>
              </div>
            )}
            {couponError && (
              <p className="text-[11px] font-semibold text-red-600 mt-1">{couponError}</p>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-1.5">
            {couponDiscount > 0 && (
              <div className="flex justify-between text-xs font-semibold text-emerald-700">
                <span>Desconto</span>
                <span className="tabular-nums">- {formatBRL(couponDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-display font-bold text-[#0F172A]">
              <span>Total</span>
              <span className="text-[#6D28D9] tabular-nums">{formatBRL(finalTotal)}</span>
            </div>
          </div>
        </section>

        {/* Payment Method: Automatic Mercado Pago PIX */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-3">
          <h2 className="font-display font-bold text-base text-[#0F172A]">
            Forma de pagamento
          </h2>

          <div className="flex items-center gap-3.5 p-4 rounded-xl border-2 border-[#6D28D9] bg-[#F5F3FF]/50">
            <div className="w-11 h-11 rounded-xl bg-[#6D28D9] text-white flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="font-bold text-sm text-[#0F172A] flex flex-wrap items-center gap-2">
                PIX — Aprovação Automática
                <span className="bg-white border border-purple-200 text-[#6D28D9] text-[10px] font-bold px-2 py-0.5 rounded-md">
                  Mercado Pago
                </span>
              </div>
              <p className="text-xs text-[#475569] mt-0.5">
                {mpConfigured === false
                  ? 'Clique abaixo para gerar o código PIX do seu pedido. Liberação imediata após confirmação.'
                  : 'QR Code e Copia e Cola gerados na hora. Assim que você pagar no banco, seus PDFs são liberados automaticamente.'}
              </p>
            </div>
          </div>
        </section>

        {/* Order Bump Box */}
        {bumpProduct && (
          <section className="rounded-xl border-2 border-[#6D28D9] bg-[#F5F3FF]/40 p-5 space-y-4">
            <label className="flex items-center justify-center gap-2.5 bg-white hover:bg-purple-50 border border-purple-200 rounded-xl px-4 py-3 cursor-pointer transition-colors">
              <ArrowRight className="w-4 h-4 text-[#6D28D9]" />
              <input
                type="checkbox"
                checked={bumpAdded}
                onChange={(e) => setBumpAdded(e.target.checked)}
                className="w-4 h-4 accent-[#6D28D9]"
              />
              <span className="font-display font-bold text-sm text-[#0F172A]">
                Adicionar ao pedido com {bumpDiscount}% de desconto
              </span>
            </label>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-28 h-28 shrink-0 rounded-xl overflow-hidden border border-slate-200 bg-white">
                <ProductCoverVisual product={bumpProduct} compact />
              </div>
              <div className="space-y-1.5 text-center sm:text-left">
                <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D28D9] bg-white border border-purple-200 px-2.5 py-0.5 rounded-md">
                  <Sparkles className="w-3 h-3" />
                  Oferta Exclusiva
                </div>
                <h3 className="font-display font-bold text-base text-[#0F172A] leading-tight">
                  {bumpProduct.name}
                </h3>
                <p className="text-xs text-[#475569]">{bumpProduct.shortDescription}</p>
                <div className="flex items-baseline justify-center sm:justify-start gap-2 pt-1">
                  <span className="text-xs text-slate-400 line-through tabular-nums">
                    {formatBRL(bumpProduct.price)}
                  </span>
                  <span className="font-bold text-lg text-[#6D28D9] tabular-nums">
                    {formatBRL(bumpPrice)}
                  </span>
                </div>
              </div>
            </div>
          </section>
        )}

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full btn-purple font-semibold text-sm sm:text-base py-4 rounded-xl flex items-center justify-center gap-2 tabular-nums"
        >
          <Lock className="w-4 h-4" />
          {submitting
            ? 'Gerando QR Code PIX...'
            : `Gerar QR Code PIX · ${formatBRL(finalTotal)}`}
        </button>
      </form>
    </div>
  );
};
