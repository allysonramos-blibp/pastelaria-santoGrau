export type ProductCategory =
  | 'kit_sala'
  | 'educacao_infantil'
  | 'educacao_especial'
  | 'pedagogicos'
  | 'projetos'
  | 'dicas'
  | 'motivacao'
  | 'humor'
  | 'oracao';

export type CoverVariant =
  | 'circo'
  | 'formatura'
  | 'alimentacao'
  | 'roleta'
  | 'voz'
  | 'emocoes'
  | 'pescaria'
  | 'espaco'
  | 'combo'
  | 'planejamento'
  | 'oracao'
  | 'humor';

export interface Product {
  id: string;
  name: string;
  slug: string;
  category: ProductCategory;
  price: number;
  originalPrice?: number;
  isFree: boolean;
  isNew?: boolean;
  isOrderBump?: boolean;
  available: boolean;
  shortDescription: string;
  fullDescription: string;
  contents: string[];
  pagesCount: number;
  ageRange: string;
  format: string;
  bnccCodes?: string[];
  fileName: string;
  downloadUrl?: string;
  fileDataUrl?: string;
  hasCustomFile?: boolean;
  themeColor: string;
  coverVariant: CoverVariant;
  imageUrl?: string;
  gallery?: string[];
  bundleProductIds?: string[];
  copyFileFromProductId?: string;
  createdAt?: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountPercent: number;
  active: boolean;
  minOrder: number;
  description: string;
}

export interface CartItem {
  id: string;
  productId: string;
  name: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  totalPrice: number;
  fileName: string;
  themeColor?: string;
  coverVariant?: CoverVariant;
  imageUrl?: string;
  isBump?: boolean;
}

export type OrderStatus = 'pendente' | 'pago' | 'cancelado';
export type PaymentMethod = 'pix' | 'cartao' | 'mercadopago';

export interface DigitalOrder {
  id: string;
  orderNumber: number;
  customerFirstName: string;
  customerLastName?: string;
  customerEmail: string;
  customerWhatsapp?: string;
  items: Array<{
    id: string;
    productId: string;
    name: string;
    price: number;
    quantity: number;
    totalPrice: number;
    fileName: string;
  }>;
  subtotal: number;
  discount: number;
  couponCode?: string | null;
  total: number;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  downloadUnlocked: boolean;
  isSubscriptionOrder?: boolean;
  subscriptionPlan?: 'mensal' | 'anual' | null;
  paymentProvider?: 'mercadopago' | 'pix_manual' | 'free';
  mpPaymentId?: string;
  mpStatus?: string;
  pixQrCode?: string;
  pixQrCodeBase64?: string;
  pixTicketUrl?: string;
  pixExpiresAt?: string | null;
  paidAt?: string;
  createdAt: string;
}

export interface Testimonial {
  id: string;
  name: string;
  role: string;
  incoming: string;
  reply: string;
  time: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  contact: string;
  text: string;
  createdAt: string;
}

export interface CustomerRecord {
  id: string;
  name: string;
  firstName?: string;
  lastName?: string;
  email: string;
  whatsapp?: string;
  isSubscriber: boolean;
  subscriptionPlan: 'mensal' | 'anual' | null;
  purchasedProductIds: string[];
  createdAt: string;
}

export interface StoreSettings {
  storeName: string;
  slogan: string;
  subtitle: string;
  instagramHandle: string;
  instagramUrl: string;
  whatsappNumber: string;
  supportEmail: string;
  pixKey: string;
  pixKeyType: 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria';
  city: string;
  aboutText: string;
  clubMonthlyPrice: number;
  clubAnnualPrice: number;
  announcementText: string;
  orderBumpProductId: string;
  orderBumpDiscountPercent: number;
}

export type UserRole = 'ADMIN' | 'GERENTE' | 'CUSTOMER';

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  whatsapp?: string;
  isSubscriber?: boolean;
  subscriptionPlan?: 'mensal' | 'anual' | null;
  purchasedProductIds?: string[];
  createdAt?: string;
}

export interface SyncBundle {
  products: Product[];
  coupons: Coupon[];
  testimonials: Testimonial[];
  settings: StoreSettings;
  timestamp: string;
}

export type ViewRoute =
  | 'home'
  | 'product'
  | 'checkout'
  | 'downloads'
  | 'admin';

export interface CategoryMeta {
  id: ProductCategory | 'todos' | 'gratis';
  label: string;
  shortLabel: string;
  color: string;
  bgColor: string;
}
