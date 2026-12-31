import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Gift,
  Instagram,
  QrCode,
  ShoppingCart,
  Sparkles,
} from 'lucide-react';
import { Product, StoreSettings, Testimonial } from '../types';
import {
  CATEGORY_LIST,
  OFFICIAL_LOGO_URL,
  OFFICIAL_MASCOT_URL,
} from '../data/initialData';
import { formatBRL } from '../utils/format';
import { ProductCoverVisual } from './ProductCoverVisual';

interface StoreHomeProps {
  products: Product[];
  testimonials: Testimonial[];
  settings: StoreSettings;
  selectedCategory: string;
  searchQuery: string;
  onSelectCategory: (catId: string) => void;
  onClearSearch: () => void;
  onOpenProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
  onDownloadFree: (product: Product) => void;
  onOpenClub: () => void;
  onCopyCoupon: (code: string) => void;
}

const ITEMS_PER_PAGE = 24;

export const StoreHome: React.FC<StoreHomeProps> = ({
  products,
  testimonials,
  settings,
  selectedCategory,
  searchQuery,
  onSelectCategory,
  onClearSearch,
  onOpenProduct,
  onAddToCart,
  onDownloadFree,
  onOpenClub,
  onCopyCoupon,
}) => {
  const [bannerIndex, setBannerIndex] = useState(0);
  const [testimonialIndex, setTestimonialIndex] = useState(0);
  const [copiedCoupon, setCopiedCoupon] = useState(false);
  const [page, setPage] = useState(1);

  const visibleProducts = useMemo(
    () => products.filter((p) => p.available !== false),
    [products]
  );

  const newProducts = useMemo(
    () => visibleProducts.filter((p) => p.isNew).slice(0, 4),
    [visibleProducts]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = visibleProducts.filter((p) => {
      if (selectedCategory === 'gratis' && !p.isFree) return false;
      if (selectedCategory !== 'todos' && selectedCategory !== 'gratis' && p.category !== selectedCategory) {
        return false;
      }
      if (q) {
        const hay = `${p.name} ${p.shortDescription} ${p.category} ${(p.contents || []).join(' ')}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    // When showing the full catalog right below "Produtos mais novos", place the
    // other catalog materials first so the exact same 4 cards are not repeated back-to-back.
    if (selectedCategory === 'todos' && !q && newProducts.length > 0) {
      const highlightedIds = new Set(newProducts.map((p) => p.id));
      const otherMaterials = matched.filter((p) => !highlightedIds.has(p.id));
      const highlightedAtEnd = matched.filter((p) => highlightedIds.has(p.id));
      return [...otherMaterials, ...highlightedAtEnd];
    }

    return matched;
  }, [visibleProducts, selectedCategory, searchQuery, newProducts]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = filteredProducts.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const handleCopyFirstCoupon = () => {
    onCopyCoupon('minhaprimeiracompra');
    setCopiedCoupon(true);
    setTimeout(() => setCopiedCoupon(false), 2200);
  };

  const activeTestimonial = testimonials[testimonialIndex % Math.max(1, testimonials.length)];

  const renderProductCard = (product: Product) => (
    <article
      key={product.id}
      className="card-soft rounded-xl p-3 flex flex-col justify-between"
    >
      <div>
        <button
          type="button"
          onClick={() => onOpenProduct(product)}
          className="relative block w-full aspect-square mb-3 group focus:outline-none rounded-lg overflow-hidden bg-[#F8FAFC]"
        >
          <div className="w-full h-full transition-transform duration-200 group-hover:scale-[1.02]">
            <ProductCoverVisual product={product} />
          </div>
          {product.isFree && (
            <span className="absolute top-2 left-2 bg-[#FACC15] text-[#0F172A] text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md shadow-xs">
              Arquivos Grátis
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onOpenProduct(product)}
          className="text-left w-full"
        >
          <h3 className="font-display font-semibold text-[#0F172A] text-xs sm:text-sm leading-snug line-clamp-2 min-h-[2.4rem] hover:text-[#6D28D9] transition-colors">
            {product.name}
          </h3>
        </button>

        {product.pagesCount ? (
          <p className="text-[11px] font-medium text-[#64748B] mt-1">
            {product.pagesCount} {product.pagesCount === 1 ? 'página' : 'páginas'} · PDF
          </p>
        ) : null}
      </div>

      <div className="mt-2.5 pt-2 border-t border-slate-100">
        <div className="flex items-baseline gap-2 mb-2.5">
          {product.isFree ? (
            <span className="font-price font-bold text-emerald-700 text-sm sm:text-base">
              Gratuito
            </span>
          ) : (
            <>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="font-price text-xs text-slate-400 line-through">
                  {formatBRL(product.originalPrice)}
                </span>
              )}
              <span className="font-price font-bold text-[#0F172A] text-base sm:text-lg">
                {formatBRL(product.price)}
              </span>
            </>
          )}
        </div>

        {product.isFree ? (
          <button
            type="button"
            onClick={() => onDownloadFree(product)}
            className="w-full bg-[#0F172A] hover:bg-[#6D28D9] text-white font-semibold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-colors"
          >
            <Gift className="w-3.5 h-3.5" />
            Baixar Grátis
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onAddToCart(product)}
            className="w-full btn-purple font-semibold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            Adicionar ao carrinho
          </button>
        )}
      </div>
    </article>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-10">
      {/* Modern SaaS Promotional Banner */}
      <section className="relative rounded-xl overflow-hidden border border-slate-200 bg-[#6D28D9] shadow-sm">
        {bannerIndex === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-12 items-center min-h-[230px] sm:min-h-[260px] px-14 py-8 sm:py-10 gap-6">
            <div className="md:col-span-8 text-white space-y-3.5 text-center md:text-left">
              <div className="inline-flex items-center gap-1.5 bg-white/15 text-white border border-white/20 font-semibold text-xs px-3 py-1 rounded-lg">
                <Sparkles className="w-3.5 h-3.5" />
                Oferta de Boas-Vindas
              </div>
              <h1 className="font-display font-extrabold text-2xl sm:text-4xl leading-tight tracking-tight">
                10% de desconto na sua primeira compra
              </h1>
              <p className="text-purple-100/90 text-sm sm:text-base max-w-xl leading-relaxed">
                {settings.slogan} Baixe recursos pedagógicos em PDF prontos para imprimir na mesma hora.
              </p>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleCopyFirstCoupon}
                  className="bg-white hover:bg-slate-50 text-[#0F172A] font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-xl inline-flex items-center gap-2 transition-colors shadow-xs"
                >
                  {copiedCoupon ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4 text-[#6D28D9]" />
                  )}
                  <span>
                    Cupom: <strong className="font-bold text-[#6D28D9]">minhaprimeiracompra</strong>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onOpenClub}
                  className="bg-white/10 hover:bg-white/20 text-white border border-white/25 font-semibold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition-colors"
                >
                  Conhecer o Clube
                </button>
              </div>
            </div>
            <div className="md:col-span-4 flex justify-center">
              <img
                src={OFFICIAL_MASCOT_URL}
                alt="Professora Um Minuto"
                className="w-40 sm:w-48 h-40 sm:h-48 object-contain rounded-xl bg-white p-2.5 shadow-md border border-white/20"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 items-center min-h-[230px] sm:min-h-[260px] px-14 py-8 sm:py-10 gap-6 bg-[#0F172A]">
            <div className="md:col-span-8 text-white space-y-3.5 text-center md:text-left">
              <div className="inline-flex items-center gap-1.5 bg-white/10 text-slate-200 border border-white/15 font-semibold text-xs px-3 py-1 rounded-lg">
                <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
                Plataforma Digital de Ensino
              </div>
              <h2 className="font-display font-extrabold text-2xl sm:text-4xl leading-tight tracking-tight">
                {settings.storeName} — Recursos Pedagógicos
              </h2>
              <p className="text-slate-300 text-sm sm:text-base max-w-xl leading-relaxed">
                Educação Infantil, Educação Especial, Projetos, Dicas para Professoras, Motivação, Humor e Oração.
              </p>
              <a
                href="#catalogo"
                className="inline-flex bg-[#6D28D9] hover:bg-[#5B21B6] text-white font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-xl transition-colors"
              >
                Explorar catálogo completo
              </a>
            </div>
            <div className="md:col-span-4 flex justify-center">
              <img
                src={OFFICIAL_LOGO_URL}
                alt={settings.storeName}
                className="w-40 sm:w-48 h-40 sm:h-48 object-cover rounded-xl shadow-md border border-white/15"
              />
            </div>
          </div>
        )}

        {/* Carousel arrows */}
        <button
          type="button"
          onClick={() => setBannerIndex((i) => (i === 0 ? 1 : 0))}
          aria-label="Banner anterior"
          className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-white/90 hover:bg-white text-[#0F172A] flex items-center justify-center shadow-xs transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setBannerIndex((i) => (i === 0 ? 1 : 0))}
          aria-label="Próximo banner"
          className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-white/90 hover:bg-white text-[#0F172A] flex items-center justify-center shadow-xs transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <div className="absolute bottom-3 inset-x-0 flex justify-center gap-1.5">
          {[0, 1].map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setBannerIndex(idx)}
              aria-label={`Ir para banner ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                bannerIndex === idx ? 'w-6 bg-white' : 'w-2 bg-white/40'
              }`}
            />
          ))}
        </div>
      </section>

      {/* 2 Clean Value Prop Tiles */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 px-5 py-4 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#F5F3FF] text-[#6D28D9] border border-purple-100 flex items-center justify-center shrink-0">
            <Download className="w-5 h-5" />
          </div>
          <div>
            <div className="font-display font-bold text-[#0F172A] text-sm sm:text-base leading-tight">
              Download Automático
            </div>
            <p className="text-xs text-[#475569] mt-0.5">
              Liberado na mesma hora na sua Página de Downloads.
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 px-5 py-4 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#F5F3FF] text-[#6D28D9] border border-purple-100 flex items-center justify-center shrink-0">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <div className="font-display font-bold text-[#0F172A] text-sm sm:text-base leading-tight">
              PIX Rápido e Seguro
            </div>
            <p className="text-xs text-[#475569] mt-0.5">
              Pague com QR Code ou Copia e Cola com aprovação imediata.
            </p>
          </div>
        </div>
      </section>

      {/* PRODUTOS MAIS NOVOS */}
      {selectedCategory === 'todos' && !searchQuery.trim() && newProducts.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display font-bold text-xl sm:text-2xl text-[#0F172A] tracking-tight">
                Produtos mais novos
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Lançamentos recentes prontos para imprimir e aplicar em sala.
              </p>
            </div>
            <span className="text-xs font-semibold text-[#6D28D9] bg-[#F5F3FF] border border-purple-200 px-2.5 py-1 rounded-lg">
              Novidades
            </span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {newProducts.map(renderProductCard)}
          </div>
        </section>
      )}

      {/* Category Filter Bar + Catálogo */}
      <section id="catalogo" className="scroll-mt-32">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display font-bold text-xl sm:text-2xl text-[#0F172A] tracking-tight">
              {selectedCategory === 'gratis'
                ? 'Arquivos Grátis para Você'
                : searchQuery.trim()
                ? `Resultados para "${searchQuery}"`
                : 'Conheça mais materiais'}
            </h2>
          </div>
          {(selectedCategory !== 'todos' || searchQuery.trim()) && (
            <button
              type="button"
              onClick={() => {
                onSelectCategory('todos');
                onClearSearch();
                setPage(1);
              }}
              className="text-xs font-semibold text-[#6D28D9] hover:underline"
            >
              Ver todos os materiais
            </button>
          )}
        </div>

        {/* Clean Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-2 mb-5">
          {CATEGORY_LIST.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  onSelectCategory(cat.id);
                  setPage(1);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
                  active
                    ? 'bg-[#6D28D9] text-white border-[#6D28D9]'
                    : 'bg-white text-[#475569] border-slate-200 hover:border-slate-300 hover:text-[#0F172A]'
                }`}
              >
                {cat.shortLabel}
              </button>
            );
          })}
        </div>

        {paginatedProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="font-display font-bold text-[#0F172A] text-lg mb-1">
              Nenhum recurso encontrado
            </p>
            <p className="text-sm text-[#475569] mb-4">
              Tente outro termo de busca ou escolha uma categoria diferente.
            </p>
            <button
              type="button"
              onClick={() => {
                onSelectCategory('todos');
                onClearSearch();
                setPage(1);
              }}
              className="btn-purple text-xs font-semibold px-5 py-2.5 rounded-xl"
            >
              Mostrar catálogo completo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {paginatedProducts.map(renderProductCard)}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 mt-8">
            {Array.from({ length: totalPages }).map((_, idx) => {
              const num = idx + 1;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => setPage(num)}
                  className={`w-9 h-9 rounded-xl font-semibold text-sm border transition-colors tabular-nums ${
                    safePage === num
                      ? 'bg-[#6D28D9] text-white border-[#6D28D9]'
                      : 'bg-white text-[#475569] border-slate-200 hover:border-slate-300 hover:text-[#0F172A]'
                  }`}
                >
                  {num}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* O QUE ESTÃO FALANDO */}
      {activeTestimonial && (
        <section className="rounded-xl bg-white border border-slate-200 p-6 sm:p-8">
          <div className="text-center mb-6">
            <h2 className="font-display font-bold text-xl sm:text-2xl text-[#0F172A]">
              O que as professoras estão falando
            </h2>
            <p className="text-xs text-[#475569] mt-1">
              Depoimentos reais de quem utiliza nossos materiais no dia a dia.
            </p>
          </div>

          <div className="max-w-lg mx-auto relative">
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
              <div className="bg-[#0F172A] text-white px-4 py-3 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#6D28D9] text-white font-display font-bold flex items-center justify-center text-sm">
                  {activeTestimonial.name.charAt(0)}
                </div>
                <div className="leading-tight">
                  <div className="font-semibold text-sm">{activeTestimonial.name}</div>
                  <div className="text-[11px] text-slate-300">{activeTestimonial.role}</div>
                </div>
              </div>
              <div className="bg-[#F8FAFC] p-4 space-y-2.5">
                <div className="max-w-[88%] bg-white border border-slate-200 rounded-xl rounded-tl-sm px-3.5 py-2.5 text-sm text-[#0F172A]">
                  <p>{activeTestimonial.incoming}</p>
                  <div className="text-[10px] text-slate-400 text-right mt-1">
                    {activeTestimonial.time}
                  </div>
                </div>
                <div className="max-w-[88%] ml-auto bg-[#F5F3FF] border border-purple-200 rounded-xl rounded-tr-sm px-3.5 py-2.5 text-sm text-[#0F172A]">
                  <p>{activeTestimonial.reply}</p>
                  <div className="text-[10px] text-[#6D28D9] text-right mt-1 font-medium">
                    Um Minuto · {activeTestimonial.time}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-3 mt-4">
              <button
                type="button"
                onClick={() =>
                  setTestimonialIndex((i) => (i - 1 + testimonials.length) % testimonials.length)
                }
                aria-label="Depoimento anterior"
                className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-[#475569] hover:text-[#0F172A] hover:bg-slate-50 flex items-center justify-center transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex gap-1.5">
                {testimonials.map((t, idx) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTestimonialIndex(idx)}
                    aria-label={`Ver depoimento ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all ${
                      testimonialIndex === idx ? 'w-5 bg-[#6D28D9]' : 'w-2 bg-slate-300'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setTestimonialIndex((i) => (i + 1) % testimonials.length)}
                aria-label="Próximo depoimento"
                className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-[#475569] hover:text-[#0F172A] hover:bg-slate-50 flex items-center justify-center transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Instagram Community Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3.5 text-center sm:text-left">
            <img
              src={OFFICIAL_LOGO_URL}
              alt={settings.instagramHandle}
              className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
            />
            <div>
              <div className="font-display font-bold text-[#0F172A] text-base sm:text-lg">
                {settings.instagramHandle}
              </div>
              <p className="text-xs sm:text-sm text-[#475569] max-w-md">
                {settings.slogan} Dicas diárias, recursos gratuitos, motivação e fé para professoras.
              </p>
            </div>
          </div>

          <a
            href={settings.instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="btn-purple font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-xl inline-flex items-center gap-2 shrink-0"
          >
            <Instagram className="w-4 h-4" />
            Seguir no Instagram
          </a>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          {visibleProducts.slice(0, 6).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onOpenProduct(p)}
              className="aspect-square rounded-xl overflow-hidden border border-slate-200 hover:border-[#6D28D9] transition-colors"
              title={p.name}
            >
              <ProductCoverVisual product={p} compact />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
