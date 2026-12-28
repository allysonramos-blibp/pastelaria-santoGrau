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
        className="fixed inset-0 bg-purple-950/50 backdrop-blur-xs"
        onClick={onClose}
      />

      <aside className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-purple-100 flex items-center justify-between">
          <h2 className="font-display font-bold text-lg text-purple-950">
            Na Sacola ({totalCount})
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar sacola"
            className="p-1.5 rounded-xl text-purple-700 hover:bg-purple-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {items.length === 0 ? (
            <div className="text-center py-16 space-y-3">
              <div className="font-display font-bold text-purple-800 text-lg">
                Sua sacola está vazia
              </div>
              <p className="text-sm text-purple-600">
                Explore nossos recursos pedagógicos em PDF e adicione seus favoritos!
              </p>
              <button
                type="button"
                onClick={onClose}
                className="btn-purple text-xs font-bold px-5 py-2.5 rounded-xl"
              >
                Continuar Comprando
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="flex gap-3 pb-4 border-b border-purple-100 relative"
              >
                <div className="relative w-18 h-18 shrink-0">
                  <ProductCoverVisual
                    variant={item.coverVariant}
                    title={item.name}
                    imageUrl={item.imageUrl}
                    compact
                  />
                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.id)}
                    aria-label={`Remover ${item.name}`}
                    className="absolute -top-2 -left-2 w-6 h-6 rounded-full bg-purple-100 hover:bg-red-100 text-purple-700 hover:text-red-600 border border-white shadow flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display font-semibold text-sm text-purple-950 leading-snug line-clamp-2">
                      {item.name}
                    </h3>
                    <span className="font-mono font-bold text-sm text-purple-900 shrink-0">
                      {formatBRL(item.totalPrice)}
                    </span>
                  </div>

                  <div className="mt-2.5 inline-flex items-center border border-purple-200 rounded-xl bg-purple-50/40">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.id, -1)}
                      aria-label="Diminuir quantidade"
                      className="w-8 h-8 flex items-center justify-center text-purple-700 hover:bg-purple-100 rounded-l-xl"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center font-bold text-sm text-purple-950">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.id, 1)}
                      aria-label="Aumentar quantidade"
                      className="w-8 h-8 flex items-center justify-center text-purple-700 hover:bg-purple-100 rounded-r-xl"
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
          <div className="border-t border-purple-200 px-5 py-4 space-y-3 bg-purple-50/40">
            {/* Expandable Coupon Section */}
            <div>
              <button
                type="button"
                onClick={() => setCouponOpen((v) => !v)}
                className="w-full flex items-center justify-between text-sm font-bold text-purple-950"
              >
                <span className="flex items-center gap-1.5">
                  <Tag className="w-4 h-4 text-pink-500" />
                  Tem um Cupom?
                </span>
                {couponOpen ? (
                  <ChevronUp className="w-4 h-4 text-purple-600" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-purple-600" />
                )}
              </button>

              {couponOpen && (
                <div className="mt-2">
                  {appliedCoupon ? (
                    <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-2 rounded-xl text-xs font-bold">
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
                        className="flex-1 bg-white border border-purple-200 rounded-xl px-3 py-2 text-xs outline-none focus:border-purple-600"
                      />
                      <button
                        type="submit"
                        disabled={applying}
                        className="btn-pink font-bold text-xs px-4 py-2 rounded-xl shrink-0"
                      >
                        {applying ? '...' : 'Aplicar'}
                      </button>
                    </form>
                  )}
                  {couponError && (
                    <p className="text-[11px] font-bold text-red-600 mt-1">{couponError}</p>
                  )}
                </div>
              )}
            </div>

            {/* Totals */}
            <div className="space-y-1 pt-1">
              <div className="flex justify-between text-sm font-bold text-purple-950">
                <span>Subtotal</span>
                <span className="font-mono">{formatBRL(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-xs font-bold text-emerald-700">
                  <span>Desconto do cupom</span>
                  <span className="font-mono">- {formatBRL(discount)}</span>
                </div>
              )}
              <p className="text-[11px] text-purple-600">
                Fique atento aos avisos na página de Finalização
              </p>
            </div>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full btn-pink font-bold text-sm py-3.5 rounded-2xl shadow-md"
            >
              Ir para Finalização | {formatBRL(finalTotal)}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full text-center text-xs font-bold text-purple-700 hover:text-purple-950 py-1"
            >
              Continuar Comprando
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
