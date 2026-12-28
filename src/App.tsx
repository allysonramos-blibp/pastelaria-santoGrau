import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import {
  AuthUser,
  CartItem,
  Coupon,
  DigitalOrder,
  Product,
  StoreSettings,
  Testimonial,
  ViewRoute,
} from './types';
import {
  DEFAULT_COUPONS,
  DEFAULT_PRODUCTS,
  DEFAULT_SETTINGS,
  DEFAULT_TESTIMONIALS,
} from './data/initialData';
import { apiService } from './services/api';
import { authService } from './services/auth';
import { downloadProductKit } from './utils/download';
import { StoreHeader } from './components/StoreHeader';
import { StoreHome } from './components/StoreHome';
import { ProductDetailView } from './components/ProductDetailView';
import { StoreFooter } from './components/StoreFooter';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView } from './components/CheckoutView';
import { DownloadsArea } from './components/DownloadsArea';
import { ClubModal } from './components/ClubModal';
import { LoginModal } from './components/LoginModal';
import { AdminPanel } from './components/AdminPanel';
import { WhatsAppWidget } from './components/WhatsAppWidget';

const CART_STORAGE_KEY = 'um_minuto_cart_v1';

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function App() {
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [coupons, setCoupons] = useState<Coupon[]>(DEFAULT_COUPONS);
  const [testimonials, setTestimonials] = useState<Testimonial[]>(DEFAULT_TESTIMONIALS);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);

  const [route, setRoute] = useState<ViewRoute>('home');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);

  const [user, setUser] = useState<AuthUser | null>(() => authService.getCurrentUser());
  const [loginOpen, setLoginOpen] = useState(false);
  const [clubOpen, setClubOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [lastOrder, setLastOrder] = useState<DigitalOrder | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    apiService
      .getSyncBundle()
      .then((bundle) => {
        if (Array.isArray(bundle.products) && bundle.products.length > 0) {
          setProducts(bundle.products);
        }
        if (Array.isArray(bundle.coupons)) {
          setCoupons(bundle.coupons);
        }
        if (Array.isArray(bundle.testimonials) && bundle.testimonials.length > 0) {
          setTestimonials(bundle.testimonials);
        }
        if (bundle.settings) {
          setSettings(bundle.settings);
        }
      })
      .catch(() => {
        // fallback silently to default seed data
      });

    if (authService.getToken()) {
      authService.refreshSession().then((refreshed) => setUser(refreshed));
    }
  }, []);

  const cartCount = cart.reduce((acc, i) => acc + i.quantity, 0);
  const cartSubtotal = cart.reduce((acc, i) => acc + i.totalPrice, 0);
  const cartTotal = appliedCoupon
    ? Math.max(0, cartSubtotal - (cartSubtotal * appliedCoupon.discountPercent) / 100)
    : cartSubtotal;

  const navigate = (target: ViewRoute) => {
    if (target === 'admin' && !authService.isStaff(user)) {
      setLoginOpen(true);
      return;
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCategory = (catId: string) => {
    setSelectedCategory(catId);
    setRoute('home');
    setTimeout(() => {
      const el = document.getElementById('catalogo');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleOpenProduct = (product: Product) => {
    setSelectedProduct(product);
    setRoute('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: i.quantity + 1, totalPrice: (i.quantity + 1) * i.price }
            : i
        );
      }
      return [
        ...prev,
        {
          id: `ci-${product.id}`,
          productId: product.id,
          name: product.name,
          price: product.price,
          originalPrice: product.originalPrice,
          quantity: 1,
          totalPrice: product.price,
          fileName: product.fileName,
          themeColor: product.themeColor,
          coverVariant: product.coverVariant,
          imageUrl: product.imageUrl,
        },
      ];
    });
    setCartOpen(true);
    showToast(`"${product.name}" adicionado à sacola!`);
  };

  const handleUpdateQty = (id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id !== id) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          return { ...item, quantity: nextQty, totalPrice: nextQty * item.price };
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const handleRemoveItem = (id: string) => {
    setCart((prev) => prev.filter((item) => item.id !== id));
  };

  const handleApplyCoupon = async (code: string) => {
    setCouponError(null);
    const clean = code.trim();
    if (!clean) return;
    try {
      const res = await apiService.validateCoupon(clean, cartSubtotal);
      if (!res.valid || !res.coupon) {
        setCouponError(res.error || 'Cupom inválido.');
        return;
      }
      setAppliedCoupon(res.coupon);
      showToast(`Cupom "${res.coupon.code}" aplicado (-${res.coupon.discountPercent}%)!`);
    } catch {
      const local = coupons.find((c) => c.active && c.code.toLowerCase() === clean.toLowerCase());
      if (local && cartSubtotal >= (local.minOrder || 0)) {
        setAppliedCoupon(local);
        showToast(`Cupom "${local.code}" aplicado!`);
      } else {
        setCouponError('Cupom inválido ou não atingiu o valor mínimo.');
      }
    }
  };

  const handleDownloadFree = async (product: Product) => {
    showToast(`Preparando "${product.name}"...`);
    await downloadProductKit(product);
  };

  const handleOrderCompleted = (result: {
    order: DigitalOrder;
    customer?: AuthUser | null;
    token?: string | null;
  }) => {
    if (result.token && result.customer) {
      authService.saveSession(result.token, result.customer);
      setUser(result.customer);
    }
    setLastOrder(result.order);
    setCart([]);
    setAppliedCoupon(null);
    setCouponError(null);
    setRoute('downloads');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`Pedido #${result.order.orderNumber} confirmado! Downloads liberados.`);
  };

  const handleCopyCoupon = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    showToast(`Cupom "${code}" copiado!`);
  };

  const handleLogout = () => {
    authService.logout();
    setUser(null);
    if (route === 'admin') setRoute('home');
    showToast('Você saiu da sua conta.');
  };

  return (
    <div className="min-h-screen flex flex-col bg-pedagogic-pattern text-[#3f2e3e]">
      <StoreHeader
        settings={settings}
        user={user}
        cartCount={cartCount}
        cartTotal={cartTotal}
        searchQuery={searchQuery}
        activeRoute={route}
        onSearchChange={(q) => {
          setSearchQuery(q);
          if (route !== 'home') setRoute('home');
        }}
        onSearchSubmit={() => {
          setRoute('home');
          const el = document.getElementById('catalogo');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }}
        onNavigate={navigate}
        onSelectCategory={handleSelectCategory}
        onOpenCart={() => setCartOpen(true)}
        onOpenLogin={() => setLoginOpen(true)}
        onOpenClub={() => setClubOpen(true)}
        onOpenContact={() => setContactOpen(true)}
        onLogout={handleLogout}
      />

      <main className="flex-1">
        {route === 'home' && (
          <StoreHome
            products={products}
            testimonials={testimonials}
            settings={settings}
            selectedCategory={selectedCategory}
            searchQuery={searchQuery}
            onSelectCategory={handleSelectCategory}
            onClearSearch={() => setSearchQuery('')}
            onOpenProduct={handleOpenProduct}
            onAddToCart={handleAddToCart}
            onDownloadFree={handleDownloadFree}
            onOpenClub={() => setClubOpen(true)}
            onCopyCoupon={handleCopyCoupon}
          />
        )}

        {route === 'product' && selectedProduct && (
          <ProductDetailView
            product={selectedProduct}
            allProducts={products}
            onBack={() => navigate('home')}
            onSelectCategory={handleSelectCategory}
            onOpenProduct={handleOpenProduct}
            onAddToCart={handleAddToCart}
            onDownloadFree={handleDownloadFree}
          />
        )}

        {route === 'checkout' && (
          <CheckoutView
            items={cart}
            products={products}
            settings={settings}
            user={user}
            appliedCoupon={appliedCoupon}
            couponError={couponError}
            onApplyCoupon={handleApplyCoupon}
            onRemoveCoupon={() => setAppliedCoupon(null)}
            onBack={() => navigate('home')}
            onOpenLogin={() => setLoginOpen(true)}
            onOrderCompleted={handleOrderCompleted}
          />
        )}

        {route === 'downloads' && (
          <DownloadsArea
            user={user}
            products={products}
            lastOrder={lastOrder}
            onBack={() => navigate('home')}
            onOpenLogin={() => setLoginOpen(true)}
            onOpenClub={() => setClubOpen(true)}
          />
        )}

        {route === 'admin' && authService.isStaff(user) && (
          <AdminPanel
            products={products}
            settings={settings}
            onBack={() => navigate('home')}
            onCatalogUpdated={(nextProducts, nextCoupons, nextSettings) => {
              setProducts(nextProducts);
              if (nextCoupons) setCoupons(nextCoupons);
              if (nextSettings) setSettings(nextSettings);
            }}
          />
        )}
      </main>

      <StoreFooter
        settings={settings}
        contactModalOpen={contactOpen}
        onOpenContactModal={() => setContactOpen(true)}
        onCloseContactModal={() => setContactOpen(false)}
      />

      {/* Slide-over Bag Drawer */}
      <CartDrawer
        open={cartOpen}
        items={cart}
        appliedCoupon={appliedCoupon}
        couponError={couponError}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onApplyCoupon={handleApplyCoupon}
        onRemoveCoupon={() => setAppliedCoupon(null)}
        onProceedToCheckout={() => {
          setCartOpen(false);
          navigate('checkout');
        }}
      />

      {/* Clube de Assinatura Modal */}
      <ClubModal
        open={clubOpen}
        settings={settings}
        user={user}
        onClose={() => setClubOpen(false)}
        onOpenLogin={() => setLoginOpen(true)}
        onSubscribed={(updatedUser) => {
          setUser(updatedUser);
          setRoute('downloads');
          showToast('Clube Um Minuto ativado! Todos os downloads estão liberados.');
        }}
      />

      {/* Login / Register Modal */}
      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={(loggedUser) => {
          setUser(loggedUser);
          setLoginOpen(false);
          if (loggedUser.role === 'ADMIN' || loggedUser.role === 'GERENTE') {
            setRoute('admin');
            showToast(`Bem-vindo(a), ${loggedUser.name}! Painel de gestão aberto.`);
          } else {
            showToast(`Bem-vinda, ${loggedUser.name}!`);
          }
        }}
      />

      {/* Floating WhatsApp & Bag */}
      <WhatsAppWidget
        settings={settings}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        hideBagButton={route === 'checkout' || route === 'admin'}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-14 right-4 z-50 bg-purple-900 text-white text-xs font-bold px-4 py-3 rounded-2xl shadow-xl border border-purple-700 flex items-center gap-2 max-w-xs">
          <Check className="w-4 h-4 text-yellow-300 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default App;
