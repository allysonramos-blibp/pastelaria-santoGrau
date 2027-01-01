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
  ShieldCheck,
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
  currentUser: AuthUser;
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
        resolve(canvas.toDataURL('image/jpeg', 0.78));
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
  currentUser,
  products,
  settings,
  onBack,
  onCatalogUpdated,
}) => {
  const isAdmin = currentUser.role === 'ADMIN';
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
    storage?: {
      persistent: boolean;
      mode: string;
      isServerless: boolean;
      hasDatabaseUrl: boolean;
      error?: string | null;
    };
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
  const [uploadedFileSize, setUploadedFileSize] = useState('');
  const [modalError, setModalError] = useState('');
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
        isAdmin ? apiService.getUsers() : Promise.resolve([]),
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
    if (!isAdmin && (tab === 'config' || tab === 'equipe')) {
      setTab('produtos');
    }
  }, [isAdmin, tab]);

  useEffect(() => {
    loadAdminData();
  }, [isAdmin]);

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  useEffect(() => {
    const map: Record<string, string> = {};
    products.forEach((p) => {
      map[p.id] = p.price.toFixed(2).replace('.', ',');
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
    setUploadedFileSize('');
    setModalError('');
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct({
      ...p,
      bundleProductIds: Array.isArray(p.bundleProductIds) ? [...p.bundleProductIds] : [],
    });
    setContentsText((p.contents || []).join('\n'));
    setBnccText((p.bnccCodes || []).join(', '));
    setUploadedFileName(p.hasCustomFile ? p.fileName || 'Arquivo anexado' : '');
    setUploadedFileSize('');
    setModalError('');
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

  const mergeSavedProduct = (saved: Product) => {
    const exists = products.some((item) => item.id === saved.id);
    const nextList = exists
      ? products.map((item) => (item.id === saved.id ? saved : item))
      : [saved, ...products];
    onCatalogUpdated(nextList);
  };

  const handleDuplicateProduct = async (p: Product) => {
    try {
      const { id: _id, slug: _slug, createdAt: _createdAt, hasCustomFile: _h, ...rest } = p;
      const saved = await apiService.saveProduct({
        ...rest,
        name: `${p.name} (Cópia)`,
        isNew: true,
        copyFileFromProductId: p.id,
      });
      mergeSavedProduct(saved);
      notify(`"${p.name}" duplicado! Agora você pode editar o novo item.`);
    } catch {
      notifyError('Erro ao duplicar produto.');
    }
  };

  const handleQuickPriceSave = async (p: Product) => {
    const raw = (quickPrices[p.id] || '0').trim().replace(/\s/g, '').replace(',', '.');
    const numeric = Math.max(0, Number(raw));
    if (Number.isNaN(numeric)) {
      notifyError('Digite um valor numérico válido (ex.: 10,00 ou 7,90).');
      return;
    }
    setSavingQuickId(p.id);
    try {
      const saved = await apiService.saveProduct({
        id: p.id,
        price: Number(numeric.toFixed(2)),
        isFree: numeric === 0,
      });
      mergeSavedProduct(saved);
      notify(`Preço de "${p.name}" atualizado para ${numeric === 0 ? 'Grátis' : formatBRL(numeric)}!`);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Erro ao atualizar preço.');
    } finally {
      setSavingQuickId(null);
    }
  };

  const handleToggleAvailable = async (p: Product) => {
    try {
      const saved = await apiService.saveProduct({
        id: p.id,
        available: p.available === false,
      });
      mergeSavedProduct(saved);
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
      const compressed = await compressImageFile(file, 640);
      setEditingProduct((prev) => (prev ? { ...prev, imageUrl: compressed } : prev));
      notify('Foto da capa carregada!');
    } catch (err) {
      notifyError(err instanceof Error ? err.message : 'Erro ao processar imagem.');
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setModalError('');
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2).replace('.', ',');
    if (file.size > 3 * 1024 * 1024) {
      const msg = `Este PDF tem ${sizeMb} MB (limite de envio direto: 3 MB). Comprima no iLovePDF para menos de 3 MB ou suba no Google Drive e cole o link abaixo.`;
      setModalError(msg);
      notifyError(msg);
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setUploadedFileName(file.name);
      setUploadedFileSize(`${sizeMb} MB`);
      setEditingProduct((prev) =>
        prev
          ? {
              ...prev,
              fileName: file.name,
              fileDataUrl: dataUrl,
            }
          : prev
      );
      notify(`Arquivo "${file.name}" (${sizeMb} MB) pronto para salvar!`);
    } catch {
      const msg = 'Erro ao ler o arquivo PDF/ZIP. Tente novamente ou cole o link do Google Drive.';
      setModalError(msg);
      notifyError(msg);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct?.name?.trim()) return;
    setModalError('');
    setSavingProduct(true);
    try {
      const priceNum = editingProduct.isFree ? 0 : Math.max(0, Number(editingProduct.price) || 0);
      const origNum = Number(editingProduct.originalPrice) || 0;
      const payload: Partial<Product> = {
        ...editingProduct,
        price: Number(priceNum.toFixed(2)),
        originalPrice: !editingProduct.isFree && origNum > priceNum ? Number(origNum.toFixed(2)) : undefined,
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
      const saved = await apiService.saveProduct(payload);
      mergeSavedProduct(saved);
      setEditingProduct(null);
      notify('Produto salvo e publicado com sucesso!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao salvar recurso.';
      setModalError(msg);
      notifyError(msg);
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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#6D28D9] mb-1.5 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar para a vitrine
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-[#0F172A]">
              Painel de Gestão — Um Minuto
            </h1>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                isAdmin
                  ? 'bg-[#6D28D9] text-white'
                  : 'bg-[#F8FAFC] text-[#0F172A] border border-slate-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {isAdmin ? 'Dona / ADM (Acesso Total)' : 'Gerente (Operacional)'}
            </span>
          </div>
          <p className="text-xs text-[#475569] mt-1">
            {isAdmin
              ? `Conectada como ${currentUser.name} — controle completo de produtos, faturamento, PIX, configurações e equipe.`
              : `Conectado(a) como ${currentUser.name} — acesso operacional a produtos, pedidos, cupons e atendimento.`}
          </p>
        </div>

        <button
          type="button"
          onClick={loadAdminData}
          className="inline-flex items-center gap-1.5 bg-white border border-slate-200 text-[#0F172A] font-semibold text-xs px-3.5 py-2.5 rounded-xl hover:bg-slate-50 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
          Atualizar
        </button>
      </div>

      {statusMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold px-4 py-3 rounded-xl flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          {statusMsg}
        </div>
      )}

      {isAdmin && mpConfig?.storage && !mpConfig.storage.persistent && (
        <div className="bg-amber-50 border border-amber-200 text-amber-950 text-xs px-4 py-3.5 rounded-xl space-y-1">
          <div className="font-bold">
            {mpConfig.storage.hasDatabaseUrl
              ? 'Banco de dados Postgres temporariamente bloqueado ou indisponível'
              : 'Banco de dados permanente ainda não conectado no Vercel'}
          </div>
          <p className="leading-relaxed text-amber-900">
            {mpConfig.storage.hasDatabaseUrl ? (
              <>
                {mpConfig.storage.error ||
                  'Não foi possível conectar ao Postgres configurado em DATABASE_URL.'}{' '}
                Enquanto o banco não voltar, não faça novas alterações (elas não serão salvas).
              </>
            ) : (
              <>
                Sem banco de dados conectado, o Vercel apaga alterações de preços e novos PDFs ao atualizar a página.
                Para salvar para sempre (grátis): abra seu projeto no <strong>Vercel → aba Storage → Create Database → Neon Postgres → Connect</strong> e clique em <strong>Redeploy</strong>.
              </>
            )}
          </p>
        </div>
      )}

      {errorMsg && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-4 py-3 rounded-xl flex items-center gap-2">
          <X className="w-4 h-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {isAdmin ? (
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-[#475569]">Faturamento Pago (ADM)</div>
            <div className="font-bold text-xl text-[#0F172A] mt-1 tabular-nums">
              {formatBRL(paidRevenue)}
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-medium text-[#475569]">Pedidos Pendentes</div>
            <div className="font-bold text-xl text-[#0F172A] mt-1 tabular-nums">
              {orders.filter((o) => o.status === 'pendente').length}
            </div>
          </div>
        )}
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-[#475569]">Pedidos Totais</div>
          <div className="font-bold text-xl text-[#0F172A] mt-1 tabular-nums">{orders.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-[#475569]">Produtos Cadastrados</div>
          <div className="font-bold text-xl text-[#0F172A] mt-1 tabular-nums">{products.length}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-[#475569]">Clientes / Mensagens</div>
          <div className="font-bold text-xl text-[#0F172A] mt-1 tabular-nums">
            {customers.length} / {messages.length}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1 border-b border-slate-200">
        {(
          [
            { id: 'produtos', label: 'Produtos e Preços', icon: Package, adminOnly: false },
            { id: 'pedidos', label: 'Pedidos', icon: ShoppingBag, adminOnly: false },
            { id: 'cupons', label: 'Cupons', icon: Tag, adminOnly: false },
            { id: 'clientes', label: 'Clientes & Mensagens', icon: MessageSquare, adminOnly: false },
            { id: 'config', label: 'Configurações (ADM)', icon: Settings, adminOnly: true },
            { id: 'equipe', label: 'Equipe (ADM)', icon: Users, adminOnly: true },
          ] as Array<{
            id: AdminTab;
            label: string;
            icon: React.FC<{ className?: string }>;
            adminOnly: boolean;
          }>
        )
          .filter((item) => !item.adminOnly || isAdmin)
          .map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-t-xl text-xs font-semibold whitespace-nowrap border-b-2 transition-colors ${
                  active
                    ? 'border-[#6D28D9] text-[#6D28D9] bg-[#F5F3FF]/60'
                    : 'border-transparent text-[#475569] hover:text-[#0F172A] hover:bg-slate-100/70'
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
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex-1 flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Buscar Kit Sala, recurso, material..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-xs text-[#0F172A] placeholder:text-slate-400 outline-none focus:border-[#6D28D9]"
                />
              </div>
              <select
                value={productCategoryFilter}
                onChange={(e) => setProductCategoryFilter(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-[#0F172A] bg-[#F8FAFC] outline-none focus:border-[#6D28D9]"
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
                className="bg-white hover:bg-slate-50 border border-slate-200 text-[#0F172A] text-xs font-semibold px-4 py-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <FolderPlus className="w-4 h-4 text-[#6D28D9]" />
                Criar Pasta / Kit Combo
              </button>
              <button
                type="button"
                onClick={() => openNewProduct(false)}
                className="btn-purple text-xs font-semibold px-4 py-2.5 rounded-xl inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Novo PDF Avulso
              </button>
            </div>
          </div>

          {/* Product Cards with Inline Price Editor */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredProducts.map((p) => {
              const draftPrice = quickPrices[p.id] ?? p.price.toFixed(2);
              const priceChanged =
                Math.abs((Number(draftPrice.replace(',', '.')) || 0) - p.price) > 0.001;

              return (
                <div
                  key={p.id}
                  className={`bg-white rounded-xl border p-4 space-y-3 transition-colors ${
                    p.available === false
                      ? 'border-slate-200 opacity-65'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-18 h-18 shrink-0 rounded-lg overflow-hidden border border-slate-100">
                      <ProductCoverVisual product={p} compact />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-semibold uppercase bg-[#F8FAFC] text-[#475569] border border-slate-200 px-2 py-0.5 rounded-md">
                          {CATEGORY_LABELS[p.category] || p.category}
                        </span>
                        {p.bundleProductIds && p.bundleProductIds.length > 0 ? (
                          <span className="text-[10px] font-bold bg-[#F5F3FF] text-[#6D28D9] border border-purple-200 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                            <FolderPlus className="w-2.5 h-2.5" />
                            Pasta ({p.bundleProductIds.length} PDFs)
                          </span>
                        ) : p.hasCustomFile ? (
                          <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                            <FileText className="w-2.5 h-2.5" />
                            PDF/Link pronto
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                            Sem PDF anexado
                          </span>
                        )}
                        {p.available === false && (
                          <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">
                            Oculto
                          </span>
                        )}
                      </div>
                      <div className="font-display font-bold text-sm text-[#0F172A] leading-snug line-clamp-2">
                        {p.name}
                      </div>
                      <div className="text-[11px] text-[#475569]">
                        {p.pagesCount} págs · {p.ageRange}
                      </div>
                    </div>
                  </div>

                  {/* Quick Inline Price + Actions Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-[#475569]">R$</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={draftPrice}
                        onChange={(e) =>
                          setQuickPrices((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && priceChanged) {
                            e.preventDefault();
                            handleQuickPriceSave(p);
                          }
                        }}
                        aria-label={`Preço de ${p.name}`}
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-200 font-semibold tabular-nums text-xs text-[#0F172A] focus:border-[#6D28D9] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleQuickPriceSave(p)}
                        disabled={!priceChanged || savingQuickId === p.id}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                          priceChanged
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-slate-100 text-slate-400 cursor-default'
                        }`}
                      >
                        {savingQuickId === p.id ? 'Salvando...' : 'Salvar R$'}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleAvailable(p)}
                        className="p-2 rounded-lg bg-[#F8FAFC] border border-slate-200 text-[#475569] hover:text-[#0F172A] hover:bg-slate-100 transition-colors"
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
                        className="p-2 rounded-lg bg-[#F8FAFC] border border-slate-200 text-[#475569] hover:text-[#0F172A] hover:bg-slate-100 transition-colors"
                        title="Duplicar produto"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white font-semibold text-[11px] transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Editar
                      </button>
                      {isAdmin &&
                        (confirmDeleteId === p.id ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-semibold text-[11px]"
                          >
                            Confirmar
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.id)}
                            className="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-100 transition-colors"
                            title="Excluir permanentemente (ADM)"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ))}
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
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-[#475569]">
              Nenhum pedido encontrado.
            </div>
          ) : (
            orders.map((ord) => (
              <div
                key={ord.id}
                className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="font-display font-bold text-sm text-[#0F172A] flex flex-wrap items-center gap-2">
                    <span>
                      #{ord.orderNumber} — {ord.customerFirstName} {ord.customerLastName || ''}
                    </span>
                    {ord.paymentProvider === 'mercadopago' && (
                      <span className="text-[10px] font-semibold bg-[#F5F3FF] text-[#6D28D9] border border-purple-200 px-2 py-0.5 rounded-md">
                        Mercado Pago PIX
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[#475569]">
                    {ord.customerEmail} · {formatShortDate(ord.createdAt)} ·{' '}
                    {ord.paymentMethod.toUpperCase()}
                  </div>
                  <div className="text-xs font-medium text-[#0F172A]">
                    {ord.items.map((i) => `${i.name} (×${i.quantity})`).join(', ')}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-bold text-sm text-[#0F172A] tabular-nums">
                    {formatBRL(ord.total)}
                  </span>
                  <select
                    value={ord.status}
                    onChange={(e) => handleOrderStatus(ord.id, e.target.value as OrderStatus)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-[#F8FAFC] text-[#0F172A] outline-none focus:border-[#6D28D9]"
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
            className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5"
          >
            <input
              required
              value={newCouponCode}
              onChange={(e) => setNewCouponCode(e.target.value)}
              placeholder="Código (ex.: voltaasaulas)"
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-[#0F172A] outline-none focus:border-[#6D28D9]"
            />
            <input
              type="number"
              min="1"
              max="90"
              value={newCouponPct}
              onChange={(e) => setNewCouponPct(e.target.value)}
              placeholder="% OFF"
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-[#0F172A] outline-none focus:border-[#6D28D9]"
            />
            <input
              type="number"
              min="0"
              value={newCouponMin}
              onChange={(e) => setNewCouponMin(e.target.value)}
              placeholder="Pedido mínimo (R$)"
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-[#0F172A] outline-none focus:border-[#6D28D9]"
            />
            <input
              value={newCouponDesc}
              onChange={(e) => setNewCouponDesc(e.target.value)}
              placeholder="Descrição curta"
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-[#0F172A] outline-none focus:border-[#6D28D9]"
            />
            <button type="submit" className="btn-purple text-xs font-semibold py-2.5 rounded-xl">
              Salvar Cupom
            </button>
          </form>

          <div className="space-y-2.5">
            {coupons.map((c) => (
              <div
                key={c.id}
                className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between"
              >
                <div>
                  <span className="font-mono font-semibold text-[#6D28D9] bg-[#F5F3FF] border border-purple-200 px-2.5 py-0.5 rounded-md text-xs">
                    {c.code}
                  </span>
                  <span className="ml-2 font-semibold text-emerald-700 text-xs">
                    -{c.discountPercent}% OFF
                  </span>
                  <div className="text-xs text-[#475569] mt-1">{c.description}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCoupon(c.id)}
                  className="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-100"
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
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-display font-bold text-base text-[#0F172A]">
              Clientes ({customers.length})
            </h3>
            {customers.length === 0 ? (
              <p className="text-xs text-[#475569]">Nenhum cliente cadastrado ainda.</p>
            ) : (
              customers.map((c) => (
                <div key={c.id} className="border-b border-slate-100 pb-2.5 text-xs">
                  <div className="font-semibold text-[#0F172A] flex items-center gap-2">
                    {c.name}
                    {c.isSubscriber && (
                      <span className="bg-[#6D28D9] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-md">
                        Clube
                      </span>
                    )}
                  </div>
                  <div className="text-[#475569] mt-0.5">
                    {c.email} · {c.whatsapp || '—'}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-display font-bold text-base text-[#0F172A]">
              Mensagens Recebidas ({messages.length})
            </h3>
            {messages.length === 0 ? (
              <p className="text-xs text-[#475569]">Nenhuma mensagem recebida ainda.</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="border-b border-slate-100 pb-2.5 text-xs space-y-0.5">
                  <div className="font-semibold text-[#0F172A]">
                    {m.name} <span className="font-normal text-[#475569]">({m.contact})</span>
                  </div>
                  <div className="text-[#475569]">{m.text}</div>
                  <div className="text-[10px] text-slate-400">{formatShortDate(m.createdAt)}</div>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* Tab: Configurações (ADMIN only) */}
      {isAdmin && tab === 'config' && (
        <div className="space-y-4">
          {/* PIX Status Card (Direct Key vs Automatic Mercado Pago) */}
          <div
            className={`rounded-xl border p-5 space-y-2.5 ${
              mpConfig?.mercadopagoConfigured
                ? 'bg-emerald-50/70 border-emerald-200'
                : 'bg-white border-slate-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display font-bold text-base text-[#0F172A]">
                Pagamento PIX na Loja
              </h3>
              <span
                className={`text-xs font-semibold px-3 py-1 rounded-lg ${
                  mpConfig?.mercadopagoConfigured
                    ? 'bg-emerald-600 text-white'
                    : draftSettings.pixKey?.trim()
                    ? 'bg-[#F5F3FF] text-[#6D28D9] border border-purple-200'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                {mpConfig?.mercadopagoConfigured
                  ? 'PIX Automático Ativo (Mercado Pago)'
                  : draftSettings.pixKey?.trim()
                  ? 'PIX por Chave Ativo (Liberação Manual)'
                  : 'Configure sua Chave PIX abaixo'}
              </span>
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">
              {mpConfig?.mercadopagoConfigured ? (
                'Cada pedido gera um QR Code PIX oficial do Mercado Pago e os PDFs são liberados automaticamente em segundos assim que o banco confirmar o pagamento.'
              ) : (
                <>
                  <strong className="text-[#0F172A]">Sua Chave PIX abaixo já funciona normalmente!</strong>{' '}
                  O checkout gera o código PIX Copia e Cola na hora para a cliente pagar e enviar o comprovante no WhatsApp, e você libera na aba <strong>Pedidos</strong>. Se quiser liberação 100% automática sem conferir comprovante, adicione a variável{' '}
                  <span className="font-mono text-[11px]">MERCADOPAGO_ACCESS_TOKEN</span> nas configurações do Vercel.
                </>
              )}
            </p>
            <div className="text-[11px] font-mono bg-[#F8FAFC] border border-slate-200 rounded-lg px-3 py-2 text-[#0F172A] break-all">
              Webhook Mercado Pago (opcional):{' '}
              <strong>
                {mpConfig?.webhookUrl || `${window.location.origin}/api/webhooks/mercadopago`}
              </strong>
            </div>
          </div>

          <form
            onSubmit={handleSaveSettings}
            className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-[#0F172A] block mb-1.5">
                  Nome da Loja
                </label>
                <input
                  value={draftSettings.storeName}
                  onChange={(e) => setDraftSettings({ ...draftSettings, storeName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0F172A] outline-none focus:border-[#6D28D9]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#0F172A] block mb-1.5">Slogan</label>
                <input
                  value={draftSettings.slogan}
                  onChange={(e) => setDraftSettings({ ...draftSettings, slogan: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0F172A] outline-none focus:border-[#6D28D9]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#0F172A] block mb-1.5">
                  WhatsApp da Empresa (DDD + número)
                </label>
                <input
                  value={draftSettings.whatsappNumber}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, whatsappNumber: e.target.value })
                  }
                  placeholder="Ex.: 11999998888 ou 5511999998888"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0F172A] outline-none focus:border-[#6D28D9]"
                />
                <span className="text-[11px] text-[#475569] mt-1 block">
                  Usado automaticamente no balão Fale Conosco, cabeçalho e rodapé.
                </span>
              </div>
              <div>
                <label className="text-xs font-semibold text-[#0F172A] block mb-1.5">
                  Instagram (@)
                </label>
                <input
                  value={draftSettings.instagramHandle}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, instagramHandle: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0F172A] outline-none focus:border-[#6D28D9]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#0F172A] block mb-1.5">
                  Chave PIX
                </label>
                <input
                  value={draftSettings.pixKey}
                  onChange={(e) => setDraftSettings({ ...draftSettings, pixKey: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0F172A] outline-none focus:border-[#6D28D9]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#0F172A] block mb-1.5">
                  E-mail de suporte
                </label>
                <input
                  value={draftSettings.supportEmail}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, supportEmail: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0F172A] outline-none focus:border-[#6D28D9]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#0F172A] block mb-1.5">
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
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0F172A] tabular-nums outline-none focus:border-[#6D28D9]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#0F172A] block mb-1.5">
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
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0F172A] tabular-nums outline-none focus:border-[#6D28D9]"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-[#0F172A] block mb-1.5">
                Texto Sobre Nós
              </label>
              <textarea
                rows={3}
                value={draftSettings.aboutText}
                onChange={(e) => setDraftSettings({ ...draftSettings, aboutText: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0F172A] outline-none focus:border-[#6D28D9]"
              />
            </div>
            <button
              type="submit"
              className="btn-purple font-semibold text-sm px-6 py-2.5 rounded-xl"
            >
              Salvar Configurações
            </button>
          </form>
        </div>
      )}

      {/* Tab: Equipe (ADMIN only) */}
      {isAdmin && tab === 'equipe' && (
        <section className="space-y-4">
          <div className="rounded-xl bg-white border border-slate-200 p-4 text-xs text-[#475569] space-y-2.5">
            <div className="font-display font-bold text-sm text-[#0F172A]">
              {editingTeamId
                ? 'Editando perfil da equipe'
                : 'Separação de Permissões — Dona (ADMIN) vs Gerente'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
              <div className="bg-[#F5F3FF]/60 rounded-xl border border-purple-200 p-3">
                <span className="font-bold text-[#6D28D9]">ADMIN (Dona / Sócia):</span> Acesso total
                — produtos, exclusão definitiva, faturamento, chave PIX, WhatsApp da empresa, Clube,
                configurações e gestão da equipe.
              </div>
              <div className="bg-[#F8FAFC] rounded-xl border border-slate-200 p-3">
                <span className="font-bold text-[#0F172A]">GERENTE (Colaborador):</span> Apenas
                operacional — cadastrar/editar produtos e preços, acompanhar pedidos, criar cupons e
                ler mensagens (sem acesso a faturamento, PIX, configurações ou equipe).
              </div>
            </div>
          </div>

          <form
            onSubmit={handleAddTeamUser}
            className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5"
          >
            <input
              required
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="Nome (ex.: Maria)"
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-[#0F172A] outline-none focus:border-[#6D28D9]"
            />
            <input
              required
              value={teamUsername}
              onChange={(e) => setTeamUsername(e.target.value)}
              placeholder="Usuário de login (ex.: maria)"
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-[#0F172A] outline-none focus:border-[#6D28D9]"
            />
            <input
              type="email"
              value={teamEmail}
              onChange={(e) => setTeamEmail(e.target.value)}
              placeholder="E-mail (opcional)"
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-[#0F172A] outline-none focus:border-[#6D28D9]"
            />
            <input
              required={!editingTeamId}
              type="password"
              value={teamPassword}
              onChange={(e) => setTeamPassword(e.target.value)}
              placeholder={editingTeamId ? 'Nova senha (deixe vazio p/ manter)' : 'Senha de acesso'}
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs text-[#0F172A] outline-none focus:border-[#6D28D9]"
            />
            <select
              value={teamRole}
              onChange={(e) => setTeamRole(e.target.value as 'ADMIN' | 'GERENTE')}
              className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs bg-white text-[#0F172A] outline-none focus:border-[#6D28D9]"
            >
              <option value="ADMIN">ADMIN (Dona — acesso total)</option>
              <option value="GERENTE">GERENTE (Operacional — sem PIX/Equipe)</option>
            </select>
            <div className="flex gap-1.5">
              <button
                type="submit"
                className="flex-1 btn-purple text-xs font-semibold py-2.5 rounded-xl"
              >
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
                  className="px-2.5 py-2.5 rounded-xl bg-slate-100 text-[#475569] text-xs font-semibold"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>

          <div className="space-y-2.5">
            {team.map((u) => {
              const isProtectedOwner =
                u.username === 'admin' ||
                u.username === 'alessandraramos' ||
                u.id === currentUser.id;
              return (
                <div
                  key={u.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-sm text-[#0F172A] flex items-center gap-2">
                      <span>{u.name}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                          u.role === 'ADMIN'
                            ? 'bg-[#6D28D9] text-white'
                            : 'bg-slate-100 text-[#475569] border border-slate-200'
                        }`}
                      >
                        {u.username === 'alessandraramos'
                          ? 'DONA / ADMIN'
                          : u.role === 'ADMIN'
                          ? 'ADMIN'
                          : 'GERENTE'}
                      </span>
                    </div>
                    <div className="text-xs text-[#475569] mt-0.5">
                      Login: <strong className="text-[#0F172A]">{u.username}</strong>
                      {u.email ? ` · ${u.email}` : ''}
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
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 text-[#0F172A] text-xs font-semibold transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-slate-400" />
                      Editar / Senha
                    </button>
                    {!isProtectedOwner && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await apiService.deleteUser(u.id);
                            setTeam(await apiService.getUsers());
                            notify('Membro removido da equipe.');
                          } catch (err) {
                            notifyError(
                              err instanceof Error ? err.message : 'Não foi possível remover.'
                            );
                          }
                        }}
                        className="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 border border-red-100"
                        title="Remover"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Full Product Editor Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-200">
              <div>
                <h3 className="font-display font-bold text-lg text-[#0F172A]">
                  {editingProduct.id ? 'Editar Produto' : 'Cadastrar Novo Produto'}
                </h3>
                <p className="text-xs text-[#475569]">
                  Defina nome, foto da capa, preço e o arquivo PDF ou link de entrega.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-[#0F172A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
              {/* Live Cover Preview + Photo Upload */}
              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 flex flex-col sm:flex-row items-center gap-4">
                <div className="w-28 h-28 shrink-0 rounded-xl overflow-hidden border border-slate-200 bg-white">
                  <ProductCoverVisual
                    variant={(editingProduct.coverVariant as CoverVariant) || 'roleta'}
                    title={editingProduct.name || 'Prévia da capa'}
                    imageUrl={editingProduct.imageUrl}
                  />
                </div>
                <div className="flex-1 w-full space-y-2">
                  <div className="font-semibold text-[#0F172A] text-xs">
                    Foto da Capa do Produto
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 bg-[#6D28D9] hover:bg-[#5B21B6] text-white font-semibold px-3.5 py-2 rounded-xl transition-colors">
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
                        className="px-3 py-2 rounded-xl bg-white border border-red-200 text-red-600 font-semibold hover:bg-red-50"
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
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-[#0F172A] outline-none focus:border-[#6D28D9]"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-[#0F172A] block mb-1.5">
                  Nome do Produto *
                </label>
                <input
                  required
                  value={editingProduct.name || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  placeholder="Ex.: Kit Sala Safari Completo"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0F172A] outline-none focus:border-[#6D28D9]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[#0F172A] block mb-1.5">Categoria</label>
                  <select
                    value={editingProduct.category || 'kit_sala'}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        category: e.target.value as ProductCategory,
                      })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white text-[#0F172A] outline-none focus:border-[#6D28D9]"
                  >
                    {CATEGORY_LIST.filter((c) => c.id !== 'todos' && c.id !== 'gratis').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-[#0F172A] block mb-1.5">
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
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white text-[#0F172A] outline-none focus:border-[#6D28D9]"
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
                  <label className="font-semibold text-[#0F172A] block mb-1.5">
                    Preço de Venda (R$)
                  </label>
                  <input
                    type="number"
                    step="0.10"
                    min="0"
                    disabled={editingProduct.isFree}
                    value={editingProduct.isFree ? 0 : editingProduct.price ?? 0}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, price: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-semibold tabular-nums text-sm text-[#0F172A] outline-none focus:border-[#6D28D9]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#0F172A] block mb-1.5">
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
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 tabular-nums text-sm text-[#0F172A] outline-none focus:border-[#6D28D9]"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="font-semibold text-[#0F172A] block mb-1.5">Nº de páginas</label>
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
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0F172A] tabular-nums outline-none focus:border-[#6D28D9]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 py-1">
                <label className="flex items-center gap-1.5 font-medium text-[#0F172A] cursor-pointer">
                  <input
                    type="checkbox"
                    className="accent-[#6D28D9]"
                    checked={Boolean(editingProduct.isFree)}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isFree: e.target.checked })
                    }
                  />
                  Arquivo Gratuito
                </label>
                <label className="flex items-center gap-1.5 font-medium text-[#0F172A] cursor-pointer">
                  <input
                    type="checkbox"
                    className="accent-[#6D28D9]"
                    checked={Boolean(editingProduct.isNew)}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isNew: e.target.checked })
                    }
                  />
                  Destaque &quot;Mais Novo&quot;
                </label>
                <label className="flex items-center gap-1.5 font-medium text-[#0F172A] cursor-pointer">
                  <input
                    type="checkbox"
                    className="accent-[#6D28D9]"
                    checked={editingProduct.available !== false}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, available: e.target.checked })
                    }
                  />
                  Publicado na vitrine
                </label>
                <label className="flex items-center gap-1.5 font-medium text-[#0F172A] cursor-pointer">
                  <input
                    type="checkbox"
                    className="accent-[#6D28D9]"
                    checked={Boolean(editingProduct.isOrderBump)}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isOrderBump: e.target.checked })
                    }
                  />
                  Oferta extra no checkout
                </label>
              </div>

              {/* Digital File Delivery */}
              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2.5">
                <div className="font-semibold text-[#0F172A] text-xs flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#6D28D9]" />
                  Arquivo PDF ou Link de Entrega (recebido pela cliente após compra)
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="cursor-pointer inline-flex items-center gap-1.5 bg-[#0F172A] hover:bg-[#6D28D9] text-white font-semibold px-3.5 py-2 rounded-xl transition-colors">
                    <Upload className="w-4 h-4" />
                    Enviar PDF / ZIP (até 3MB)
                    <input
                      type="file"
                      accept=".pdf,.zip,application/pdf,application/zip"
                      onChange={handlePdfUpload}
                      className="hidden"
                    />
                  </label>
                  {uploadedFileName && (
                    <span className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold px-3 py-1.5 rounded-xl">
                      <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate max-w-[200px] sm:max-w-[280px]">
                        {uploadedFileName}
                      </span>
                      {uploadedFileSize && (
                        <span className="text-[10px] text-emerald-700 font-medium">
                          ({uploadedFileSize})
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setUploadedFileName('');
                          setUploadedFileSize('');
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

                {modalError && (
                  <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-[11px] font-semibold text-red-700 leading-relaxed">
                    {modalError}
                  </div>
                )}

                {!uploadedFileName &&
                  !editingProduct.downloadUrl?.trim() &&
                  !(editingProduct.bundleProductIds && editingProduct.bundleProductIds.length > 0) && (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900 leading-relaxed">
                      <strong>Nenhum PDF ou link anexado ainda.</strong> Anexe um PDF de até 3 MB
                      acima ou cole o link do Google Drive abaixo para que quem baixar receba o
                      material completo (em vez da ficha de resumo).
                    </div>
                  )}

                <div className="relative">
                  <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={editingProduct.downloadUrl || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, downloadUrl: e.target.value })
                    }
                    placeholder="Ou cole o link do Google Drive / Canva / PDF (ideal para kits grandes)"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-[#0F172A] outline-none focus:border-[#6D28D9]"
                  />
                </div>
              </div>

              {/* Folder / Combo Bundle Builder */}
              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-[#0F172A] text-xs flex items-center gap-1.5">
                    <FolderPlus className="w-4 h-4 text-[#6D28D9]" />
                    Pasta / Kit Combo (opcional) — agrupe PDFs já cadastrados
                  </div>
                  {(editingProduct.bundleProductIds?.length || 0) > 0 && (
                    <span className="text-[11px] font-bold bg-[#F5F3FF] text-[#6D28D9] border border-purple-200 px-2.5 py-0.5 rounded-md">
                      {editingProduct.bundleProductIds?.length} arquivo(s) na pasta
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#475569]">
                  Marque os arquivos individuais que fazem parte desta pasta. Quando a cliente
                  comprar este kit (ex.: R$ 15,00), todos os PDFs selecionados são baixados juntos
                  em .ZIP e liberados automaticamente.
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
                          className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors ${
                            checked
                              ? 'bg-[#F5F3FF] border-[#6D28D9] text-[#0F172A]'
                              : 'bg-white border-slate-200 text-[#475569] hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="accent-[#6D28D9]"
                            checked={checked}
                            onChange={() => toggleBundleChild(item.id)}
                          />
                          <span className="flex-1 min-w-0 truncate font-semibold text-[11px]">
                            {item.name}
                          </span>
                          <span className="text-[10px] font-semibold text-[#6D28D9] tabular-nums shrink-0">
                            {formatBRL(item.price)}
                          </span>
                        </label>
                      );
                    })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-[#0F172A] block mb-1.5">Faixa Etária</label>
                  <input
                    value={editingProduct.ageRange || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, ageRange: e.target.value })
                    }
                    placeholder="Ex.: 3 a 7 anos"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm text-[#0F172A] outline-none focus:border-[#6D28D9]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#0F172A] block mb-1.5">Formato</label>
                  <input
                    value={editingProduct.format || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, format: e.target.value })
                    }
                    placeholder="PDF Alta Resolução (A4)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm text-[#0F172A] outline-none focus:border-[#6D28D9]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#0F172A] block mb-1.5">
                    Códigos BNCC (vírgula)
                  </label>
                  <input
                    value={bnccText}
                    onChange={(e) => setBnccText(e.target.value)}
                    placeholder="EI03TS02, EF01LP06"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono text-[#0F172A] outline-none focus:border-[#6D28D9]"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-[#0F172A] block mb-1.5">Descrição curta</label>
                <input
                  value={editingProduct.shortDescription || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, shortDescription: e.target.value })
                  }
                  placeholder="Resumo que aparece no card e na busca"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm text-[#0F172A] outline-none focus:border-[#6D28D9]"
                />
              </div>

              <div>
                <label className="font-semibold text-[#0F172A] block mb-1.5">
                  Descrição completa (página do produto)
                </label>
                <textarea
                  rows={2}
                  value={editingProduct.fullDescription || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, fullDescription: e.target.value })
                  }
                  placeholder="Explique como a professora pode usar o material em sala..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm text-[#0F172A] outline-none focus:border-[#6D28D9]"
                />
              </div>

              <div>
                <label className="font-semibold text-[#0F172A] block mb-1.5">
                  O material possui (1 item por linha)
                </label>
                <textarea
                  rows={4}
                  value={contentsText}
                  onChange={(e) => setContentsText(e.target.value)}
                  placeholder="Painel já ampliado&#10;Calendário interativo&#10;Alfabeto de parede"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm text-[#0F172A] outline-none focus:border-[#6D28D9]"
                />
              </div>

              {modalError && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2.5 text-xs font-semibold text-red-700">
                  {modalError}
                </div>
              )}

              <button
                type="submit"
                disabled={savingProduct}
                className="w-full btn-purple font-semibold text-sm py-3.5 rounded-xl"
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

