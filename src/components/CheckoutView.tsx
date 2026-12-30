import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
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
      <div className="max-w-2xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-5">
        <div className="bg-white rounded-3xl border-2 border-purple-200 p-5 sm:p-7 shadow-lg space-y-5">
          {paymentApproved ? (
            <div className="text-center py-6 space-y-3">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h2 className="font-display font-bold text-2xl text-emerald-900">
                Pagamento PIX Aprovado!
              </h2>
              <p className="text-sm font-semibold text-emerald-700">
                Liberando seus arquivos e redirecionando para a Página de Downloads...
              </p>
            </div>
          ) : (
            <>
              <div className="text-center space-y-1.5">
                <span className="inline-flex items-center gap-1.5 bg-teal-100 text-teal-900 text-xs font-extrabold px-3.5 py-1 rounded-full">
                  <QrCode className="w-3.5 h-3.5" />
                  Pedido #{pendingOrder.orderNumber} · {formatBRL(pendingOrder.total)}
                </span>
                <h1 className="font-display font-bold text-2xl text-purple-950">
                  Pague com PIX para liberar seus PDFs
                </h1>
                <p className="text-xs sm:text-sm text-purple-700 font-semibold">
                  {pendingOrder.paymentProvider === 'mercadopago'
                    ? 'Escaneie o QR Code ou copie o código abaixo. Assim que o PIX cair, o download libera automaticamente na sua tela!'
                    : 'Copie o código PIX abaixo para pagar. Assim que o pagamento for confirmado, seus arquivos liberam na sua Página de Downloads.'}
                </p>
              </div>

              {/* Real Mercado Pago Scannable QR Code */}
              {pendingOrder.pixQrCodeBase64 && (
                <div className="flex flex-col items-center justify-center gap-2 py-2">
                  <div className="p-3 bg-white rounded-2xl border-2 border-teal-300 shadow-sm">
                    <img
                      src={`data:image/png;base64,${pendingOrder.pixQrCodeBase64}`}
                      alt="QR Code PIX Mercado Pago"
                      className="w-52 h-52 sm:w-56 sm:h-56 object-contain"
                    />
                  </div>
                  <span className="text-[11px] font-bold text-teal-700 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    PIX Oficial Mercado Pago — aprovação em segundos
                  </span>
                </div>
              )}

              {/* PIX Copia e Cola */}
              <div className="rounded-2xl bg-teal-50 border border-teal-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-teal-950">
                    Código PIX Copia e Cola:
                  </span>
                  <span className="text-[11px] font-bold text-teal-700">
                    Valor: {formatBRL(pendingOrder.total)}
                  </span>
                </div>
                <div className="bg-white border border-teal-200 rounded-xl p-3 font-mono text-[11px] text-teal-950 break-all max-h-24 overflow-y-auto select-all">
                  {activePixCode}
                </div>
                <button
                  type="button"
                  onClick={handleCopyPix}
                  className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm py-3 rounded-xl flex items-center justify-center gap-2 transition-colors"
                >
                  {copiedPix ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copiedPix ? 'Código PIX Copiado!' : 'Copiar Código PIX'}
                </button>
              </div>

              {/* Automatic verification status indicator */}
              <div className="rounded-2xl bg-purple-50 border border-purple-200 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs font-bold text-purple-900">
                  <Loader2 className="w-4 h-4 text-purple-600 animate-spin shrink-0" />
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
                  className="inline-flex items-center gap-1.5 bg-white hover:bg-purple-100 border border-purple-300 text-purple-900 text-xs font-bold px-3.5 py-2 rounded-xl shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingStatus ? 'animate-spin' : ''}`} />
                  {checkingStatus ? 'Verificando...' : 'Já paguei — verificar'}
                </button>
              </div>

              {pendingOrder.paymentProvider !== 'mercadopago' && waUrl && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-2.5 text-center">
                  <p className="text-xs font-bold text-amber-900 flex items-center justify-center gap-1.5">
                    <Clock className="w-4 h-4 shrink-0" />
                    A confirmação automática do Mercado Pago ainda está sendo ativada na loja.
                  </p>
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Enviar comprovante no WhatsApp para liberação rápida
                  </a>
                </div>
              )}

              <div className="pt-2 border-t border-purple-100 flex flex-wrap items-center justify-between gap-2 text-xs text-purple-600">
                <span>
                  E-mail de entrega: <strong>{pendingOrder.customerEmail}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setPendingOrder(null)}
                  className="font-bold text-purple-700 hover:underline"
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
    <div className="max-w-3xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-700 hover:text-purple-950"
      >
        <ArrowLeft className="w-4 h-4" />
        Voltar para a loja
      </button>

      <h1 className="font-display font-bold text-2xl sm:text-3xl text-purple-950 text-center">
        FINALIZAÇÃO DO PEDIDO
      </h1>

      {/* Yellow dashed alert */}
      <div className="rounded-2xl bg-yellow-100 border-2 border-dashed border-amber-500 p-4 text-center space-y-1">
        <div className="font-display font-bold text-purple-950 text-base">ATENÇÃO!</div>
        <p className="text-xs sm:text-sm font-bold text-amber-950">
          Verifique se seu e-mail está digitado corretamente! O acesso aos seus arquivos depende
          disso.
        </p>
      </div>

      {/* Cyan dashed alert */}
      <div className="rounded-2xl bg-cyan-100 border-2 border-dashed border-teal-500 p-4 text-center space-y-1">
        <div className="font-display font-bold text-teal-950 text-base">
          LIBERAÇÃO AUTOMÁTICA VIA PIX
        </div>
        <p className="text-xs sm:text-sm font-bold text-teal-900">
          Assim que o PIX for confirmado, você será redirecionado automaticamente para a{' '}
          <span className="underline">Página de Downloads</span>!
        </p>
      </div>

      {/* Login shortcut */}
      {!user && (
        <div className="bg-white rounded-2xl border border-purple-200 px-4 py-3 text-center text-xs sm:text-sm font-semibold text-purple-800">
          Já é nosso cliente?{' '}
          <button
            type="button"
            onClick={onOpenLogin}
            className="text-pink-600 font-bold hover:underline"
          >
            Clique aqui para fazer login
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Customer Details */}
        <section className="bg-white rounded-3xl border border-purple-200 p-5 sm:p-6 shadow-xs space-y-3.5">
          <h2 className="font-display font-bold text-lg text-purple-950">
            Seus dados para acesso aos arquivos
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-purple-800 block mb-1">
                E-mail <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seuemail@exemplo.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-300 focus:border-purple-600 outline-none text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-purple-800 block mb-1">
                WhatsApp <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                required
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="(11) 99999-9999"
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-300 focus:border-purple-600 outline-none text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-purple-800 block mb-1">
                Primeiro Nome <span className="text-red-500">*</span>
              </label>
              <input
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Primeiro Nome"
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-300 focus:border-purple-600 outline-none text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-purple-800 block mb-1">
                Sobrenome <span className="text-red-500">*</span>
              </label>
              <input
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Sobrenome"
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-300 focus:border-purple-600 outline-none text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-purple-800 block mb-1">
                Confirme seu E-mail <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                required
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                placeholder="Repita seu e-mail"
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-300 focus:border-purple-600 outline-none text-sm"
              />
            </div>

            {!user && (
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-purple-800 block mb-1">
                  Criar uma senha para sua conta <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo de 4 caracteres"
                    className="w-full px-3.5 py-2.5 pr-11 rounded-xl border border-pink-300 focus:border-purple-600 outline-none text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-purple-600"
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
        <section className="bg-white rounded-3xl border border-purple-200 p-5 sm:p-6 shadow-xs space-y-3">
          <h2 className="font-display font-bold text-lg text-purple-950">Seu pedido</h2>

          <div className="divide-y divide-purple-100 text-sm">
            {items.map((item) => (
              <div key={item.id} className="py-2 flex justify-between gap-3">
                <span className="text-purple-900 font-semibold">
                  {item.name} × {item.quantity}
                </span>
                <span className="font-mono font-bold text-purple-950 shrink-0">
                  {formatBRL(item.totalPrice)}
                </span>
              </div>
            ))}
            {bumpAdded && bumpProduct && (
              <div className="py-2 flex justify-between gap-3 text-emerald-700 font-bold">
                <span>
                  {bumpProduct.name} (-{bumpDiscount}% OFF)
                </span>
                <span className="font-mono shrink-0">{formatBRL(bumpPrice)}</span>
              </div>
            )}
          </div>

          {/* Coupon inside checkout */}
          <div className="pt-2">
            {appliedCoupon ? (
              <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-xs font-bold text-emerald-800">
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
                  className="flex-1 px-3 py-2 rounded-xl border border-purple-200 text-xs outline-none focus:border-purple-600"
                />
                <button
                  type="button"
                  onClick={() => onApplyCoupon(couponInput.trim())}
                  className="btn-pink font-bold text-xs px-4 py-2 rounded-xl"
                >
                  Aplicar
                </button>
              </div>
            )}
            {couponError && (
              <p className="text-[11px] font-bold text-red-600 mt-1">{couponError}</p>
            )}
          </div>

          <div className="pt-2 border-t border-purple-200 space-y-1">
            {couponDiscount > 0 && (
              <div className="flex justify-between text-xs font-bold text-emerald-700">
                <span>Desconto</span>
                <span className="font-mono">- {formatBRL(couponDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-display font-bold text-purple-950">
              <span>Total</span>
              <span className="font-mono text-pink-600">{formatBRL(finalTotal)}</span>
            </div>
          </div>
        </section>

        {/* Payment Method: Automatic Mercado Pago PIX */}
        <section className="bg-white rounded-3xl border border-purple-200 p-5 sm:p-6 shadow-xs space-y-3">
          <h2 className="font-display font-bold text-lg text-purple-950">
            Forma de pagamento
          </h2>

          <div className="flex items-center gap-3 p-4 rounded-2xl border-2 border-teal-500 bg-teal-50/70">
            <div className="w-11 h-11 rounded-2xl bg-teal-600 text-white flex items-center justify-center shrink-0">
              <QrCode className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <div className="font-bold text-sm text-purple-950 flex flex-wrap items-center gap-2">
                PIX — Aprovação Automática
                <span className="bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                  Mercado Pago
                </span>
              </div>
              <p className="text-xs text-purple-700 mt-0.5">
                {mpConfigured === false
                  ? 'Clique abaixo para gerar o código PIX do seu pedido. Liberação imediata após confirmação.'
                  : 'QR Code e Copia e Cola gerados na hora. Assim que você pagar no banco, seus PDFs são liberados automaticamente!'}
              </p>
            </div>
          </div>
        </section>

        {/* Order Bump Box */}
        {bumpProduct && (
          <section className="rounded-3xl border-2 border-dashed border-purple-600 bg-white p-5 space-y-3 shadow-sm">
            <label className="flex items-center justify-center gap-2.5 bg-yellow-300 hover:bg-yellow-200 rounded-2xl px-4 py-3 cursor-pointer transition-colors">
              <ArrowRight className="w-4 h-4 text-purple-950" />
              <input
                type="checkbox"
                checked={bumpAdded}
                onChange={(e) => setBumpAdded(e.target.checked)}
                className="w-4 h-4 accent-purple-700"
              />
              <span className="font-display font-bold text-sm sm:text-base text-purple-950">
                Adicionar ao Carrinho
              </span>
            </label>

            <div className="bg-pink-100 rounded-2xl py-2 px-4 text-center">
              <span className="font-display font-bold text-purple-950 text-base sm:text-lg">
                {bumpDiscount}% de Desconto Agora!
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-32 h-32 shrink-0">
                <ProductCoverVisual product={bumpProduct} compact />
              </div>
              <div className="space-y-1.5 text-center sm:text-left">
                <div className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-700 bg-purple-100 px-2.5 py-0.5 rounded-full">
                  <Sparkles className="w-3 h-3" />
                  Oferta Exclusiva
                </div>
                <h3 className="font-display font-bold text-lg text-purple-950 leading-tight">
                  {bumpProduct.name}
                </h3>
                <p className="text-xs text-purple-700">{bumpProduct.shortDescription}</p>
                <div className="flex items-baseline justify-center sm:justify-start gap-2 pt-1">
                  <span className="text-xs text-purple-400 line-through font-mono">
                    {formatBRL(bumpProduct.price)}
                  </span>
                  <span className="font-mono font-bold text-xl text-emerald-600">
                    {formatBRL(bumpPrice)}
                  </span>
                </div>
              </div>
            </div>
          </section>
        )}

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-bold text-red-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full btn-purple font-bold text-base py-4 rounded-2xl shadow-lg flex items-center justify-center gap-2"
        >
          <Lock className="w-4 h-4 text-yellow-300" />
          {submitting
            ? 'Gerando QR Code PIX...'
            : `Gerar QR Code PIX · ${formatBRL(finalTotal)}`}
        </button>
      </form>
    </div>
  );
};
