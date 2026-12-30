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
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-700 hover:text-purple-950"
      >
        <ArrowLeft className="w-4 h-4" />
        Voltar para a vitrine
      </button>

      {/* Post-checkout success banner */}
      {lastOrder && (
        <div className="rounded-3xl bg-emerald-50 border-2 border-emerald-300 p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 shrink-0" />
          <div className="space-y-1">
            <h2 className="font-display font-bold text-xl text-emerald-950">
              Pedido #{lastOrder.orderNumber} confirmado!
            </h2>
            <p className="text-xs sm:text-sm text-emerald-800 font-semibold">
              Seus arquivos já estão liberados abaixo para download imediato. Também vinculamos seu
              acesso ao e-mail <strong>{lastOrder.customerEmail}</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Account Header */}
      <section className="card-soft rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-purple-950">
            Página de Downloads
          </h1>
          <p className="text-xs sm:text-sm text-purple-700 font-semibold mt-0.5">
            {user
              ? `Conectada como ${user.name} (${user.email})`
              : 'Faça login para acessar todas as suas compras e assinatura.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {user?.isSubscriber ? (
            <span className="inline-flex items-center gap-1.5 bg-yellow-300 text-purple-950 font-extrabold text-xs px-4 py-2 rounded-xl">
              <Sparkles className="w-4 h-4" />
              Assinante Clube ({user.subscriptionPlan || 'Ativo'})
            </span>
          ) : (
            <button
              type="button"
              onClick={onOpenClub}
              className="btn-purple text-xs font-bold px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4 text-yellow-300" />
              Assinar Clube
            </button>
          )}
          {!user && (
            <button
              type="button"
              onClick={onOpenLogin}
              className="btn-yellow text-xs font-bold px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5"
            >
              <LogIn className="w-4 h-4" />
              Fazer login
            </button>
          )}
        </div>
      </section>

      {/* Purchased / Unlocked Kits */}
      <section className="space-y-3">
        <h2 className="font-display font-bold text-xl text-purple-900 flex items-center gap-2">
          <Package className="w-5 h-5 text-purple-600" />
          Seus Materiais Liberados ({purchasedProducts.length})
        </h2>

        {purchasedProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-purple-300 p-6 text-center text-sm text-purple-700 font-semibold">
            {user
              ? 'Você ainda não possui kits pagos liberados. Aproveite os arquivos gratuitos abaixo ou visite a vitrine!'
              : 'Entre na sua conta para visualizar os kits que você já adquiriu.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {purchasedProducts.map((product) => (
              <div
                key={product.id}
                className="card-soft rounded-2xl p-3 flex gap-3 items-center"
              >
                <div className="w-20 h-20 shrink-0">
                  <ProductCoverVisual product={product} compact />
                </div>
                <div className="flex-1 min-w-0 space-y-2">
                  {product.bundleProductIds && product.bundleProductIds.length > 0 && (
                    <span className="inline-block text-[10px] font-extrabold uppercase bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full">
                      Pasta Completa ({product.bundleProductIds.length} PDFs)
                    </span>
                  )}
                  <h3 className="font-display font-semibold text-sm text-purple-950 line-clamp-2 leading-tight">
                    {product.name}
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleDownload(product)}
                    disabled={downloadingId === product.id}
                    className="w-full btn-yellow font-bold text-xs py-2 rounded-xl inline-flex items-center justify-center gap-1.5"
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
      <section className="space-y-3">
        <h2 className="font-display font-bold text-xl text-teal-800 flex items-center gap-2">
          <Gift className="w-5 h-5 text-teal-600" />
          Arquivos Grátis Disponíveis ({freeProducts.length})
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {freeProducts.map((product) => (
            <div
              key={product.id}
              className="card-soft rounded-2xl p-3 flex gap-3 items-center border-teal-200"
            >
              <div className="w-20 h-20 shrink-0">
                <ProductCoverVisual product={product} compact />
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <h3 className="font-display font-semibold text-sm text-purple-950 line-clamp-2 leading-tight">
                  {product.name}
                </h3>
                <button
                  type="button"
                  onClick={() => handleDownload(product)}
                  disabled={downloadingId === product.id}
                  className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs py-2 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors"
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
        <section className="space-y-3">
          <h2 className="font-display font-bold text-xl text-purple-900">
            Histórico de Pedidos
          </h2>
          {loading ? (
            <p className="text-sm text-purple-600">Carregando seus pedidos...</p>
          ) : orders.length === 0 ? (
            <p className="text-sm text-purple-600">Nenhum pedido registrado nesta conta.</p>
          ) : (
            <div className="space-y-2.5">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white rounded-2xl border border-purple-200 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-display font-bold text-purple-950">
                      Pedido #{ord.orderNumber}
                    </div>
                    <div className="text-xs text-purple-600">
                      {formatShortDate(ord.createdAt)} · {ord.items.length} item(ns)
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                        ord.status === 'pago'
                          ? 'bg-emerald-100 text-emerald-800'
                          : ord.status === 'cancelado'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {ord.status === 'pago'
                        ? 'Liberado'
                        : ord.status === 'cancelado'
                        ? 'Cancelado'
                        : 'Pendente'}
                    </span>
                    <span className="font-mono font-bold text-purple-900">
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
