import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Minus, Plus, Tag, X } from 'lucide-react';
import { CartItem, Coupon } from '../types';
import { formatBRL } from '../utils/format';
import { ProductCoverVisual } from './ProductCoverVisual';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  appliedCoupon: Coupon | null;
  couponError: string | null;
  onClose: () => void;
  onUpdateQty: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onApplyCoupon: (code: string) => Promise<void>;
  onRemoveCoupon: () => void;
  onProceedToCheckout: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  appliedCoupon,
  couponError,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onApplyCoupon,
  onRemoveCoupon,
  onProceedToCheckout,
}) => {
  const [couponOpen, setCouponOpen] = useState(true);
  const [couponCode, setCouponCode] = useState('');
  const [applying, setApplying] = useState(false);

  if (!open) return null;

  const totalCount = items.reduce((acc, i) => acc + i.quantity, 0);
  const subtotal = items.reduce((acc, i) => acc + i.totalPrice, 0);
  const discount = appliedCoupon ? (subtotal * appliedCoupon.discountPercent) / 100 : 0;
  const finalTotal = Math.max(0, subtotal - discount);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    setApplying(true);
    try {
      await onApplyCoupon(couponCode.trim());
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
        onClick={onClose}
      />

      <aside className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
          <h2 className="font-display font-bold text-base text-[#0F172A]">
            Na Sacola ({totalCount})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar sacola"
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {items.length === 0 ? (
            <div className="text-center py-16 space-y-3">
              <div className="font-display font-bold text-[#0F172A] text-lg">
                Sua sacola está vazia
              </div>
              <p className="text-sm text-[#475569]">
                Explore nossos recursos pedagógicos em PDF e adicione seus favoritos.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="btn-purple text-xs font-semibold px-5 py-2.5 rounded-xl"
              >
                Continuar Comprando
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="flex gap-3.5 pb-4 border-b border-slate-100 relative"
              >
                <div className="relative w-18 h-18 shrink-0">
                  <div className="w-full h-full rounded-lg overflow-hidden border border-slate-200">
                    <ProductCoverVisual
                      variant={item.coverVariant}
                      title={item.name}
                      imageUrl={item.imageUrl}
                      compact
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    aria-label={`Remover ${item.name}`}
                    className="absolute -top-2 -left-2 w-6 h-6 rounded-lg bg-white hover:bg-red-50 text-slate-400 hover:text-red-600 border border-slate-200 shadow-xs flex items-center justify-center transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display font-semibold text-sm text-[#0F172A] leading-snug line-clamp-2">
                      {item.name}
                    </h3>
                    <span className="font-bold text-sm text-[#0F172A] shrink-0 tabular-nums">
                      {formatBRL(item.totalPrice)}
                    </span>
                  </div>

                  <div className="mt-2.5 inline-flex items-center border border-slate-200 rounded-lg bg-[#F8FAFC]">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.id, -1)}
                      aria-label="Diminuir quantidade"
                      className="w-8 h-8 flex items-center justify-center text-[#475569] hover:text-[#0F172A] hover:bg-slate-100 rounded-l-lg"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center font-semibold text-sm text-[#0F172A] tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.id, 1)}
                      aria-label="Aumentar quantidade"
                      className="w-8 h-8 flex items-center justify-center text-[#475569] hover:text-[#0F172A] hover:bg-slate-100 rounded-r-lg"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer: Coupon + Totals + Checkout Button */}
        {items.length > 0 && (
          <div className="border-t border-slate-200 px-5 py-4 space-y-3.5 bg-[#F8FAFC]">
            {/* Expandable Coupon Section */}
            <div>
              <button
                type="button"
                onClick={() => setCouponOpen((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-semibold text-[#0F172A]"
              >
                <span className="flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#6D28D9]" />
                  Tem um cupom de desconto?
                </span>
                {couponOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {couponOpen && (
                <div className="mt-2.5">
                  {appliedCoupon ? (
                    <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded-xl text-xs font-semibold">
                      <span>
                        Cupom <span className="font-mono">{appliedCoupon.code}</span> (-
                        {appliedCoupon.discountPercent}%)
                      </span>
                      <button
                        type="button"
                        onClick={onRemoveCoupon}
                        className="text-red-600 hover:underline ml-2"
                      >
                        Remover
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleApply} className="flex gap-2">
                      <input
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        placeholder="Insira o cupom aqui"
                        className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-[#0F172A] placeholder:text-slate-400 outline-none focus:border-[#6D28D9]"
                      />
                      <button
                        type="submit"
                        disabled={applying}
                        className="bg-[#0F172A] hover:bg-[#6D28D9] text-white font-semibold text-xs px-4 py-2 rounded-xl shrink-0 transition-colors"
                      >
                        {applying ? '...' : 'Aplicar'}
                      </button>
                    </form>
                  )}
                  {couponError && (
                    <p className="text-[11px] font-semibold text-red-600 mt-1">{couponError}</p>
                  )}
                </div>
              )}
            </div>

            {/* Totals */}
            <div className="space-y-1.5 pt-2 border-t border-slate-200">
              <div className="flex justify-between text-sm font-bold text-[#0F172A]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatBRL(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-xs font-semibold text-emerald-700">
                  <span>Desconto do cupom</span>
                  <span className="tabular-nums">- {formatBRL(discount)}</span>
                </div>
              )}
              <p className="text-[11px] text-[#475569]">
                Liberação automática na Página de Downloads após o PIX.
              </p>
            </div>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full btn-purple font-semibold text-sm py-3.5 rounded-xl tabular-nums"
            >
              Ir para Finalização · {formatBRL(finalTotal)}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full text-center text-xs font-semibold text-[#475569] hover:text-[#0F172A] py-1 transition-colors"
            >
              Continuar Comprando
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
