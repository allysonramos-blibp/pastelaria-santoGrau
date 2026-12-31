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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-10">
      {/* Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#475569]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 hover:text-[#6D28D9] font-semibold text-[#0F172A] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Início
        </button>
        <span className="text-slate-300">/</span>
        <button
          type="button"
          onClick={() => onSelectCategory(product.category)}
          className="hover:text-[#6D28D9] transition-colors"
        >
          {CATEGORY_LABELS[product.category] || 'Materiais'}
        </button>
        <span className="text-slate-300">/</span>
        <span className="text-[#0F172A] font-semibold truncate max-w-[220px] sm:max-w-md">
          {product.name}
        </span>
      </nav>

      {/* Main Product Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        {/* Left: Preview */}
        <div className="md:col-span-5 space-y-3">
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            className="relative block w-full aspect-square rounded-xl overflow-hidden bg-white border border-slate-200 p-3 group"
          >
            <ProductCoverVisual product={product} imageUrl={activeImageUrl} />
            <span className="absolute bottom-4 right-4 bg-white/95 border border-slate-200 text-[#0F172A] p-2 rounded-lg shadow-xs group-hover:text-[#6D28D9] transition-colors">
              <ZoomIn className="w-4 h-4" />
            </span>
          </button>

          <div className="grid grid-cols-3 gap-2.5">
            {(galleryImages.length > 0 ? galleryImages : [undefined, undefined, undefined]).map(
              (img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`aspect-square rounded-xl overflow-hidden border-2 bg-white p-1 transition-all ${
                    activeImageIdx === idx
                      ? 'border-[#6D28D9]'
                      : 'border-slate-200 opacity-75 hover:opacity-100'
                  }`}
                >
                  <ProductCoverVisual product={product} imageUrl={img} compact />
                </button>
              )
            )}
          </div>
        </div>

        {/* Right: Info + Checklist + CTA */}
        <div className="md:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center bg-[#F5F3FF] text-[#6D28D9] border border-purple-200 text-xs font-semibold px-2.5 py-1 rounded-lg">
              {CATEGORY_LABELS[product.category] || 'Recurso Pedagógico'}
            </span>
            {product.isFree && (
              <span className="inline-flex items-center bg-[#FACC15] text-[#0F172A] text-xs font-bold px-2.5 py-1 rounded-lg">
                Arquivos Grátis
              </span>
            )}
          </div>

          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#0F172A] leading-tight">
            {product.name}
          </h1>

          <div className="flex flex-wrap items-baseline gap-2.5">
            {product.isFree ? (
              <span className="font-price font-bold text-3xl text-emerald-700">
                Gratuito
              </span>
            ) : (
              <>
                {product.originalPrice && product.originalPrice > product.price && (
                  <span className="font-price text-base text-slate-400 line-through">
                    {formatBRL(product.originalPrice)}
                  </span>
                )}
                <span className="font-price font-bold text-3xl text-[#6D28D9]">
                  {formatBRL(product.price)}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap gap-2 text-xs font-medium text-[#475569]">
            <span className="inline-flex items-center gap-1.5 bg-white border border-slate-200 px-3 py-1.5 rounded-lg">
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              {product.pagesCount} páginas · {product.format}
            </span>
            <span className="inline-flex items-center gap-1.5 bg-white border border-slate-200 px-3 py-1.5 rounded-lg">
              <Users className="w-3.5 h-3.5 text-slate-400" />
              {product.ageRange}
            </span>
          </div>

          {/* Clean SaaS Material Details Card */}
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
            <div className="font-display font-bold text-[#0F172A] text-sm">
              O que você recebe neste material:
            </div>
            <ul className="space-y-2">
              {(product.contents || []).map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-xs sm:text-sm font-medium text-[#0F172A]"
                >
                  <Check className="w-4 h-4 text-[#6D28D9] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs sm:text-sm text-[#475569] pt-3 border-t border-slate-100 leading-relaxed">
              {product.fullDescription}
            </p>
            {product.bnccCodes && product.bnccCodes.length > 0 && (
              <div className="pt-1 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-[#475569]">BNCC:</span>
                {product.bnccCodes.map((code) => (
                  <span
                    key={code}
                    className="bg-[#F8FAFC] border border-slate-200 text-[#0F172A] font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md"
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
              className="w-full sm:w-auto min-w-[260px] bg-[#0F172A] hover:bg-[#6D28D9] text-white font-semibold text-sm px-8 py-3.5 rounded-xl flex items-center justify-center gap-2 transition-colors"
            >
              <Gift className="w-4 h-4" />
              Baixar Arquivo Grátis
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onAddToCart(product)}
              className="w-full sm:w-auto min-w-[260px] btn-purple font-semibold text-sm px-8 py-3.5 rounded-xl flex items-center justify-center gap-2"
            >
              <ShoppingBag className="w-4 h-4" />
              Adicionar à Sacola
            </button>
          )}

          {/* Upsell banner when viewing an individual PDF that is part of a full folder bundle */}
          {parentBundle && (
            <div className="rounded-xl bg-[#F5F3FF] border border-purple-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-[11px] font-bold uppercase tracking-wide text-[#6D28D9]">
                  Economize levando a pasta completa
                </div>
                <div className="font-display font-bold text-sm text-[#0F172A]">
                  {parentBundle.name} — por apenas{' '}
                  <span className="text-[#6D28D9] tabular-nums">
                    {formatBRL(parentBundle.price)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenProduct(parentBundle)}
                className="btn-purple text-xs font-semibold px-4 py-2.5 rounded-xl shrink-0"
              >
                Ver Pasta Completa
              </button>
            </div>
          )}

          {/* Included PDFs list when viewing a bundle product */}
          {bundleChildren.length > 0 && (
            <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-3">
              <div className="font-display font-bold text-sm text-[#0F172A]">
                Arquivos inclusos nesta pasta ({bundleChildren.length} PDFs — também vendidos avulsos):
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {bundleChildren.map((child) => (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => onOpenProduct(child)}
                    className="flex items-center gap-2.5 p-2 rounded-xl border border-slate-200 hover:border-[#6D28D9] hover:bg-slate-50 text-left transition-colors"
                  >
                    <div className="w-12 h-12 shrink-0 rounded-lg overflow-hidden">
                      <ProductCoverVisual product={child} compact />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-xs text-[#0F172A] line-clamp-1">
                        {child.name}
                      </div>
                      <div className="text-[11px] text-[#475569] tabular-nums">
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
        <section className="pt-8 border-t border-slate-200">
          <h2 className="font-display font-bold text-xl sm:text-2xl text-[#0F172A] mb-5">
            Você também pode gostar
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {related.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenProduct(item)}
                className="card-soft rounded-xl p-3 text-left"
              >
                <div className="aspect-square mb-2.5 rounded-lg overflow-hidden bg-[#F8FAFC]">
                  <ProductCoverVisual product={item} compact />
                </div>
                <div className="font-display font-semibold text-xs sm:text-sm text-[#0F172A] line-clamp-2 min-h-[2.2rem]">
                  {item.name}
                </div>
                {item.pagesCount ? (
                  <div className="text-[11px] font-medium text-[#64748B] mt-0.5">
                    {item.pagesCount} {item.pagesCount === 1 ? 'página' : 'páginas'} · PDF
                  </div>
                ) : null}
                <div className="font-price font-bold text-[#6D28D9] text-sm mt-1.5">
                  {item.isFree ? 'Gratuito' : formatBRL(item.price)}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Zoom Lightbox */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="relative w-full max-w-lg aspect-square bg-white rounded-xl p-4 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              className="absolute -top-3 -right-3 w-9 h-9 rounded-xl bg-[#0F172A] hover:bg-[#6D28D9] text-white shadow-lg flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
            <ProductCoverVisual product={product} imageUrl={activeImageUrl} />
          </div>
        </div>
      )}
    </div>
  );
};
