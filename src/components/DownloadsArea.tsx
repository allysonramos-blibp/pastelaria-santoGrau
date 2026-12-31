import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Gift,
  LogIn,
  Package,
  Sparkles,
} from 'lucide-react';
import { AuthUser, DigitalOrder, Product } from '../types';
import { apiService } from '../services/api';
import { formatBRL, formatShortDate } from '../utils/format';
import { downloadProductKit } from '../utils/download';
import { ProductCoverVisual } from './ProductCoverVisual';

interface DownloadsAreaProps {
  user: AuthUser | null;
  products: Product[];
  lastOrder?: DigitalOrder | null;
  onBack: () => void;
  onOpenLogin: () => void;
  onOpenClub: () => void;
}

export const DownloadsArea: React.FC<DownloadsAreaProps> = ({
  user,
  products,
  lastOrder,
  onBack,
  onOpenLogin,
  onOpenClub,
}) => {
  const [orders, setOrders] = useState<DigitalOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      return;
    }
    setLoading(true);
    apiService
      .getMyOrders()
      .then((list) => setOrders(list || []))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, [user]);

  const unlockedProductIds = useMemo(() => {
    const ids = new Set<string>();
    products.filter((p) => p.isFree).forEach((p) => ids.add(p.id));
    if (user?.isSubscriber || user?.role === 'ADMIN' || user?.role === 'GERENTE') {
      products.forEach((p) => ids.add(p.id));
      return ids;
    }
    (user?.purchasedProductIds || []).forEach((id) => ids.add(id));
    orders
      .filter((o) => o.downloadUnlocked || o.status === 'pago')
      .forEach((o) => (o.items || []).forEach((item) => ids.add(item.productId)));
    if (lastOrder && (lastOrder.status === 'pago' || lastOrder.downloadUnlocked)) {
      (lastOrder.items || []).forEach((item) => ids.add(item.productId));
    }
    // Expand any purchased bundle/folder into its child individual PDFs
    Array.from(ids).forEach((pid) => {
      const found = products.find((p) => p.id === pid);
      if (found?.bundleProductIds?.length) {
        found.bundleProductIds.forEach((childId) => ids.add(childId));
      }
    });
    return ids;
  }, [products, user, orders, lastOrder]);

  const freeProducts = useMemo(() => products.filter((p) => p.isFree), [products]);
  const purchasedProducts = useMemo(
    () => products.filter((p) => !p.isFree && unlockedProductIds.has(p.id)),
    [products, unlockedProductIds]
  );

  const handleDownload = async (product: Product) => {
    setDownloadingId(product.id);
    try {
      await downloadProductKit(product);
    } finally {
      setTimeout(() => setDownloadingId(null), 500);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#6D28D9] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Voltar para a vitrine
      </button>

      {/* Post-checkout success banner */}
      {lastOrder && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
          <div className="space-y-0.5">
            <h2 className="font-display font-bold text-lg text-emerald-950">
              Pedido #{lastOrder.orderNumber} confirmado!
            </h2>
            <p className="text-xs sm:text-sm text-emerald-800">
              Seus arquivos já estão liberados abaixo para download imediato. Também vinculamos seu
              acesso ao e-mail <strong>{lastOrder.customerEmail}</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Account Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-[#0F172A]">
            Página de Downloads
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
            {user
              ? `Conectada como ${user.name} (${user.email})`
              : 'Faça login para acessar todas as suas compras e assinatura.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!user && (
            <button
              type="button"
              onClick={onOpenLogin}
              className="btn-purple text-xs font-semibold px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5"
            >
              <LogIn className="w-4 h-4" />
              Fazer login
            </button>
          )}
          {user?.isSubscriber ? (
            <span className="inline-flex items-center gap-1.5 bg-[#F5F3FF] text-[#6D28D9] border border-purple-200 font-bold text-xs px-3.5 py-2 rounded-xl">
              <Sparkles className="w-4 h-4" />
              Assinante Clube ({user.subscriptionPlan || 'Ativo'})
            </span>
          ) : (
            <button
              type="button"
              onClick={onOpenClub}
              className="bg-white hover:bg-slate-50 border border-slate-200 text-[#475569] hover:text-[#0F172A] text-xs font-semibold px-3.5 py-2.5 rounded-xl inline-flex items-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#6D28D9]" />
              Assinar Clube
            </button>
          )}
        </div>
      </section>

      {/* Purchased / Unlocked Kits */}
      <section className="space-y-4">
        <h2 className="font-display font-bold text-lg text-[#0F172A] flex items-center gap-2">
          <Package className="w-5 h-5 text-[#6D28D9]" />
          Seus Materiais Liberados ({purchasedProducts.length})
        </h2>

        {purchasedProducts.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-[#475569]">
            {user
              ? 'Você ainda não possui kits pagos liberados. Aproveite os arquivos gratuitos abaixo ou visite a vitrine.'
              : 'Entre na sua conta para visualizar os kits que você já adquiriu.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {purchasedProducts.map((product) => (
              <div
                key={product.id}
                className="card-soft rounded-xl p-3.5 flex gap-3.5 items-center"
              >
                <div className="w-24 h-24 shrink-0 rounded-xl bg-[#F8FAFC] border border-slate-200 p-1.5 flex items-center justify-center">
                  <ProductCoverVisual
                    product={product}
                    compact
                    className="border-0 bg-transparent p-0"
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-2">
                  {product.bundleProductIds && product.bundleProductIds.length > 0 && (
                    <span className="inline-block text-[10px] font-bold uppercase bg-[#F5F3FF] text-[#6D28D9] border border-purple-200 px-2 py-0.5 rounded-md">
                      Pasta Completa ({product.bundleProductIds.length} PDFs)
                    </span>
                  )}
                  <h3 className="font-display font-semibold text-sm text-[#0F172A] line-clamp-2 leading-tight">
                    {product.name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleDownload(product)}
                    disabled={downloadingId === product.id}
                    className="w-full btn-purple font-semibold text-xs py-2 rounded-xl inline-flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {downloadingId === product.id
                      ? 'Preparando...'
                      : product.bundleProductIds && product.bundleProductIds.length > 0
                      ? 'Baixar Pasta (.ZIP)'
                      : 'Baixar PDF'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Free Resources */}
      <section className="space-y-4">
        <div className="flex items-center gap-2.5">
          <h2 className="font-display font-bold text-lg text-[#0F172A] flex items-center gap-2">
            <Gift className="w-5 h-5 text-[#475569]" />
            Arquivos Grátis Disponíveis ({freeProducts.length})
          </h2>
          <span className="bg-[#FACC15] text-[#0F172A] text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md">
            Arquivos Grátis
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {freeProducts.map((product) => (
            <div
              key={product.id}
              className="card-soft rounded-xl p-3.5 flex gap-3.5 items-center"
            >
              <div className="w-24 h-24 shrink-0 rounded-xl bg-[#F8FAFC] border border-slate-200 p-1.5 flex items-center justify-center">
                <ProductCoverVisual
                  product={product}
                  compact
                  className="border-0 bg-transparent p-0"
                />
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <h3 className="font-display font-semibold text-sm text-[#0F172A] line-clamp-2 leading-tight">
                  {product.name}
                </h3>
                <button
                  type="button"
                  onClick={() => handleDownload(product)}
                  disabled={downloadingId === product.id}
                  className="w-full bg-[#0F172A] hover:bg-[#6D28D9] text-white font-semibold text-xs py-2 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  {downloadingId === product.id ? 'Preparando...' : 'Baixar Grátis'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Order History */}
      {user && (
        <section className="space-y-4">
          <h2 className="font-display font-bold text-lg text-[#0F172A]">
            Histórico de Pedidos
          </h2>
          {loading ? (
            <p className="text-sm text-[#475569]">Carregando seus pedidos...</p>
          ) : orders.length === 0 ? (
            <p className="text-sm text-[#475569]">Nenhum pedido registrado nesta conta.</p>
          ) : (
            <div className="space-y-2.5">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-display font-bold text-sm text-[#0F172A]">
                      Pedido #{ord.orderNumber}
                    </div>
                    <div className="text-xs text-[#475569]">
                      {formatShortDate(ord.createdAt)} · {ord.items.length} item(ns)
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                        ord.status === 'pago'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : ord.status === 'cancelado'
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {ord.status === 'pago'
                        ? 'Liberado'
                        : ord.status === 'cancelado'
                        ? 'Cancelado'
                        : 'Pendente'}
                    </span>
                    <span className="font-bold text-sm text-[#0F172A] tabular-nums">
                      {formatBRL(ord.total)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
