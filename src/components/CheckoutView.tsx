import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  Lock,
  QrCode,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  AuthUser,
  CartItem,
  Coupon,
  DigitalOrder,
  PaymentMethod,
  Product,
  StoreSettings,
} from '../types';
import { formatBRL } from '../utils/format';
import { generatePixPayload } from '../utils/pix';
import { ProductCoverVisual } from './ProductCoverVisual';
import { apiService } from '../services/api';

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

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [cardName, setCardName] = useState('');
  const [bumpAdded, setBumpAdded] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [copiedPix, setCopiedPix] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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

  const pixPayload = useMemo(() => {
    return generatePixPayload({
      pixKey: settings.pixKey || '11999998888',
      merchantName: settings.storeName || 'UM MINUTO',
      merchantCity: settings.city || 'SAO PAULO',
      amount: Math.max(0.01, finalTotal),
      txId: `UM${Date.now().toString().slice(-6)}`,
    });
  }, [settings.pixKey, settings.storeName, settings.city, finalTotal]);

  const handleCopyPix = () => {
    navigator.clipboard?.writeText(pixPayload).catch(() => undefined);
    setCopiedPix(true);
    setTimeout(() => setCopiedPix(false), 2000);
  };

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

    const orderItems = items.map((i) => ({
      id: i.id,
      productId: i.productId,
      name: i.name,
      price: i.price,
      quantity: i.quantity,
      totalPrice: i.totalPrice,
      fileName: i.fileName,
    }));

    if (bumpAdded && bumpProduct) {
      orderItems.push({
        id: `bump-${bumpProduct.id}`,
        productId: bumpProduct.id,
        name: `${bumpProduct.name} (Oferta Especial -${bumpDiscount}%)`,
        price: bumpPrice,
        quantity: 1,
        totalPrice: bumpPrice,
        fileName: bumpProduct.fileName,
      });
    }

    setSubmitting(true);
    try {
      const result = await apiService.createOrder({
        customerFirstName: firstName.trim(),
        customerLastName: lastName.trim(),
        customerEmail: email.trim().toLowerCase(),
        customerWhatsapp: whatsapp.trim(),
        customerPassword: password.trim() || undefined,
        items: orderItems,
        subtotal,
        discount: couponDiscount,
        couponCode: appliedCoupon?.code || null,
        total: finalTotal,
        paymentMethod,
        status: 'pago',
      });
      onOrderCompleted(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível finalizar seu pedido. Tente novamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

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

      {/* Yellow dashed alert (mirrors screenshot) */}
      <div className="rounded-2xl bg-yellow-100 border-2 border-dashed border-amber-500 p-4 text-center space-y-1">
        <div className="font-display font-bold text-purple-950 text-base">ATENÇÃO!</div>
        <p className="text-xs sm:text-sm font-bold text-amber-950">
          Verifique se seu e-mail está digitado corretamente! O envio do arquivo depende disso.
        </p>
      </div>

      {/* Cyan dashed alert (mirrors screenshot) */}
      <div className="rounded-2xl bg-cyan-100 border-2 border-dashed border-teal-500 p-4 text-center space-y-1">
        <div className="font-display font-bold text-teal-950 text-base">FIQUE DE OLHO</div>
        <p className="text-xs sm:text-sm font-bold text-teal-900">
          Você será redirecionado para a <span className="underline">Página de Downloads</span> após
          o pagamento!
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
            Detalhes de pagamento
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

        {/* Payment Method Selector */}
        <section className="bg-white rounded-3xl border border-purple-200 p-5 sm:p-6 shadow-xs space-y-4">
          <h2 className="font-display font-bold text-lg text-purple-950">
            Forma de pagamento
          </h2>

          <div className="space-y-2.5">
            <label
              className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 cursor-pointer transition-colors ${
                paymentMethod === 'pix'
                  ? 'border-purple-600 bg-purple-50'
                  : 'border-purple-100 hover:border-purple-300'
              }`}
            >
              <input
                type="radio"
                name="payment"
                checked={paymentMethod === 'pix'}
                onChange={() => setPaymentMethod('pix')}
                className="accent-purple-700"
              />
              <QrCode className="w-5 h-5 text-teal-600" />
              <div className="flex-1">
                <div className="font-bold text-sm text-purple-950">Pix (Aprovação Imediata)</div>
                <div className="text-[11px] text-purple-600">Código Copia e Cola gerado na hora</div>
              </div>
            </label>

            {paymentMethod === 'pix' && (
              <div className="rounded-2xl bg-teal-50 border border-teal-200 p-4 space-y-2.5">
                <div className="text-xs font-bold text-teal-900">
                  PIX Copia e Cola (Chave: {settings.pixKey})
                </div>
                <div className="bg-white border border-teal-200 rounded-xl p-2.5 font-mono text-[11px] text-teal-950 break-all max-h-20 overflow-y-auto">
                  {pixPayload}
                </div>
                <button
                  type="button"
                  onClick={handleCopyPix}
                  className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl"
                >
                  {copiedPix ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedPix ? 'Código PIX copiado!' : 'Copiar código PIX'}
                </button>
              </div>
            )}

            <label
              className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 cursor-pointer transition-colors ${
                paymentMethod === 'cartao'
                  ? 'border-purple-600 bg-purple-50'
                  : 'border-purple-100 hover:border-purple-300'
              }`}
            >
              <input
                type="radio"
                name="payment"
                checked={paymentMethod === 'cartao'}
                onChange={() => setPaymentMethod('cartao')}
                className="accent-purple-700"
              />
              <CreditCard className="w-5 h-5 text-purple-600" />
              <div className="flex-1">
                <div className="font-bold text-sm text-purple-950">
                  Cartão de crédito e débito (Simulado)
                </div>
                <div className="text-[11px] text-purple-600">
                  Ambiente demonstrativo — nenhum dado real é cobrado ou armazenado.
                </div>
              </div>
            </label>

            {paymentMethod === 'cartao' && (
              <div className="rounded-2xl bg-purple-50/70 border border-purple-200 p-4 space-y-2.5">
                <div className="text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-3 py-1.5 rounded-lg">
                  Modo de demonstração: não insira número real de cartão. Clique em &quot;Finalizar pedido&quot; para liberar os downloads.
                </div>
                <input
                  value={cardName}
                  onChange={(e) => setCardName(e.target.value)}
                  placeholder="Nome impresso no cartão (opcional na demonstração)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-purple-200 bg-white text-sm outline-none focus:border-purple-600"
                />
              </div>
            )}

            <label
              className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 cursor-pointer transition-colors ${
                paymentMethod === 'mercadopago'
                  ? 'border-purple-600 bg-purple-50'
                  : 'border-purple-100 hover:border-purple-300'
              }`}
            >
              <input
                type="radio"
                name="payment"
                checked={paymentMethod === 'mercadopago'}
                onChange={() => setPaymentMethod('mercadopago')}
                className="accent-purple-700"
              />
              <ShieldCheck className="w-5 h-5 text-sky-600" />
              <div className="flex-1">
                <div className="font-bold text-sm text-purple-950">
                  Mercado Pago (Demonstração)
                </div>
                <div className="text-[11px] text-purple-600">
                  Confirmação imediata para testar o portal de downloads.
                </div>
              </div>
            </label>
          </div>
        </section>

        {/* Order Bump Box (mirrors dashed purple box from screenshot) */}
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
            ? 'Finalizando seu pedido...'
            : `Finalizar pedido · ${formatBRL(finalTotal)}`}
        </button>
      </form>
    </div>
  );
};
