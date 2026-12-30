import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  FileText,
  Gift,
  ShoppingBag,
  Users,
  X,
  ZoomIn,
} from 'lucide-react';
import { Product } from '../types';
import { CATEGORY_LABELS } from '../data/initialData';
import { formatBRL } from '../utils/format';
import { ProductCoverVisual } from './ProductCoverVisual';

interface ProductDetailViewProps {
  product: Product;
  allProducts: Product[];
  onBack: () => void;
  onSelectCategory: (catId: string) => void;
  onOpenProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onDownloadFree: (product: Product) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  allProducts,
  onBack,
  onSelectCategory,
  onOpenProduct,
  onAddToCart,
  onDownloadFree,
}) => {
  const [zoomOpen, setZoomOpen] = useState(false);
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  React.useEffect(() => {
    setActiveImageIdx(0);
  }, [product.id]);

  const galleryImages = useMemo(() => {
    if (product.gallery && product.gallery.length > 0) return product.gallery;
    if (product.imageUrl) return [product.imageUrl];
    return [];
  }, [product]);

  const activeImageUrl = galleryImages[activeImageIdx] || product.imageUrl;

  const bundleChildren = useMemo(() => {
    if (!product.bundleProductIds || product.bundleProductIds.length === 0) return [];
    return product.bundleProductIds
      .map((cid) => allProducts.find((p) => p.id === cid))
      .filter((p): p is Product => Boolean(p));
  }, [allProducts, product]);

  const parentBundle = useMemo(
    () =>
      allProducts.find(
        (p) =>
          p.id !== product.id &&
          p.available !== false &&
          Array.isArray(p.bundleProductIds) &&
          p.bundleProductIds.includes(product.id)
      ) || null,
    [allProducts, product]
  );

  const related = useMemo(
    () =>
      allProducts
        .filter((p) => p.id !== product.id && p.available !== false)
        .sort((a, b) => (a.category === product.category ? -1 : b.category === product.category ? 1 : 0))
        .slice(0, 4),
    [allProducts, product]
  );

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-8">
      {/* Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-purple-600">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 hover:text-purple-900 font-bold"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Início
        </button>
        <span>/</span>
        <button
          type="button"
          onClick={() => onSelectCategory(product.category)}
          className="hover:text-purple-900"
        >
          {CATEGORY_LABELS[product.category] || 'Materiais'}
        </button>
        <span>/</span>
        <span className="text-purple-950 font-bold truncate max-w-[220px] sm:max-w-md">
          {product.name}
        </span>
      </nav>

      {/* Main Product Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Left: Preview */}
        <div className="md:col-span-5 space-y-3">
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            className="relative block w-full aspect-square rounded-3xl overflow-hidden card-soft p-3 group"
          >
            <ProductCoverVisual product={product} imageUrl={activeImageUrl} />
            <span className="absolute bottom-5 right-5 bg-white/90 text-purple-800 p-2 rounded-xl shadow group-hover:scale-110 transition-transform">
              <ZoomIn className="w-4 h-4" />
            </span>
          </button>

          <div className="grid grid-cols-3 gap-2">
            {(galleryImages.length > 0 ? galleryImages : [undefined, undefined, undefined]).map(
              (img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`aspect-square rounded-xl overflow-hidden border-2 bg-white p-1 transition-all ${
                    activeImageIdx === idx
                      ? 'border-purple-600 shadow-sm'
                      : 'border-purple-200 opacity-80 hover:opacity-100'
                  }`}
                >
                  <ProductCoverVisual product={product} imageUrl={img} compact />
                </button>
              )
            )}
          </div>
        </div>

        {/* Right: Info + Checklist + CTA */}
        <div className="md:col-span-7 space-y-4">
          <div className="inline-flex items-center gap-2 bg-purple-100 text-purple-800 text-xs font-bold px-3 py-1 rounded-full">
            {CATEGORY_LABELS[product.category] || 'Recurso Pedagógico'}
          </div>

          <h1 className="font-display font-bold text-2xl sm:text-3xl text-purple-950 leading-tight">
            {product.name}
          </h1>

          <div className="flex flex-wrap items-baseline gap-2.5">
            {product.isFree ? (
              <span className="font-display font-bold text-3xl text-emerald-600">
                Gratuito!
              </span>
            ) : (
              <>
                {product.originalPrice && product.originalPrice > product.price && (
                  <span className="font-mono text-base text-purple-400 line-through">
                    {formatBRL(product.originalPrice)}
                  </span>
                )}
                <span className="font-mono font-bold text-3xl text-pink-600">
                  {formatBRL(product.price)}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap gap-2 text-xs font-bold text-purple-800">
            <span className="inline-flex items-center gap-1 bg-white border border-purple-200 px-3 py-1.5 rounded-xl">
              <FileText className="w-3.5 h-3.5 text-purple-600" />
              {product.pagesCount} páginas · {product.format}
            </span>
            <span className="inline-flex items-center gap-1 bg-white border border-purple-200 px-3 py-1.5 rounded-xl">
              <Users className="w-3.5 h-3.5 text-teal-600" />
              {product.ageRange}
            </span>
          </div>

          {/* Cyan Checklist Box (mirrors screenshot "O material possui: ✓ ...") */}
          <div className="rounded-2xl bg-cyan-50 border-2 border-cyan-200 p-4 sm:p-5 space-y-2.5 shadow-xs">
            <div className="font-display font-bold text-cyan-950 text-base">
              O material possui:
            </div>
            <ul className="space-y-1.5">
              {(product.contents || []).map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-xs sm:text-sm font-bold text-cyan-950"
                >
                  <Check className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs sm:text-sm text-cyan-900 pt-2 border-t border-cyan-200/80 leading-relaxed">
              {product.fullDescription}
            </p>
            {product.bnccCodes && product.bnccCodes.length > 0 && (
              <div className="pt-1 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-cyan-800">BNCC:</span>
                {product.bnccCodes.map((code) => (
                  <span
                    key={code}
                    className="bg-white border border-cyan-300 text-cyan-900 font-mono text-[11px] font-bold px-2 py-0.5 rounded-md"
                  >
                    {code}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* CTA Button */}
          {product.isFree ? (
            <button
              type="button"
              onClick={() => onDownloadFree(product)}
              className="w-full sm:w-auto min-w-[260px] bg-teal-600 hover:bg-teal-700 text-white font-bold text-base px-8 py-4 rounded-2xl shadow-md flex items-center justify-center gap-2 transition-colors"
            >
              <Gift className="w-5 h-5" />
              Baixar Arquivo Grátis
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onAddToCart(product)}
              className="w-full sm:w-auto min-w-[260px] btn-yellow font-bold text-base px-8 py-4 rounded-2xl flex items-center justify-center gap-2"
            >
              <ShoppingBag className="w-5 h-5" />
              Adicionar à Sacola
            </button>
          )}

          {/* Upsell banner when viewing an individual PDF that is part of a full folder bundle */}
          {parentBundle && (
            <div className="rounded-2xl bg-purple-50 border-2 border-purple-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-[11px] font-extrabold uppercase text-purple-700">
                  Economize levando a pasta completa
                </div>
                <div className="font-display font-bold text-sm text-purple-950">
                  {parentBundle.name} — por apenas{' '}
                  <span className="font-mono text-pink-600">{formatBRL(parentBundle.price)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenProduct(parentBundle)}
                className="btn-purple text-xs font-bold px-4 py-2.5 rounded-xl shrink-0"
              >
                Ver Pasta Completa
              </button>
            </div>
          )}

          {/* Included PDFs list when viewing a bundle product */}
          {bundleChildren.length > 0 && (
            <div className="rounded-2xl bg-white border border-purple-200 p-4 space-y-2.5">
              <div className="font-display font-bold text-sm text-purple-950">
                Arquivos inclusos nesta pasta ({bundleChildren.length} PDFs — também vendidos avulsos):
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {bundleChildren.map((child) => (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => onOpenProduct(child)}
                    className="flex items-center gap-2.5 p-2 rounded-xl border border-purple-100 hover:border-purple-300 hover:bg-purple-50/60 text-left transition-colors"
                  >
                    <div className="w-12 h-12 shrink-0">
                      <ProductCoverVisual product={child} compact />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-xs text-purple-950 line-clamp-1">
                        {child.name}
                      </div>
                      <div className="text-[11px] text-purple-600">
                        {child.pagesCount} págs · avulso {formatBRL(child.price)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* VOCÊ VAI GOSTAR */}
      {related.length > 0 && (
        <section className="pt-4 border-t border-purple-200">
          <h2 className="font-display font-bold text-xl sm:text-2xl text-purple-900 text-center mb-5">
            VOCÊ VAI GOSTAR
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {related.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenProduct(item)}
                className="card-soft rounded-2xl p-2.5 text-left"
              >
                <div className="aspect-square mb-2">
                  <ProductCoverVisual product={item} compact />
                </div>
                <div className="font-display font-semibold text-xs sm:text-sm text-purple-950 line-clamp-2 min-h-[2.2rem]">
                  {item.name}
                </div>
                <div className="font-mono font-bold text-pink-600 text-sm mt-1">
                  {item.isFree ? 'Grátis' : formatBRL(item.price)}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Zoom Lightbox */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-purple-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="relative w-full max-w-lg aspect-square bg-white rounded-3xl p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-yellow-300 text-purple-950 shadow-lg flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
            <ProductCoverVisual product={product} imageUrl={activeImageUrl} />
          </div>
        </div>
      )}
    </div>
  );
};
