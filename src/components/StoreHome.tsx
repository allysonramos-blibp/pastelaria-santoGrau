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

const ITEMS_PER_PAGE = 8;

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
    return visibleProducts.filter((p) => {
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
  }, [visibleProducts, selectedCategory, searchQuery]);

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
      className="card-soft rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between"
    >
      <div>
        <button
          type="button"
          onClick={() => onOpenProduct(product)}
          className="block w-full aspect-square mb-2.5 group focus:outline-none"
        >
          <div className="w-full h-full transition-transform duration-200 group-hover:scale-[1.03]">
            <ProductCoverVisual product={product} />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onOpenProduct(product)}
          className="text-left w-full"
        >
          <h3 className="font-display font-semibold text-purple-950 text-xs sm:text-sm leading-snug line-clamp-2 min-h-[2.4rem] hover:text-purple-700 transition-colors">
            {product.name}
          </h3>
        </button>
      </div>

      <div className="mt-2 pt-1.5">
        <div className="flex items-baseline gap-1.5 mb-2">
          {product.isFree ? (
            <span className="font-display font-bold text-emerald-600 text-sm sm:text-base">
              Grátis!
            </span>
          ) : (
            <>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-[11px] text-purple-400 line-through font-mono">
                  {formatBRL(product.originalPrice)}
                </span>
              )}
              <span className="font-mono font-bold text-purple-900 text-sm sm:text-base">
                {formatBRL(product.price)}
              </span>
            </>
          )}
        </div>

        {product.isFree ? (
          <button
            type="button"
            onClick={() => onDownloadFree(product)}
            className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition-colors"
          >
            <Gift className="w-3.5 h-3.5" />
            Baixar Grátis
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onAddToCart(product)}
            className="w-full btn-yellow font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-1.5"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            Adicionar ao carrinho
          </button>
        )}
      </div>
    </article>
  );

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-8">
      {/* Promotional Carousel Banner with Official 3D Mascot */}
      <section className="relative rounded-3xl overflow-hidden shadow-lg border-2 border-purple-200 bg-gradient-to-r from-purple-700 via-violet-600 to-fuchsia-600">
        {bannerIndex === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-12 items-center min-h-[220px] sm:min-h-[250px] p-5 sm:p-8 gap-4">
            <div className="md:col-span-8 text-white space-y-3 text-center md:text-left">
              <div className="inline-flex items-center gap-1.5 bg-yellow-300 text-purple-950 font-extrabold text-xs px-3 py-1 rounded-full shadow-sm">
                <Sparkles className="w-3.5 h-3.5" />
                Oferta de Boas-Vindas
              </div>
              <h1 className="font-display font-bold text-2xl sm:text-4xl leading-tight drop-shadow-sm">
                10% de Desconto em sua primeira compra!
              </h1>
              <p className="text-purple-100 text-sm sm:text-base max-w-xl">
                {settings.slogan} Baixe recursos pedagógicos em PDF prontos para imprimir na mesma hora.
              </p>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleCopyFirstCoupon}
                  className="btn-yellow font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl inline-flex items-center gap-2"
                >
                  {copiedCoupon ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>Cupom: <strong className="font-mono">minhaprimeiracompra</strong></span>
                </button>
                <button
                  type="button"
                  onClick={onOpenClub}
                  className="bg-white/20 hover:bg-white/30 text-white border border-white/40 font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition-colors"
                >
                  Conhecer o Clube
                </button>
              </div>
            </div>
            <div className="md:col-span-4 flex justify-center">
              <img
                src={OFFICIAL_MASCOT_URL}
                alt="Professora Um Minuto"
                className="w-44 sm:w-52 h-44 sm:h-52 object-contain rounded-3xl bg-white/95 p-2 shadow-xl border-4 border-yellow-300"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 items-center min-h-[220px] sm:min-h-[250px] p-5 sm:p-8 gap-4 bg-gradient-to-r from-teal-600 via-cyan-600 to-purple-700">
            <div className="md:col-span-8 text-white space-y-3 text-center md:text-left">
              <div className="inline-flex items-center gap-1.5 bg-white text-teal-800 font-extrabold text-xs px-3 py-1 rounded-full">
                <Sparkles className="w-3.5 h-3.5" />
                Seja Bem-vindo(a)!
              </div>
              <h2 className="font-display font-bold text-2xl sm:text-4xl leading-tight">
                {settings.storeName} — Recursos Pedagógicos
              </h2>
              <p className="text-teal-50 text-sm sm:text-base max-w-xl">
                Educação Infantil, Educação Especial, Projetos, Dicas para Professoras, Motivação, Humor e Oração.
              </p>
              <a
                href="#catalogo"
                className="inline-flex btn-yellow font-bold text-xs sm:text-sm px-5 py-2.5 rounded-xl"
              >
                Clique aqui para ver nossa loja
              </a>
            </div>
            <div className="md:col-span-4 flex justify-center">
              <img
                src={OFFICIAL_LOGO_URL}
                alt={settings.storeName}
                className="w-40 sm:w-48 h-40 sm:h-48 object-cover rounded-full shadow-xl border-4 border-yellow-300"
              />
            </div>
          </div>
        )}

        {/* Carousel arrows */}
        <button
          type="button"
          onClick={() => setBannerIndex((i) => (i === 0 ? 1 : 0))}
          aria-label="Banner anterior"
          className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 hover:bg-white text-purple-800 flex items-center justify-center shadow"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => setBannerIndex((i) => (i === 0 ? 1 : 0))}
          aria-label="Próximo banner"
          className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 hover:bg-white text-purple-800 flex items-center justify-center shadow"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
        <div className="absolute bottom-2.5 inset-x-0 flex justify-center gap-1.5">
          {[0, 1].map((idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setBannerIndex(idx)}
              aria-label={`Ir para banner ${idx + 1}`}
              className={`h-2 rounded-full transition-all ${
                bannerIndex === idx ? 'w-6 bg-yellow-300' : 'w-2 bg-white/60'
              }`}
            />
          ))}
        </div>
      </section>

      {/* 2 Highlight Feature Tiles (mirrors DOWNLOAD Automático + PIX Rápido) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-pink-100 border-2 border-pink-300 px-5 py-4 flex items-center gap-4 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-pink-500 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Download className="w-6 h-6" />
          </div>
          <div>
            <div className="font-display font-bold text-purple-950 text-base sm:text-lg leading-tight">
              DOWNLOAD <span className="text-pink-600">Automático</span>
            </div>
            <p className="text-xs text-purple-800/80 font-semibold">
              Liberado na mesma hora na Página de Downloads!
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-purple-100 border-2 border-purple-300 px-5 py-4 flex items-center gap-4 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-purple-700 text-yellow-300 flex items-center justify-center shrink-0 shadow-sm">
            <QrCode className="w-6 h-6" />
          </div>
          <div>
            <div className="font-display font-bold text-purple-950 text-base sm:text-lg leading-tight">
              PIX <span className="text-purple-700">Rápido</span>
            </div>
            <p className="text-xs text-purple-800/80 font-semibold">
              Pague com QR Code ou Copia e Cola sem complicação.
            </p>
          </div>
        </div>
      </section>

      {/* PRODUTOS MAIS NOVOS */}
      {selectedCategory === 'todos' && !searchQuery.trim() && newProducts.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-bold text-xl sm:text-2xl text-purple-900 tracking-tight">
              PRODUTOS MAIS NOVOS
            </h2>
            <span className="text-xs font-bold text-teal-700 bg-teal-50 border border-teal-200 px-3 py-1 rounded-full">
              Novidades
            </span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {newProducts.map(renderProductCard)}
          </div>
        </section>
      )}

      {/* Category Filter Bar + CONHEÇA MAIS */}
      <section id="catalogo" className="scroll-mt-32">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="font-display font-bold text-xl sm:text-2xl text-purple-900 tracking-tight">
            {selectedCategory === 'gratis'
              ? 'ARQUIVOS GRÁTIS PARA VOCÊ'
              : searchQuery.trim()
              ? `BUSCA: "${searchQuery}"`
              : 'CONHEÇA MAIS'}
          </h2>
          {(selectedCategory !== 'todos' || searchQuery.trim()) && (
            <button
              type="button"
              onClick={() => {
                onSelectCategory('todos');
                onClearSearch();
                setPage(1);
              }}
              className="text-xs font-bold text-purple-700 hover:underline"
            >
              Ver todos os materiais
            </button>
          )}
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-2 mb-4">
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
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border ${
                  active
                    ? 'bg-purple-700 text-white border-purple-800 shadow-sm'
                    : 'bg-white text-purple-900 border-purple-200 hover:border-purple-400'
                }`}
              >
                {cat.shortLabel}
              </button>
            );
          })}
        </div>

        {paginatedProducts.length === 0 ? (
          <div className="card-soft rounded-2xl p-8 text-center">
            <p className="font-display font-bold text-purple-800 text-lg mb-1">
              Nenhum recurso encontrado
            </p>
            <p className="text-sm text-purple-600 mb-4">
              Tente outro termo de busca ou escolha uma categoria diferente.
            </p>
            <button
              type="button"
              onClick={() => {
                onSelectCategory('todos');
                onClearSearch();
                setPage(1);
              }}
              className="btn-purple text-xs font-bold px-5 py-2.5 rounded-xl"
            >
              Mostrar catálogo completo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {paginatedProducts.map(renderProductCard)}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 mt-6">
            {Array.from({ length: totalPages }).map((_, idx) => {
              const num = idx + 1;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => setPage(num)}
                  className={`w-9 h-9 rounded-xl font-bold text-sm border transition-colors ${
                    safePage === num
                      ? 'bg-purple-700 text-white border-purple-800'
                      : 'bg-white text-purple-800 border-purple-200 hover:bg-purple-50'
                  }`}
                >
                  {num}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* O QUE ESTÃO FALANDO (WhatsApp testimonials carousel) */}
      {activeTestimonial && (
        <section className="rounded-3xl bg-purple-50/80 border-2 border-purple-200 p-5 sm:p-7">
          <h2 className="font-display font-bold text-xl sm:text-2xl text-purple-900 text-center mb-5">
            O QUE ESTÃO FALANDO
          </h2>

          <div className="max-w-lg mx-auto relative">
            <div className="rounded-2xl overflow-hidden shadow-md border border-emerald-200 bg-white">
              <div className="bg-emerald-700 text-white px-4 py-2.5 flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-yellow-300 text-purple-950 font-display font-bold flex items-center justify-center text-sm">
                  {activeTestimonial.name.charAt(0)}
                </div>
                <div className="leading-tight">
                  <div className="font-bold text-sm">{activeTestimonial.name}</div>
                  <div className="text-[11px] text-emerald-100">{activeTestimonial.role}</div>
                </div>
              </div>
              <div className="bg-whatsapp-doodle p-4 space-y-2.5">
                <div className="max-w-[88%] bg-white rounded-2xl rounded-tl-sm px-3.5 py-2.5 shadow-xs text-sm text-gray-800">
                  <p>{activeTestimonial.incoming}</p>
                  <div className="text-[10px] text-gray-400 text-right mt-1">{activeTestimonial.time}</div>
                </div>
                <div className="max-w-[88%] ml-auto bg-[#dcf8c6] rounded-2xl rounded-tr-sm px-3.5 py-2.5 shadow-xs text-sm text-gray-800">
                  <p>{activeTestimonial.reply}</p>
                  <div className="text-[10px] text-emerald-700 text-right mt-1">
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
                className="w-8 h-8 rounded-full bg-white border border-purple-200 text-purple-700 flex items-center justify-center shadow-xs hover:bg-purple-100"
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
                    className={`h-2 rounded-full transition-all ${
                      testimonialIndex === idx ? 'w-5 bg-purple-700' : 'w-2 bg-purple-300'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setTestimonialIndex((i) => (i + 1) % testimonials.length)}
                aria-label="Próximo depoimento"
                className="w-8 h-8 rounded-full bg-white border border-purple-200 text-purple-700 flex items-center justify-center shadow-xs hover:bg-purple-100"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Instagram Community Card */}
      <section className="card-soft rounded-3xl p-5 sm:p-7">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3.5 text-center sm:text-left">
            <img
              src={OFFICIAL_LOGO_URL}
              alt={settings.instagramHandle}
              className="w-16 h-16 rounded-full object-cover border-4 border-pink-300 shadow-sm shrink-0"
            />
            <div>
              <div className="font-display font-bold text-purple-950 text-lg">
                {settings.instagramHandle}
              </div>
              <p className="text-xs sm:text-sm text-purple-700 font-semibold max-w-md">
                {settings.slogan} Dicas diárias, recursos gratuitos, motivação e fé para professoras.
              </p>
            </div>
          </div>

          <a
            href={settings.instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="btn-pink font-bold text-xs sm:text-sm px-5 py-2.5 rounded-xl inline-flex items-center gap-2 shrink-0"
          >
            <Instagram className="w-4 h-4" />
            Visite meu Instagram
          </a>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
          {visibleProducts.slice(0, 6).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onOpenProduct(p)}
              className="aspect-square rounded-xl overflow-hidden hover:scale-105 transition-transform"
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
