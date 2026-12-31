import React, { useState } from 'react';
import {
  BookOpen,
  Download,
  FolderOpen,
  Gift,
  Heart,
  Instagram,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Tag,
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

const getCategoryIcon = (catId: string) => {
  switch (catId) {
    case 'todos':
      return LayoutGrid;
    case 'gratis':
      return Gift;
    case 'educacao-especial':
      return Heart;
    case 'educacao-infantil':
    case 'alfabetizacao':
      return BookOpen;
    case 'dicas-professoras':
      return Sparkles;
    case 'datas-comemorativas':
    case 'projetos':
      return Tag;
    default:
      return FolderOpen;
  }
};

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
      <header className="w-full bg-white border-b border-slate-200 sticky top-0 z-40">
        {/* Slim utility strip */}
        <div className="bg-[#F8FAFC] border-b border-slate-200 text-[#475569]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              {user ? (
                <button
                  onClick={() => onNavigate('downloads')}
                  className="flex items-center gap-1.5 font-medium text-[#0F172A] hover:text-[#6D28D9] transition-colors truncate"
                >
                  <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">Olá, {user.name.split(' ')[0]}</span>
                  {user.isSubscriber && (
                    <span className="bg-[#6D28D9] text-white font-semibold text-[10px] px-1.5 py-0.5 rounded-md">
                      Clube
                    </span>
                  )}
                </button>
              ) : (
                <button
                  onClick={onOpenLogin}
                  className="flex items-center gap-1.5 font-medium text-[#475569] hover:text-[#0F172A] transition-colors"
                >
                  <User className="w-3.5 h-3.5 text-slate-400" />
                  <span>Entrar ou criar conta</span>
                </button>
              )}

              {isStaff && (
                <button
                  onClick={() => onNavigate('admin')}
                  className={`inline-flex items-center gap-1 ml-1 px-2 py-0.5 rounded-md font-semibold text-[11px] transition-colors shrink-0 ${
                    activeRoute === 'admin'
                      ? 'bg-[#6D28D9] text-white'
                      : 'bg-white border border-slate-200 text-[#0F172A] hover:border-[#6D28D9] hover:text-[#6D28D9]'
                  }`}
                >
                  <Settings className="w-3 h-3" />
                  <span>{user?.role === 'ADMIN' ? 'Painel ADM' : 'Painel Gerente'}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => onSelectCategory('gratis')}
                className="inline-flex items-center gap-1.5 bg-[#FACC15] hover:bg-[#eab308] text-[#0F172A] font-bold px-2.5 py-1 rounded-lg transition-colors text-[11px]"
              >
                <Gift className="w-3.5 h-3.5" />
                <span>Arquivos Grátis</span>
              </button>
              {user && (
                <button
                  onClick={onLogout}
                  title="Sair da conta"
                  className="p-1 text-slate-400 hover:text-[#0F172A] transition-colors rounded-md"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Main Brand + Search + Actions Row */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3 bg-white">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setMenuOpen(true)}
              aria-label="Abrir menu"
              className="p-2 rounded-xl border border-slate-200 text-[#475569] hover:text-[#0F172A] hover:bg-slate-50 transition-colors"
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
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl object-cover border border-slate-200 shrink-0"
              />
              <div className="leading-tight">
                <div className="font-display font-bold text-base sm:text-lg text-[#0F172A] tracking-tight group-hover:text-[#6D28D9] transition-colors">
                  {settings.storeName}
                </div>
                <div className="hidden sm:block text-[11px] font-medium text-[#475569]">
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
            <div className="flex w-full rounded-xl overflow-hidden border border-slate-200 focus-within:border-[#6D28D9] focus-within:ring-2 focus-within:ring-[#6D28D9]/15 bg-[#F8FAFC] transition-all">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Buscar apostilas, jogos, temas BNCC..."
                className="flex-1 bg-transparent px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none"
              />
              <button
                type="submit"
                aria-label="Buscar"
                className="px-3.5 text-slate-500 hover:text-[#6D28D9] flex items-center justify-center transition-colors"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Right CTAs: Club + Cart */}
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenClub}
              className="hidden sm:inline-flex items-center gap-1.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-xs font-semibold px-3.5 py-2.5 rounded-xl transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Clube de assinatura
            </button>
            <button
              onClick={onOpenCart}
              className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 border border-slate-200 text-[#0F172A] font-semibold text-xs sm:text-sm px-3 py-2 rounded-xl transition-colors"
            >
              <ShoppingBag className="w-4 h-4 text-[#475569]" />
              <span className="tabular-nums font-bold text-xs text-[#0F172A]">
                {formatBRL(cartTotal)}
              </span>
              <span className="bg-[#6D28D9] text-white text-[10px] font-bold min-w-5 h-5 px-1 rounded-md inline-flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden px-4 pb-3 bg-white">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearchSubmit();
            }}
            className="flex w-full rounded-xl overflow-hidden border border-slate-200 focus-within:border-[#6D28D9] bg-[#F8FAFC]"
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Buscar apostilas, jogos, temas..."
              className="flex-1 bg-transparent px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none"
            />
            <button
              type="submit"
              aria-label="Buscar"
              className="px-3.5 text-slate-500 hover:text-[#6D28D9] flex items-center justify-center"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Clean White Monochromatic Quick-Nav Bar (No rainbow gradient, no colored circles) */}
        <div className="bg-white border-t border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-start sm:justify-center gap-1 sm:gap-2 overflow-x-auto scrollbar-none">
            <a
              href={settings.instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#475569] hover:text-[#6D28D9] hover:bg-slate-50 transition-colors shrink-0"
            >
              <Instagram className="w-3.5 h-3.5 text-slate-400" />
              <span>Instagram</span>
            </a>
            <a
              href={buildWhatsAppUrl(
                settings.whatsappNumber,
                'Olá! Vim pela loja Um Minuto e gostaria de tirar uma dúvida sobre os materiais pedagógicos.'
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#475569] hover:text-[#6D28D9] hover:bg-slate-50 transition-colors shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5 text-slate-400" />
              <span>WhatsApp</span>
            </a>
            <button
              onClick={onOpenContact}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#475569] hover:text-[#6D28D9] hover:bg-slate-50 transition-colors shrink-0"
            >
              <Mail className="w-3.5 h-3.5 text-slate-400" />
              <span>Fale Conosco</span>
            </button>
            <button
              onClick={() => onNavigate('downloads')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors shrink-0 ${
                activeRoute === 'downloads'
                  ? 'text-[#6D28D9] bg-purple-50'
                  : 'text-[#475569] hover:text-[#6D28D9] hover:bg-slate-50'
              }`}
            >
              <Download className="w-3.5 h-3.5 text-slate-400" />
              <span>Meus Downloads</span>
            </button>
            <button
              onClick={onOpenCart}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#475569] hover:text-[#6D28D9] hover:bg-slate-50 transition-colors shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-slate-400" />
              <span>Sacola{cartCount > 0 ? ` (${cartCount})` : ''}</span>
            </button>
            <button
              onClick={onOpenClub}
              className="sm:hidden inline-flex items-center gap-1.5 bg-[#6D28D9] text-white text-xs font-semibold px-3 py-1.5 rounded-lg shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Clube
            </button>
          </div>
        </div>
      </header>

      {/* Slide-out Menu Drawer (Solid white header, monochromatic category icons) */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="relative z-10 w-80 max-w-[85vw] bg-white h-full shadow-2xl border-r border-slate-200 flex flex-col">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-white">
              <div className="flex items-center gap-2.5">
                <img
                  src={OFFICIAL_LOGO_URL}
                  alt={settings.storeName}
                  className="w-9 h-9 rounded-xl object-cover border border-slate-200"
                />
                <div>
                  <div className="font-display font-bold text-sm text-[#0F172A]">
                    {settings.storeName}
                  </div>
                  <div className="text-[11px] text-[#475569] font-medium">Menu da Loja</div>
                </div>
              </div>
              <button
                onClick={() => setMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 transition-colors"
                aria-label="Fechar menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              <div className="space-y-1">
                <button
                  onClick={() => {
                    onNavigate('home');
                    setMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-[#0F172A] hover:bg-slate-50 flex items-center gap-2.5 transition-colors"
                >
                  <LayoutGrid className="w-4 h-4 text-slate-400" />
                  Início / Vitrine
                </button>
                <button
                  onClick={() => {
                    onNavigate('downloads');
                    setMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-[#0F172A] hover:bg-slate-50 flex items-center gap-2.5 transition-colors"
                >
                  <Download className="w-4 h-4 text-slate-400" />
                  Meus Downloads
                </button>
                <button
                  onClick={() => {
                    onOpenClub();
                    setMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-[#6D28D9] hover:bg-purple-50 flex items-center gap-2.5 transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-[#6D28D9]" />
                  Clube de Assinatura
                </button>
                {isStaff && (
                  <button
                    onClick={() => {
                      onNavigate('admin');
                      setMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold bg-[#6D28D9] text-white hover:bg-[#5B21B6] flex items-center gap-2.5 transition-colors"
                  >
                    <Settings className="w-4 h-4" />
                    {user?.role === 'ADMIN' ? 'Painel de Gestão (ADM)' : 'Painel Gerente'}
                  </button>
                )}
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-3 mb-2">
                  Categorias
                </div>
                <div className="space-y-0.5">
                  {CATEGORY_LIST.map((cat) => {
                    const Icon = getCategoryIcon(cat.id);
                    return (
                      <button
                        key={cat.id}
                        onClick={() => handleCategoryClick(cat.id)}
                        className="w-full text-left px-3 py-2 rounded-xl text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-slate-50 flex items-center gap-2.5 transition-colors group"
                      >
                        <Icon className="w-4 h-4 text-slate-400 group-hover:text-[#6D28D9] transition-colors shrink-0" />
                        <span className="truncate">{cat.label}</span>
                        {cat.id === 'gratis' && (
                          <span className="ml-auto bg-[#FACC15] text-[#0F172A] text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                            Grátis
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 bg-[#F8FAFC]">
              {user ? (
                <button
                  onClick={() => {
                    onLogout();
                    setMenuOpen(false);
                  }}
                  className="w-full py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-[#475569] font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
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
                  className="w-full py-2.5 rounded-xl btn-purple font-semibold text-sm flex items-center justify-center gap-2"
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
