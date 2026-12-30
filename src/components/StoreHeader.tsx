import React, { useState } from 'react';
import {
  Download,
  Gift,
  Instagram,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { AuthUser, StoreSettings, ViewRoute } from '../types';
import { CATEGORY_LIST, OFFICIAL_LOGO_URL } from '../data/initialData';
import { buildWhatsAppUrl, formatBRL } from '../utils/format';

interface StoreHeaderProps {
  settings: StoreSettings;
  user: AuthUser | null;
  cartCount: number;
  cartTotal: number;
  searchQuery: string;
  activeRoute: ViewRoute;
  onSearchChange: (q: string) => void;
  onSearchSubmit: () => void;
  onNavigate: (route: ViewRoute) => void;
  onSelectCategory: (catId: string) => void;
  onOpenCart: () => void;
  onOpenLogin: () => void;
  onOpenClub: () => void;
  onOpenContact: () => void;
  onLogout: () => void;
}

export const StoreHeader: React.FC<StoreHeaderProps> = ({
  settings,
  user,
  cartCount,
  cartTotal,
  searchQuery,
  activeRoute,
  onSearchChange,
  onSearchSubmit,
  onNavigate,
  onSelectCategory,
  onOpenCart,
  onOpenLogin,
  onOpenClub,
  onOpenContact,
  onLogout,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const isStaff = user?.role === 'ADMIN' || user?.role === 'GERENTE';

  const handleCategoryClick = (catId: string) => {
    onSelectCategory(catId);
    setMenuOpen(false);
  };

  return (
    <>
      <header className="w-full bg-white border-b border-purple-100 sticky top-0 z-40 shadow-xs">
        {/* Top utility bar (mirrors screenshot: profile + Arquivos Grátis Aqui!) */}
        <div className="bg-gradient-to-r from-purple-700 via-violet-700 to-purple-800 text-white">
          <div className="max-w-6xl mx-auto px-3 sm:px-6 h-10 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              {user ? (
                <button
                  onClick={() => onNavigate('downloads')}
                  className="flex items-center gap-1.5 font-semibold hover:text-yellow-300 transition-colors truncate"
                >
                  <User className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Olá, {user.name.split(' ')[0]}</span>
                  {user.isSubscriber && (
                    <span className="bg-yellow-300 text-purple-900 font-extrabold text-[10px] px-1.5 py-0.5 rounded-full">
                      Clube
                    </span>
                  )}
                </button>
              ) : (
                <button
                  onClick={onOpenLogin}
                  className="flex items-center gap-1.5 font-semibold hover:text-yellow-300 transition-colors"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>Entrar / Criar conta</span>
                </button>
              )}

              {isStaff && (
                <button
                  onClick={() => onNavigate('admin')}
                  className={`inline-flex items-center gap-1 ml-1 sm:ml-2 px-2 py-0.5 rounded-md font-bold transition-colors shrink-0 ${
                    activeRoute === 'admin'
                      ? 'bg-yellow-300 text-purple-900'
                      : 'bg-white/15 hover:bg-white/25 text-white'
                  }`}
                >
                  <Settings className="w-3 h-3" />
                  <span>Painel</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => onSelectCategory('gratis')}
                className="inline-flex items-center gap-1.5 bg-yellow-300 hover:bg-yellow-200 text-purple-950 font-extrabold px-3 py-1 rounded-full shadow-sm transition-colors text-[11px]"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>Arquivos Grátis Aqui!</span>
              </button>
              {user && (
                <button
                  onClick={onLogout}
                  title="Sair da conta"
                  className="p-1 text-purple-200 hover:text-white transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Main Brand + Actions Row */}
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMenuOpen(true)}
              aria-label="Abrir menu"
              className="p-2 rounded-xl border border-purple-200 text-purple-700 hover:bg-purple-50 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              onClick={() => onNavigate('home')}
              className="flex items-center gap-2.5 text-left group"
            >
              <img
                src={OFFICIAL_LOGO_URL}
                alt={settings.storeName}
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl object-cover border-2 border-purple-200 shadow-sm group-hover:scale-105 transition-transform"
              />
              <div className="leading-tight">
                <div className="font-display font-bold text-lg sm:text-xl text-purple-800 tracking-tight">
                  {settings.storeName}
                </div>
                <div className="hidden sm:block text-[11px] font-semibold text-teal-700">
                  Recursos Pedagógicos em PDF
                </div>
              </div>
            </button>
          </div>

          {/* Search Bar (Desktop inline) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit();
            }}
            className="hidden md:flex flex-1 max-w-md mx-4"
          >
            <div className="flex w-full rounded-xl overflow-hidden border-2 border-purple-200 focus-within:border-purple-600 bg-purple-50/40">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Faça sua busca aqui"
                className="flex-1 bg-transparent px-3.5 py-2 text-sm text-purple-950 placeholder:text-purple-400 outline-none"
              />
              <button
                type="submit"
                aria-label="Buscar"
                className="bg-purple-700 hover:bg-purple-800 text-white px-4 flex items-center justify-center transition-colors"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Right CTAs: Club + Cart */}
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenClub}
              className="hidden sm:inline-flex items-center gap-1.5 btn-purple text-xs font-bold px-3.5 py-2 rounded-xl"
            >
              <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
              Clube de assinatura
            </button>
            <button
              onClick={onOpenCart}
              className="inline-flex items-center gap-2 bg-pink-100 hover:bg-pink-200 border border-pink-300 text-purple-900 font-bold text-xs sm:text-sm px-3 py-2 rounded-xl transition-colors"
            >
              <ShoppingBag className="w-4 h-4 text-pink-600" />
              <span className="font-mono font-bold text-xs">{formatBRL(cartTotal)}</span>
              <span className="bg-yellow-300 text-purple-950 text-[10px] font-extrabold w-5 h-5 rounded-full inline-flex items-center justify-center">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden px-3 pb-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit();
            }}
            className="flex w-full rounded-xl overflow-hidden border-2 border-purple-200 focus-within:border-purple-600 bg-purple-50/40"
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Faça sua busca aqui"
              className="flex-1 bg-transparent px-3 py-2 text-sm text-purple-950 placeholder:text-purple-400 outline-none"
            />
            <button
              type="submit"
              aria-label="Buscar"
              className="bg-purple-700 text-white px-3.5 flex items-center justify-center"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Circular Pastel Icon Navigation Bar (mirrors screenshots) */}
        <div className="bg-brand-ribbon border-t border-purple-200/70">
          <div className="max-w-6xl mx-auto px-3 py-2 flex items-center justify-center gap-3 sm:gap-5 overflow-x-auto scrollbar-none">
            <a
              href={settings.instagramUrl}
              target="_blank"
              rel="noreferrer"
              title="Instagram"
              className="w-10 h-10 rounded-full bg-pink-200 border-2 border-pink-400 text-pink-800 flex items-center justify-center shadow-xs hover:scale-110 transition-transform shrink-0"
            >
              <Instagram className="w-4 h-4" />
            </a>
            <a
              href={buildWhatsAppUrl(
                settings.whatsappNumber,
                'Olá! Vim pela loja Um Minuto e gostaria de tirar uma dúvida sobre os materiais pedagógicos.'
              )}
              target="_blank"
              rel="noreferrer"
              title="WhatsApp"
              className="w-10 h-10 rounded-full bg-teal-100 border-2 border-teal-400 text-teal-700 flex items-center justify-center shadow-xs hover:scale-110 transition-transform shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
            </a>
            <button
              onClick={onOpenContact}
              title="Fale Conosco"
              className="w-10 h-10 rounded-full bg-yellow-200 border-2 border-yellow-400 text-amber-800 flex items-center justify-center shadow-xs hover:scale-110 transition-transform shrink-0"
            >
              <Mail className="w-4 h-4" />
            </button>
            <button
              onClick={() => onNavigate('downloads')}
              title="Meus Downloads"
              className="w-10 h-10 rounded-full bg-pink-300 border-2 border-pink-500 text-purple-900 flex items-center justify-center shadow-xs hover:scale-110 transition-transform shrink-0"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              onClick={onOpenCart}
              title="Sacola"
              className="relative w-10 h-10 rounded-full bg-teal-200 border-2 border-teal-500 text-teal-900 flex items-center justify-center shadow-xs hover:scale-110 transition-transform shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-purple-700 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </button>
            <button
              onClick={onOpenClub}
              className="sm:hidden inline-flex items-center gap-1 bg-purple-700 text-white text-[11px] font-bold px-3 py-2 rounded-full shrink-0"
            >
              <Sparkles className="w-3 h-3 text-yellow-300" />
              Clube
            </button>
          </div>
        </div>
      </header>

      {/* Slide-out Menu Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-purple-950/50 backdrop-blur-xs"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col">
            <div className="p-4 border-b border-purple-100 flex items-center justify-between bg-brand-ribbon">
              <div className="flex items-center gap-2.5">
                <img
                  src={OFFICIAL_LOGO_URL}
                  alt={settings.storeName}
                  className="w-10 h-10 rounded-xl object-cover border border-purple-200"
                />
                <div>
                  <div className="font-display font-bold text-purple-900">{settings.storeName}</div>
                  <div className="text-[11px] text-purple-700 font-semibold">Menu da Loja</div>
                </div>
              </div>
              <button
                onClick={() => setMenuOpen(false)}
                className="p-1.5 rounded-lg bg-white/80 text-purple-700 hover:bg-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              <div className="space-y-1.5">
                <button
                  onClick={() => {
                    onNavigate('home');
                    setMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl font-bold text-purple-900 hover:bg-purple-50"
                >
                  Início / Vitrine
                </button>
                <button
                  onClick={() => {
                    onNavigate('downloads');
                    setMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl font-bold text-teal-700 hover:bg-teal-50 flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Meus Downloads
                </button>
                <button
                  onClick={() => {
                    onOpenClub();
                    setMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl font-bold text-purple-700 hover:bg-purple-50 flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  Clube de Assinatura
                </button>
                {isStaff && (
                  <button
                    onClick={() => {
                      onNavigate('admin');
                      setMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl font-bold bg-purple-700 text-white flex items-center gap-2"
                  >
                    <Settings className="w-4 h-4" />
                    Painel de Gestão (ADM)
                  </button>
                )}
              </div>

              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-purple-400 px-3 mb-2">
                  Categorias
                </div>
                <div className="space-y-1">
                  {CATEGORY_LIST.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => handleCategoryClick(cat.id)}
                      className="w-full text-left px-3 py-2 rounded-xl text-sm font-semibold text-purple-900 hover:bg-purple-50 flex items-center justify-between"
                    >
                      <span>{cat.label}</span>
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-purple-100 bg-purple-50/60">
              {user ? (
                <button
                  onClick={() => {
                    onLogout();
                    setMenuOpen(false);
                  }}
                  className="w-full py-2.5 rounded-xl border border-red-200 bg-white text-red-600 font-bold text-sm flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  Sair ({user.name.split(' ')[0]})
                </button>
              ) : (
                <button
                  onClick={() => {
                    onOpenLogin();
                    setMenuOpen(false);
                  }}
                  className="w-full py-2.5 rounded-xl btn-purple font-bold text-sm flex items-center justify-center gap-2"
                >
                  <User className="w-4 h-4" />
                  Já é assinante? Faça login
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
