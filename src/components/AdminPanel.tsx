import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  FolderPlus,
  ImagePlus,
  Link2,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShoppingBag,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  AuthUser,
  ContactMessage,
  Coupon,
  CoverVariant,
  CustomerRecord,
  DigitalOrder,
  OrderStatus,
  Product,
  ProductCategory,
  StoreSettings,
} from '../types';
import { apiService } from '../services/api';
import { CATEGORY_LABELS, CATEGORY_LIST } from '../data/initialData';
import { formatBRL, formatShortDate } from '../utils/format';
import { ProductCoverVisual } from './ProductCoverVisual';

interface AdminPanelProps {
  products: Product[];
  settings: StoreSettings;
  onBack: () => void;
  onCatalogUpdated: (products: Product[], coupons?: Coupon[], settings?: StoreSettings) => void;
}

type AdminTab = 'produtos' | 'pedidos' | 'cupons' | 'clientes' | 'config' | 'equipe';

const COVER_VARIANTS: CoverVariant[] = [
  'circo',
  'formatura',
  'alimentacao',
  'roleta',
  'voz',
  'emocoes',
  'pescaria',
  'espaco',
  'combo',
  'planejamento',
  'oracao',
  'humor',
];

function compressImageFile(file: File, maxDimension = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler arquivo.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  products,
  settings,
  onBack,
  onCatalogUpdated,
}) => {
  const [tab, setTab] = useState<AdminTab>('produtos');
  const [orders, setOrders] = useState<DigitalOrder[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [team, setTeam] = useState<AuthUser[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [mpConfig, setMpConfig] = useState<{
    mercadopagoConfigured: boolean;
    webhookPath: string;
    webhookUrl: string | null;
  } | null>(null);

  // Product list filters + inline quick price editing
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState('todos');
  const [quickPrices, setQuickPrices] = useState<Record<string, string>>({});
  const [savingQuickId, setSavingQuickId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Product editor modal
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [contentsText, setContentsText] = useState('');
  const [bnccText, setBnccText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  // Coupon form
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponPct, setNewCouponPct] = useState('10');
  const [newCouponMin, setNewCouponMin] = useState('0');
  const [newCouponDesc, setNewCouponDesc] = useState('');

  // Settings form
  const [draftSettings, setDraftSettings] = useState<StoreSettings>(settings);

  // Team form
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [teamName, setTeamName] = useState('');
  const [teamUsername, setTeamUsername] = useState('');
  const [teamEmail, setTeamEmail] = useState('');
  const [teamPassword, setTeamPassword] = useState('');
  const [teamRole, setTeamRole] = useState<'ADMIN' | 'GERENTE'>('ADMIN');

  const notify = (msg: string) => {
    setErrorMsg('');
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3200);
  };

  const notifyError = (msg: string) => {
    setStatusMsg('');
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(''), 4200);
  };

  const loadAdminData = async () => {
    try {
      const [prods, ord, cpn, cust, msgs, usrs, payCfg] = await Promise.all([
        apiService.getProducts(),
        apiService.getOrders(),
        apiService.getCoupons(),
        apiService.getCustomers(),
        apiService.getMessages(),
        apiService.getUsers(),
        apiService.getPaymentConfig().catch(() => null),
      ]);
      onCatalogUpdated(prods, cpn);
      setOrders(ord);
      setCoupons(cpn);
      setCustomers(cust);
      setMessages(msgs);
      setTeam(usrs);
      setMpConfig(payCfg);
    } catch {
      notifyError('Erro ao carregar dados administrativos.');
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  useEffect(() => {
    const map: Record<string, string> = {};
    products.forEach((p) => {
      map[p.id] = p.price.toFixed(2);
    });
    setQuickPrices(map);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (productCategoryFilter === 'gratis' && !p.isFree) return false;
      if (
        productCategoryFilter !== 'todos' &&
        productCategoryFilter !== 'gratis' &&
        p.category !== productCategoryFilter
      ) {
        return false;
      }
      if (q) {
        return `${p.name} ${p.shortDescription} ${p.category}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [products, productSearch, productCategoryFilter]);

  const paidRevenue = orders
    .filter((o) => o.status === 'pago')
    .reduce((acc, o) => acc + Number(o.total || 0), 0);

  const openNewProduct = (asBundle = false) => {
    setEditingProduct({
      name: '',
      category: 'kit_sala',
      price: asBundle ? 15.0 : 6.9,
      originalPrice: undefined,
      isFree: false,
      isNew: true,
      isOrderBump: false,
      available: true,
      shortDescription: '',
      fullDescription: '',
      pagesCount: asBundle ? 60 : 15,
      ageRange: '3 a 8 anos',
      format: asBundle ? 'Pasta ZIP com PDFs (A4)' : 'PDF Alta Resolução (A4)',
      fileName: asBundle ? 'Um-Minuto-Kit-Completo.zip' : 'Um-Minuto-Material.pdf',
      downloadUrl: '',
      themeColor: '#6d28d9',
      coverVariant: asBundle ? 'combo' : 'espaco',
      imageUrl: '',
      contents: [],
      bundleProductIds: [],
    });
    setContentsText(
      asBundle
        ? 'Todos os arquivos PDF selecionados em alta resolução A4\nDownload imediato em pasta única (.ZIP) + liberação individual'
        : 'Painel ampliado pronto para imprimir\nAtividades prontas em PDF A4'
    );
    setBnccText('');
    setUploadedFileName('');
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct({
      ...p,
      bundleProductIds: Array.isArray(p.bundleProductIds) ? [...p.bundleProductIds] : [],
    });
    setContentsText((p.contents || []).join('\n'));
    setBnccText((p.bnccCodes || []).join(', '));
    setUploadedFileName(p.hasCustomFile ? p.fileName || 'Arquivo anexado' : '');
  };

  const toggleBundleChild = (childId: string) => {
    setEditingProduct((prev) => {
      if (!prev) return prev;
      const current = Array.isArray(prev.bundleProductIds) ? prev.bundleProductIds : [];
      const exists = current.includes(childId);
      const nextIds = exists ? current.filter((id) => id !== childId) : [...current, childId];
      const selectedChildren = products.filter((item) => nextIds.includes(item.id));
      const totalPages = selectedChildren.reduce((sum, item) => sum + (item.pagesCount || 0), 0);
      const sumPrice = selectedChildren.reduce((sum, item) => sum + (item.price || 0), 0);
      return {
        ...prev,
        bundleProductIds: nextIds,
        ...(nextIds.length > 0
          ? {
              pagesCount: totalPages || prev.pagesCount,
              originalPrice: sumPrice > 0 ? Number(sumPrice.toFixed(2)) : prev.originalPrice,
              format: `Pasta ZIP com ${nextIds.length} PDFs (A4)`,
            }
          : {}),
      };
    });
  };

  const handleDuplicateProduct = async (p: Product) => {
    try {
      const { id: _id, slug: _slug, createdAt: _createdAt, hasCustomFile: _h, ...rest } = p;
      await apiService.saveProduct({
        ...rest,
        name: `${p.name} (Cópia)`,
        isNew: true,
      });
      const updated = await apiService.getProducts();
      onCatalogUpdated(updated);
      notify(`"${p.name}" duplicado! Agora você pode editar o novo item.`);
    } catch {
      notifyError('Erro ao duplicar produto.');
    }
  };

  const handleQuickPriceSave = async (p: Product) => {
    const raw = (quickPrices[p.id] || '0').replace(',', '.');
    const numeric = Math.max(0, Number(raw));
    if (Number.isNaN(numeric)) {
      notifyError('Digite um valor numérico válido.');
      return;
    }
    setSavingQuickId(p.id);
    try {
      await apiService.saveProduct({
        id: p.id,
        price: numeric,
        isFree: numeric === 0,
      });
      const updated = await apiService.getProducts();
      onCatalogUpdated(updated);
      notify(`Preço de "${p.name}" atualizado para ${numeric === 0 ? 'Grátis' : formatBRL(numeric)}!`);
    } catch {
      notifyError('Erro ao atualizar preço.');
    } finally {
      setSavingQuickId(null);
    }
  };

  const handleToggleAvailable = async (p: Product) => {
    try {
      await apiService.saveProduct({
        id: p.id,
        available: p.available === false,
      });
      const updated = await apiService.getProducts();
      onCatalogUpdated(updated);
      notify(p.available === false ? `"${p.name}" publicado na vitrine!` : `"${p.name}" ocultado da vitrine.`);
    } catch {
      notifyError('Erro ao alterar visibilidade.');
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notifyError('Escolha uma imagem JPG, PNG ou WebP.');
      return;
    }
    try {
      const compressed = await compressImageFile(file, 900);
      setEditingProduct((prev) => (prev ? { ...prev, imageUrl: compressed } : prev));
      notify('Foto da capa carregada!');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Erro ao processar imagem.');
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      notifyError('Arquivo maior que 6MB. Para arquivos pesados, cole o link do Google Drive abaixo.');
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setUploadedFileName(file.name);
      setEditingProduct((prev) =>
        prev
          ? {
              ...prev,
              fileName: file.name,
              fileDataUrl: dataUrl,
            }
          : prev
      );
      notify(`Arquivo "${file.name}" pronto para salvar!`);
    } catch {
      notifyError('Erro ao carregar arquivo PDF/ZIP.');
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct?.name?.trim()) return;
    setSavingProduct(true);
    try {
      const priceNum = editingProduct.isFree ? 0 : Math.max(0, Number(editingProduct.price) || 0);
      const origNum = Number(editingProduct.originalPrice) || 0;
      const payload: Partial<Product> = {
        ...editingProduct,
        price: priceNum,
        originalPrice: !editingProduct.isFree && origNum > priceNum ? origNum : undefined,
        fullDescription:
          editingProduct.fullDescription?.trim() ||
          editingProduct.shortDescription?.trim() ||
          'Material pedagógico em PDF pronto para imprimir e aplicar em sala de aula.',
        contents: contentsText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        bnccCodes: bnccText
          .split(',')
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean),
      };
      await apiService.saveProduct(payload);
      const updated = await apiService.getProducts();
      onCatalogUpdated(updated);
      setEditingProduct(null);
      notify('Produto salvo e publicado com sucesso!');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Erro ao salvar recurso.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await apiService.deleteProduct(id);
      const updated = await apiService.getProducts();
      onCatalogUpdated(updated);
      setConfirmDeleteId(null);
      notify('Recurso removido do catálogo.');
    } catch {
      notifyError('Erro ao excluir recurso.');
    }
  };

  const handleOrderStatus = async (id: string, status: OrderStatus) => {
    try {
      const updated = await apiService.updateOrderStatus(id, status);
      setOrders((prev) => prev.map((o) => (o.id === id ? updated : o)));
      notify(`Pedido atualizado para ${status}.`);
    } catch {
      notifyError('Erro ao atualizar pedido.');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCouponCode.trim()) return;
    try {
      const saved = await apiService.saveCoupon({
        code: newCouponCode.trim().toLowerCase(),
        discountPercent: Number(newCouponPct) || 10,
        minOrder: Number(newCouponMin) || 0,
        description: newCouponDesc.trim(),
        active: true,
      });
      const updated = [...coupons.filter((c) => c.id !== saved.id), saved];
      setCoupons(updated);
      onCatalogUpdated(products, updated);
      setNewCouponCode('');
      setNewCouponDesc('');
      notify('Cupom criado!');
    } catch {
      notifyError('Erro ao salvar cupom.');
    }
  };

  const handleDeleteCoupon = async (id: string) => {
    await apiService.deleteCoupon(id);
    const updated = coupons.filter((c) => c.id !== id);
    setCoupons(updated);
    onCatalogUpdated(products, updated);
    notify('Cupom excluído.');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const cleanWhatsApp = String(draftSettings.whatsappNumber || '').replace(/\D/g, '');
      const normalizedWhatsApp =
        cleanWhatsApp.length >= 10 && cleanWhatsApp.length <= 11
          ? `55${cleanWhatsApp}`
          : cleanWhatsApp;
      const saved = await apiService.saveSettings({
        ...draftSettings,
        whatsappNumber: normalizedWhatsApp || draftSettings.whatsappNumber,
      });
      setDraftSettings(saved);
      onCatalogUpdated(products, coupons, saved);
      notify('Configurações da loja e WhatsApp salvos!');
    } catch {
      notifyError('Erro ao salvar configurações.');
    }
  };

  const handleAddTeamUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim() || !teamUsername.trim()) return;
    if (!editingTeamId && !teamPassword.trim()) {
      notifyError('Crie uma senha para o novo perfil administrador.');
      return;
    }
    try {
      await apiService.saveUser({
        ...(editingTeamId ? { id: editingTeamId } : {}),
        name: teamName.trim(),
        username: teamUsername.trim(),
        email: teamEmail.trim() || undefined,
        ...(teamPassword.trim() ? { password: teamPassword.trim() } : {}),
        role: teamRole,
      });
      setTeam(await apiService.getUsers());
      setEditingTeamId(null);
      setTeamName('');
      setTeamUsername('');
      setTeamEmail('');
      setTeamPassword('');
      setTeamRole('ADMIN');
      notify(
        editingTeamId
          ? 'Perfil da equipe atualizado!'
          : 'Perfil administrador criado! Já pode entrar em "Entrar / Criar conta".'
      );
    } catch {
      notifyError('Erro ao salvar membro da equipe.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-700 hover:text-purple-950 mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar para a vitrine
          </button>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-purple-950">
            Painel de Gestão — Um Minuto
          </h1>
        </div>

        <button
          type="button"
          onClick={loadAdminData}
          className="inline-flex items-center gap-1.5 bg-white border border-purple-200 text-purple-800 font-bold text-xs px-3.5 py-2 rounded-xl hover:bg-purple-50"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Atualizar
        </button>
      </div>

      {statusMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          {statusMsg}
        </div>
      )}

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-2">
          <X className="w-4 h-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card-soft rounded-2xl p-4">
          <div className="text-xs font-bold text-purple-500">Faturamento Pago</div>
          <div className="font-mono font-bold text-xl text-purple-950 mt-1">
            {formatBRL(paidRevenue)}
          </div>
        </div>
        <div className="card-soft rounded-2xl p-4">
          <div className="text-xs font-bold text-purple-500">Pedidos Totais</div>
          <div className="font-mono font-bold text-xl text-purple-950 mt-1">{orders.length}</div>
        </div>
        <div className="card-soft rounded-2xl p-4">
          <div className="text-xs font-bold text-purple-500">Produtos Cadastrados</div>
          <div className="font-mono font-bold text-xl text-purple-950 mt-1">{products.length}</div>
        </div>
        <div className="card-soft rounded-2xl p-4">
          <div className="text-xs font-bold text-purple-500">Clientes / Mensagens</div>
          <div className="font-mono font-bold text-xl text-purple-950 mt-1">
            {customers.length} / {messages.length}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
        {(
          [
            { id: 'produtos', label: 'Produtos e Preços', icon: Package },
            { id: 'pedidos', label: 'Pedidos', icon: ShoppingBag },
            { id: 'cupons', label: 'Cupons', icon: Tag },
            { id: 'clientes', label: 'Clientes & Mensagens', icon: MessageSquare },
            { id: 'config', label: 'Configurações', icon: Settings },
            { id: 'equipe', label: 'Equipe', icon: Users },
          ] as Array<{ id: AdminTab; label: string; icon: React.FC<{ className?: string }> }>
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors ${
                active
                  ? 'bg-purple-700 text-white border-purple-800 shadow-xs'
                  : 'bg-white text-purple-900 border-purple-200 hover:bg-purple-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab: Produtos e Preços */}
      {tab === 'produtos' && (
        <section className="space-y-4">
          {/* Quick Action Header */}
          <div className="bg-white rounded-2xl border border-purple-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex-1 flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-purple-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Buscar Kit Sala, recurso, material..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-purple-200 text-xs outline-none focus:border-purple-600"
                />
              </div>
              <select
                value={productCategoryFilter}
                onChange={(e) => setProductCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-purple-200 text-xs font-bold text-purple-900 bg-purple-50/50"
              >
                {CATEGORY_LIST.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openNewProduct(true)}
                className="btn-purple text-xs font-extrabold px-4 py-2.5 rounded-xl inline-flex items-center justify-center gap-1.5"
              >
                <FolderPlus className="w-4 h-4 text-yellow-300" />
                Criar Pasta / Kit Combo
              </button>
              <button
                type="button"
                onClick={() => openNewProduct(false)}
                className="btn-yellow text-xs sm:text-sm font-extrabold px-4 py-2.5 rounded-xl inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Novo PDF Avulso
              </button>
            </div>
          </div>

          {/* Product Cards with Inline Price Editor */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {filteredProducts.map((p) => {
              const draftPrice = quickPrices[p.id] ?? p.price.toFixed(2);
              const priceChanged =
                Math.abs((Number(draftPrice.replace(',', '.')) || 0) - p.price) > 0.001;

              return (
                <div
                  key={p.id}
                  className={`bg-white rounded-2xl border p-3.5 space-y-3 transition-colors ${
                    p.available === false
                      ? 'border-gray-200 opacity-70'
                      : 'border-purple-200'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-18 h-18 shrink-0">
                      <ProductCoverVisual product={p} compact />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-extrabold uppercase bg-purple-100 text-purple-800 px-2 py-0.5 rounded-full">
                          {CATEGORY_LABELS[p.category] || p.category}
                        </span>
                        {p.bundleProductIds && p.bundleProductIds.length > 0 ? (
                          <span className="text-[10px] font-extrabold bg-yellow-200 text-purple-950 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                            <FolderPlus className="w-2.5 h-2.5" />
                            Pasta ({p.bundleProductIds.length} PDFs)
                          </span>
                        ) : (
                          p.hasCustomFile && (
                            <span className="text-[10px] font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                              <FileText className="w-2.5 h-2.5" />
                              PDF/Link pronto
                            </span>
                          )
                        )}
                        {p.available === false && (
                          <span className="text-[10px] font-bold bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full">
                            Oculto
                          </span>
                        )}
                      </div>
                      <div className="font-display font-bold text-sm text-purple-950 leading-snug line-clamp-2">
                        {p.name}
                      </div>
                      <div className="text-[11px] text-purple-600">
                        {p.pagesCount} págs · {p.ageRange}
                      </div>
                    </div>
                  </div>

                  {/* Quick Inline Price + Actions Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-purple-100">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-extrabold text-purple-700">R$</span>
                      <input
                        type="number"
                        step="0.10"
                        min="0"
                        value={draftPrice}
                        onChange={(e) =>
                          setQuickPrices((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        aria-label={`Preço de ${p.name}`}
                        className="w-24 px-2.5 py-1.5 rounded-xl border border-purple-200 font-mono font-bold text-xs text-purple-950 focus:border-purple-600 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleQuickPriceSave(p)}
                        disabled={!priceChanged || savingQuickId === p.id}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
                          priceChanged
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-purple-50 text-purple-400 cursor-default'
                        }`}
                      >
                        {savingQuickId === p.id ? '...' : 'Salvar R$'}
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleToggleAvailable(p)}
                        className="p-2 rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-100"
                        title={p.available === false ? 'Publicar na vitrine' : 'Ocultar da vitrine'}
                      >
                        {p.available === false ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateProduct(p)}
                        className="p-2 rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-100"
                        title="Duplicar produto"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-[11px]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Editar
                      </button>
                      {confirmDeleteId === p.id ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.id)}
                          className="px-2.5 py-1.5 rounded-xl bg-red-600 text-white font-bold text-[11px]"
                        >
                          Confirmar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="p-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-100"
                          title="Excluir"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Tab: Pedidos */}
      {tab === 'pedidos' && (
        <section className="space-y-3">
          {orders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-purple-200 p-8 text-center text-sm text-purple-600">
              Nenhum pedido encontrado.
            </div>
          ) : (
            orders.map((ord) => (
              <div
                key={ord.id}
                className="bg-white rounded-2xl border border-purple-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="font-display font-bold text-purple-950 flex flex-wrap items-center gap-2">
                    <span>
                      #{ord.orderNumber} — {ord.customerFirstName} {ord.customerLastName || ''}
                    </span>
                    {ord.paymentProvider === 'mercadopago' && (
                      <span className="text-[10px] font-extrabold bg-sky-100 text-sky-800 px-2 py-0.5 rounded-full">
                        Mercado Pago PIX
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-purple-600">
                    {ord.customerEmail} · {formatShortDate(ord.createdAt)} ·{' '}
                    {ord.paymentMethod.toUpperCase()}
                  </div>
                  <div className="text-xs font-semibold text-purple-800">
                    {ord.items.map((i) => `${i.name} (×${i.quantity})`).join(', ')}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono font-bold text-purple-950">
                    {formatBRL(ord.total)}
                  </span>
                  <select
                    value={ord.status}
                    onChange={(e) => handleOrderStatus(ord.id, e.target.value as OrderStatus)}
                    className="px-3 py-1.5 rounded-xl border border-purple-200 text-xs font-bold bg-purple-50 text-purple-900"
                  >
                    <option value="pendente">Pendente</option>
                    <option value="pago">Pago (Liberado)</option>
                    <option value="cancelado">Cancelado</option>
                  </select>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* Tab: Cupons */}
      {tab === 'cupons' && (
        <section className="space-y-4">
          <form
            onSubmit={handleCreateCoupon}
            className="bg-white rounded-2xl border border-purple-200 p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5"
          >
            <input
              required
              value={newCouponCode}
              onChange={(e) => setNewCouponCode(e.target.value)}
              placeholder="Código (ex.: voltaasaulas)"
              className="px-3 py-2 rounded-xl border border-purple-200 text-xs"
            />
            <input
              type="number"
              min="1"
              max="90"
              value={newCouponPct}
              onChange={(e) => setNewCouponPct(e.target.value)}
              placeholder="% OFF"
              className="px-3 py-2 rounded-xl border border-purple-200 text-xs"
            />
            <input
              type="number"
              min="0"
              value={newCouponMin}
              onChange={(e) => setNewCouponMin(e.target.value)}
              placeholder="Pedido mínimo (R$)"
              className="px-3 py-2 rounded-xl border border-purple-200 text-xs"
            />
            <input
              value={newCouponDesc}
              onChange={(e) => setNewCouponDesc(e.target.value)}
              placeholder="Descrição curta"
              className="px-3 py-2 rounded-xl border border-purple-200 text-xs"
            />
            <button type="submit" className="btn-purple text-xs font-bold py-2 rounded-xl">
              Salvar Cupom
            </button>
          </form>

          <div className="space-y-2">
            {coupons.map((c) => (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-purple-200 p-3.5 flex items-center justify-between"
              >
                <div>
                  <span className="font-mono font-bold text-purple-900 bg-purple-100 px-2.5 py-0.5 rounded-lg text-xs">
                    {c.code}
                  </span>
                  <span className="ml-2 font-bold text-emerald-700 text-xs">
                    -{c.discountPercent}% OFF
                  </span>
                  <div className="text-xs text-purple-600 mt-0.5">{c.description}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCoupon(c.id)}
                  className="p-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-100"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tab: Clientes & Mensagens */}
      {tab === 'clientes' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-purple-200 p-4 space-y-3">
            <h3 className="font-display font-bold text-lg text-purple-950">
              Clientes ({customers.length})
            </h3>
            {customers.length === 0 ? (
              <p className="text-xs text-purple-600">Nenhum cliente cadastrado ainda.</p>
            ) : (
              customers.map((c) => (
                <div key={c.id} className="border-b border-purple-100 pb-2 text-xs">
                  <div className="font-bold text-purple-950 flex items-center gap-2">
                    {c.name}
                    {c.isSubscriber && (
                      <span className="bg-yellow-300 text-purple-950 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full">
                        Clube
                      </span>
                    )}
                  </div>
                  <div className="text-purple-600">
                    {c.email} · {c.whatsapp || '—'}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="bg-white rounded-2xl border border-purple-200 p-4 space-y-3">
            <h3 className="font-display font-bold text-lg text-purple-950">
              Mensagens Recebidas ({messages.length})
            </h3>
            {messages.length === 0 ? (
              <p className="text-xs text-purple-600">Nenhuma mensagem recebida ainda.</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="border-b border-purple-100 pb-2 text-xs space-y-0.5">
                  <div className="font-bold text-purple-950">
                    {m.name} <span className="font-normal text-purple-500">({m.contact})</span>
                  </div>
                  <div className="text-purple-800">{m.text}</div>
                  <div className="text-[10px] text-purple-400">{formatShortDate(m.createdAt)}</div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* Tab: Configurações */}
      {tab === 'config' && (
        <div className="space-y-4">
          {/* Mercado Pago Automatic PIX Status Card (server-side env config only) */}
          <div
            className={`rounded-3xl border-2 p-5 space-y-2 ${
              mpConfig?.mercadopagoConfigured
                ? 'bg-emerald-50 border-emerald-300'
                : 'bg-sky-50 border-sky-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base text-purple-950">
                Pagamento PIX Automático (Mercado Pago)
              </h3>
              <span
                className={`text-xs font-extrabold px-3 py-1 rounded-full ${
                  mpConfig?.mercadopagoConfigured
                    ? 'bg-emerald-600 text-white'
                    : 'bg-amber-200 text-amber-950'
                }`}
              >
                {mpConfig?.mercadopagoConfigured
                  ? 'Conectado — Liberação Automática Ativa'
                  : 'Aguardando Token no Servidor'}
              </span>
            </div>
            <p className="text-xs text-purple-800 leading-relaxed">
              {mpConfig?.mercadopagoConfigured
                ? 'Cada pedido gera um QR Code PIX oficial do Mercado Pago e os PDFs são liberados automaticamente em segundos assim que o banco confirmar o pagamento.'
                : 'Para ativar o QR Code PIX automático, adicione a variável de ambiente MERCADOPAGO_ACCESS_TOKEN (do seu painel Mercado Pago Developers) nas configurações do servidor / Render.'}
            </p>
            <div className="text-[11px] font-mono bg-white/80 border border-purple-200 rounded-xl px-3 py-2 text-purple-900 break-all">
              Webhook Mercado Pago:{' '}
              <strong>
                {mpConfig?.webhookUrl || `${window.location.origin}/api/webhooks/mercadopago`}
              </strong>
            </div>
          </div>

          <form
            onSubmit={handleSaveSettings}
            className="bg-white rounded-3xl border border-purple-200 p-5 space-y-3"
          >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-purple-800 block mb-1">Nome da Loja</label>
              <input
                value={draftSettings.storeName}
                onChange={(e) => setDraftSettings({ ...draftSettings, storeName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-purple-800 block mb-1">Slogan</label>
              <input
                value={draftSettings.slogan}
                onChange={(e) => setDraftSettings({ ...draftSettings, slogan: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-purple-800 block mb-1">
                WhatsApp da Empresa (DDD + número)
              </label>
              <input
                value={draftSettings.whatsappNumber}
                onChange={(e) =>
                  setDraftSettings({ ...draftSettings, whatsappNumber: e.target.value })
                }
                placeholder="Ex.: 11999998888 ou 5511999998888"
                className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
              />
              <span className="text-[10px] text-purple-500">
                Usado automaticamente no balão Fale Conosco, cabeçalho e rodapé.
              </span>
            </div>
            <div>
              <label className="text-xs font-bold text-purple-800 block mb-1">Instagram (@)</label>
              <input
                value={draftSettings.instagramHandle}
                onChange={(e) =>
                  setDraftSettings({ ...draftSettings, instagramHandle: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-purple-800 block mb-1">Chave PIX</label>
              <input
                value={draftSettings.pixKey}
                onChange={(e) => setDraftSettings({ ...draftSettings, pixKey: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-purple-800 block mb-1">
                E-mail de suporte
              </label>
              <input
                value={draftSettings.supportEmail}
                onChange={(e) =>
                  setDraftSettings({ ...draftSettings, supportEmail: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-purple-800 block mb-1">
                Clube Mensal (R$)
              </label>
              <input
                type="number"
                step="0.1"
                value={draftSettings.clubMonthlyPrice}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    clubMonthlyPrice: Number(e.target.value) || 0,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-purple-800 block mb-1">
                Clube Anual (R$)
              </label>
              <input
                type="number"
                step="0.1"
                value={draftSettings.clubAnnualPrice}
                onChange={(e) =>
                  setDraftSettings({
                    ...draftSettings,
                    clubAnnualPrice: Number(e.target.value) || 0,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-bold text-purple-800 block mb-1">Texto Sobre Nós</label>
            <textarea
              rows={3}
              value={draftSettings.aboutText}
              onChange={(e) => setDraftSettings({ ...draftSettings, aboutText: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
            />
          </div>
          <button type="submit" className="btn-purple font-bold text-sm px-6 py-2.5 rounded-xl">
            Salvar Configurações
          </button>
        </form>
        </div>
      )}

      {/* Tab: Equipe */}
      {tab === 'equipe' && (
        <section className="space-y-4">
          <div className="rounded-2xl bg-purple-50 border border-purple-200 p-4 text-xs text-purple-900 space-y-1">
            <div className="font-display font-bold text-sm text-purple-950">
              {editingTeamId
                ? 'Editando perfil da equipe'
                : 'Criar perfil de Administradora / Sócia'}
            </div>
            <p className="text-purple-700">
              Cadastre aqui o acesso de quem vai administrar a loja (ex.: sua irmã). Depois, ela só
              precisa clicar em <strong>Entrar / Criar conta</strong> no topo da loja e digitar o{' '}
              <strong>usuário (ou e-mail)</strong> e a <strong>senha</strong> escolhidos abaixo.
            </p>
          </div>

          <form
            onSubmit={handleAddTeamUser}
            className="bg-white rounded-2xl border border-purple-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5"
          >
            <input
              required
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="Nome (ex.: Maria)"
              className="px-3 py-2 rounded-xl border border-purple-200 text-xs"
            />
            <input
              required
              value={teamUsername}
              onChange={(e) => setTeamUsername(e.target.value)}
              placeholder="Usuário de login (ex.: maria)"
              className="px-3 py-2 rounded-xl border border-purple-200 text-xs"
            />
            <input
              type="email"
              value={teamEmail}
              onChange={(e) => setTeamEmail(e.target.value)}
              placeholder="E-mail (opcional)"
              className="px-3 py-2 rounded-xl border border-purple-200 text-xs"
            />
            <input
              required={!editingTeamId}
              type="password"
              value={teamPassword}
              onChange={(e) => setTeamPassword(e.target.value)}
              placeholder={editingTeamId ? 'Nova senha (deixe vazio p/ manter)' : 'Senha de acesso'}
              className="px-3 py-2 rounded-xl border border-purple-200 text-xs"
            />
            <select
              value={teamRole}
              onChange={(e) => setTeamRole(e.target.value as 'ADMIN' | 'GERENTE')}
              className="px-3 py-2 rounded-xl border border-purple-200 text-xs bg-white"
            >
              <option value="ADMIN">ADMIN (acesso total)</option>
              <option value="GERENTE">GERENTE (acesso total)</option>
            </select>
            <div className="flex gap-1.5">
              <button type="submit" className="flex-1 btn-purple text-xs font-bold py-2 rounded-xl">
                {editingTeamId ? 'Salvar' : 'Criar Perfil'}
              </button>
              {editingTeamId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTeamId(null);
                    setTeamName('');
                    setTeamUsername('');
                    setTeamEmail('');
                    setTeamPassword('');
                  }}
                  className="px-2.5 py-2 rounded-xl bg-gray-100 text-gray-700 text-xs font-bold"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>

          <div className="space-y-2">
            {team.map((u) => (
              <div
                key={u.id}
                className="bg-white rounded-2xl border border-purple-200 p-3.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <div className="font-bold text-sm text-purple-950">{u.name}</div>
                  <div className="text-xs text-purple-600">
                    Login: <strong>{u.username}</strong>
                    {u.email ? ` · ${u.email}` : ''} · {u.role}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTeamId(u.id);
                      setTeamName(u.name || '');
                      setTeamUsername(u.username || '');
                      setTeamEmail(u.email || '');
                      setTeamPassword('');
                      setTeamRole(u.role === 'ADMIN' ? 'ADMIN' : 'GERENTE');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 text-xs font-bold"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Editar / Senha
                  </button>
                  {u.username !== 'admin' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiService.deleteUser(u.id);
                        setTeam(await apiService.getUsers());
                        notify('Membro removido da equipe.');
                      }}
                      className="p-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-100"
                      title="Remover"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Full Product Editor Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-purple-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border-2 border-purple-200 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display font-bold text-xl text-purple-950">
                  {editingProduct.id ? 'Editar Produto' : 'Cadastrar Novo Produto'}
                </h3>
                <p className="text-xs text-purple-600 font-semibold">
                  Defina nome, foto da capa, preço e o arquivo PDF ou link de entrega.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 rounded-xl hover:bg-purple-50"
              >
                <X className="w-5 h-5 text-purple-700" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
              {/* Live Cover Preview + Photo Upload */}
              <div className="rounded-2xl bg-purple-50/70 border border-purple-200 p-3.5 flex flex-col sm:flex-row items-center gap-4">
                <div className="w-28 h-28 shrink-0">
                  <ProductCoverVisual
                    variant={(editingProduct.coverVariant as CoverVariant) || 'roleta'}
                    title={editingProduct.name || 'Prévia da capa'}
                    imageUrl={editingProduct.imageUrl}
                  />
                </div>
                <div className="flex-1 w-full space-y-2">
                  <div className="font-bold text-purple-900 text-xs">Foto da Capa do Produto</div>
                  <div className="flex flex-wrap gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 bg-purple-700 hover:bg-purple-800 text-white font-bold px-3.5 py-2 rounded-xl transition-colors">
                      <ImagePlus className="w-4 h-4" />
                      Enviar Foto do Celular/PC
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleCoverUpload}
                        className="hidden"
                      />
                    </label>
                    {editingProduct.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setEditingProduct({ ...editingProduct, imageUrl: '' })}
                        className="px-3 py-2 rounded-xl bg-white border border-red-200 text-red-600 font-bold hover:bg-red-50"
                      >
                        Remover Foto
                      </button>
                    )}
                  </div>
                  <input
                    value={
                      editingProduct.imageUrl?.startsWith('data:')
                        ? ''
                        : editingProduct.imageUrl || ''
                    }
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, imageUrl: e.target.value })
                    }
                    placeholder="Ou cole o link de uma imagem (opcional)"
                    className="w-full px-3 py-1.5 rounded-xl border border-purple-200 bg-white text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-purple-800 block mb-1">Nome do Produto *</label>
                <input
                  required
                  value={editingProduct.name || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  placeholder="Ex.: Kit Sala Safari Completo"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-purple-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-purple-800 block mb-1">Categoria</label>
                  <select
                    value={editingProduct.category || 'kit_sala'}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        category: e.target.value as ProductCategory,
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-purple-200 text-sm bg-white"
                  >
                    {CATEGORY_LIST.filter((c) => c.id !== 'todos' && c.id !== 'gratis').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-purple-800 block mb-1">
                    Capa Ilustrada (caso sem foto)
                  </label>
                  <select
                    value={editingProduct.coverVariant || 'espaco'}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        coverVariant: e.target.value as CoverVariant,
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-purple-200 text-sm bg-white"
                  >
                    {COVER_VARIANTS.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Pricing Row */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-purple-800 block mb-1">Preço de Venda (R$)</label>
                  <input
                    type="number"
                    step="0.10"
                    min="0"
                    disabled={editingProduct.isFree}
                    value={editingProduct.isFree ? 0 : editingProduct.price ?? 0}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, price: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-purple-200 font-mono font-bold text-sm"
                  />
                </div>
                <div>
                  <label className="font-bold text-purple-800 block mb-1">
                    Preço Antigo / De (R$)
                  </label>
                  <input
                    type="number"
                    step="0.10"
                    min="0"
                    disabled={editingProduct.isFree}
                    value={editingProduct.isFree ? '' : editingProduct.originalPrice ?? ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        originalPrice: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    placeholder="Opcional"
                    className="w-full px-3 py-2 rounded-xl border border-purple-200 font-mono text-sm"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="font-bold text-purple-800 block mb-1">Nº de páginas</label>
                  <input
                    type="number"
                    min="1"
                    value={editingProduct.pagesCount ?? 10}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        pagesCount: Number(e.target.value) || 10,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 py-1">
                <label className="flex items-center gap-1.5 font-bold text-purple-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isFree)}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isFree: e.target.checked })
                    }
                  />
                  Arquivo Gratuito
                </label>
                <label className="flex items-center gap-1.5 font-bold text-purple-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isNew)}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isNew: e.target.checked })
                    }
                  />
                  Destaque &quot;Mais Novo&quot;
                </label>
                <label className="flex items-center gap-1.5 font-bold text-purple-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingProduct.available !== false}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, available: e.target.checked })
                    }
                  />
                  Publicado na vitrine
                </label>
                <label className="flex items-center gap-1.5 font-bold text-purple-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isOrderBump)}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isOrderBump: e.target.checked })
                    }
                  />
                  Oferta extra no checkout
                </label>
              </div>

              {/* Digital File Delivery (PDF Upload OR Google Drive / Canva Link) */}
              <div className="rounded-2xl bg-teal-50/70 border border-teal-200 p-3.5 space-y-2.5">
                <div className="font-bold text-teal-950 text-xs flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-teal-600" />
                  Arquivo PDF ou Link de Entrega (recebido pela cliente após compra)
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="cursor-pointer inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold px-3.5 py-2 rounded-xl transition-colors">
                    <Upload className="w-4 h-4" />
                    Enviar PDF / ZIP (até 6MB)
                    <input
                      type="file"
                      accept=".pdf,.zip"
                      onChange={handlePdfUpload}
                      className="hidden"
                    />
                  </label>
                  {uploadedFileName && (
                    <span className="inline-flex items-center gap-1.5 bg-white border border-teal-300 text-teal-900 font-bold px-3 py-1.5 rounded-xl">
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      {uploadedFileName}
                      <button
                        type="button"
                        onClick={() => {
                          setUploadedFileName('');
                          setEditingProduct({ ...editingProduct, fileDataUrl: '' });
                        }}
                        className="text-red-500 ml-1"
                        title="Remover arquivo"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  )}
                </div>
                <div className="relative">
                  <Link2 className="w-4 h-4 text-teal-600 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={editingProduct.downloadUrl || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, downloadUrl: e.target.value })
                    }
                    placeholder="Ou cole o link do Google Drive / Canva / PDF (ideal para kits grandes)"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-teal-200 bg-white text-xs"
                  />
                </div>
              </div>

              {/* Folder / Combo Bundle Builder */}
              <div className="rounded-2xl bg-purple-50/70 border border-purple-200 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-purple-950 text-xs flex items-center gap-1.5">
                    <FolderPlus className="w-4 h-4 text-purple-600" />
                    Pasta / Kit Combo (opcional) — agrupe PDFs já cadastrados
                  </div>
                  {(editingProduct.bundleProductIds?.length || 0) > 0 && (
                    <span className="text-[11px] font-extrabold bg-yellow-300 text-purple-950 px-2.5 py-0.5 rounded-full">
                      {editingProduct.bundleProductIds?.length} arquivo(s) na pasta
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-purple-700">
                  Marque os arquivos individuais que fazem parte desta pasta. Quando a cliente
                  comprar este kit (ex.: R$ 15,00), todos os PDFs selecionados são baixados juntos
                  em .ZIP e liberados automaticamente!
                </p>
                <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
                  {products
                    .filter(
                      (item) =>
                        item.id !== editingProduct.id &&
                        (!item.bundleProductIds || item.bundleProductIds.length === 0)
                    )
                    .map((item) => {
                      const checked = Boolean(editingProduct.bundleProductIds?.includes(item.id));
                      return (
                        <label
                          key={item.id}
                          className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-colors ${
                            checked
                              ? 'bg-purple-100 border-purple-400 text-purple-950'
                              : 'bg-white border-purple-100 text-purple-800 hover:bg-purple-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleBundleChild(item.id)}
                          />
                          <span className="flex-1 min-w-0 truncate font-bold text-[11px]">
                            {item.name}
                          </span>
                          <span className="font-mono text-[10px] text-purple-600 shrink-0">
                            {formatBRL(item.price)}
                          </span>
                        </label>
                      );
                    })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-purple-800 block mb-1">Faixa Etária</label>
                  <input
                    value={editingProduct.ageRange || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, ageRange: e.target.value })
                    }
                    placeholder="Ex.: 3 a 7 anos"
                    className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
                  />
                </div>
                <div>
                  <label className="font-bold text-purple-800 block mb-1">Formato</label>
                  <input
                    value={editingProduct.format || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, format: e.target.value })
                    }
                    placeholder="PDF Alta Resolução (A4)"
                    className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
                  />
                </div>
                <div>
                  <label className="font-bold text-purple-800 block mb-1">
                    Códigos BNCC (vírgula)
                  </label>
                  <input
                    value={bnccText}
                    onChange={(e) => setBnccText(e.target.value)}
                    placeholder="EI03TS02, EF01LP06"
                    className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-purple-800 block mb-1">Descrição curta</label>
                <input
                  value={editingProduct.shortDescription || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, shortDescription: e.target.value })
                  }
                  placeholder="Resumo que aparece no card e na busca"
                  className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-purple-800 block mb-1">
                  Descrição completa (página do produto)
                </label>
                <textarea
                  rows={2}
                  value={editingProduct.fullDescription || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, fullDescription: e.target.value })
                  }
                  placeholder="Explique como a professora pode usar o material em sala..."
                  className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
                />
              </div>

              <div>
                <label className="font-bold text-purple-800 block mb-1">
                  O material possui (1 item por linha)
                </label>
                <textarea
                  rows={4}
                  value={contentsText}
                  onChange={(e) => setContentsText(e.target.value)}
                  placeholder="Painel já ampliado&#10;Calendário interativo&#10;Alfabeto de parede"
                  className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={savingProduct}
                className="w-full btn-purple font-bold text-sm py-3.5 rounded-xl"
              >
                {savingProduct ? 'Salvando produto...' : 'Salvar Produto na Loja'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
