import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Edit3,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Settings,
  ShoppingBag,
  Tag,
  Trash2,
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
import { CATEGORY_LIST } from '../data/initialData';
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

  // Product editor modal
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [contentsText, setContentsText] = useState('');

  // Coupon form
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponPct, setNewCouponPct] = useState('10');
  const [newCouponMin, setNewCouponMin] = useState('0');
  const [newCouponDesc, setNewCouponDesc] = useState('');

  // Settings form
  const [draftSettings, setDraftSettings] = useState<StoreSettings>(settings);

  // Team form
  const [teamName, setTeamName] = useState('');
  const [teamUsername, setTeamUsername] = useState('');
  const [teamPassword, setTeamPassword] = useState('');
  const [teamRole, setTeamRole] = useState<'ADMIN' | 'GERENTE'>('GERENTE');

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const loadAdminData = async () => {
    try {
      const [ord, cpn, cust, msgs, usrs] = await Promise.all([
        apiService.getOrders(),
        apiService.getCoupons(),
        apiService.getCustomers(),
        apiService.getMessages(),
        apiService.getUsers(),
      ]);
      setOrders(ord);
      setCoupons(cpn);
      setCustomers(cust);
      setMessages(msgs);
      setTeam(usrs);
    } catch {
      notify('Erro ao carregar dados administrativos.');
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  const paidRevenue = orders
    .filter((o) => o.status === 'pago')
    .reduce((acc, o) => acc + Number(o.total || 0), 0);

  const openNewProduct = () => {
    setEditingProduct({
      name: '',
      category: 'pedagogicos',
      price: 9.9,
      isFree: false,
      isNew: true,
      available: true,
      shortDescription: '',
      fullDescription: '',
      pagesCount: 12,
      ageRange: '4 a 8 anos',
      format: 'PDF Alta Resolução (A4)',
      fileName: 'Um-Minuto-Novo-Material.pdf',
      themeColor: '#6d28d9',
      coverVariant: 'roleta',
      contents: [],
    });
    setContentsText('');
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct({ ...p });
    setContentsText((p.contents || []).join('\n'));
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct?.name?.trim()) return;
    try {
      const payload: Partial<Product> = {
        ...editingProduct,
        price: editingProduct.isFree ? 0 : Number(editingProduct.price) || 0,
        contents: contentsText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
      };
      await apiService.saveProduct(payload);
      const updated = await apiService.getProducts();
      onCatalogUpdated(updated);
      setEditingProduct(null);
      notify('Recurso salvo com sucesso!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao salvar recurso.');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await apiService.deleteProduct(id);
      const updated = await apiService.getProducts();
      onCatalogUpdated(updated);
      notify('Recurso removido do catálogo.');
    } catch {
      notify('Erro ao excluir recurso.');
    }
  };

  const handleOrderStatus = async (id: string, status: OrderStatus) => {
    try {
      const updated = await apiService.updateOrderStatus(id, status);
      setOrders((prev) => prev.map((o) => (o.id === id ? updated : o)));
      notify(`Pedido atualizado para ${status}.`);
    } catch {
      notify('Erro ao atualizar pedido.');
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
      notify('Erro ao salvar cupom.');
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
      const saved = await apiService.saveSettings(draftSettings);
      onCatalogUpdated(products, coupons, saved);
      notify('Configurações da loja salvas!');
    } catch {
      notify('Erro ao salvar configurações.');
    }
  };

  const handleAddTeamUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim() || !teamUsername.trim() || !teamPassword.trim()) return;
    try {
      await apiService.saveUser({
        name: teamName.trim(),
        username: teamUsername.trim(),
        password: teamPassword.trim(),
        role: teamRole,
      });
      setTeam(await apiService.getUsers());
      setTeamName('');
      setTeamUsername('');
      setTeamPassword('');
      notify('Membro adicionado à equipe!');
    } catch {
      notify('Erro ao adicionar usuário.');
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
          <Check className="w-4 h-4" />
          {statusMsg}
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
          <div className="text-xs font-bold text-purple-500">Materiais (PDFs)</div>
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
            { id: 'produtos', label: 'Produtos (PDFs)', icon: Package },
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

      {/* Tab: Produtos */}
      {tab === 'produtos' && (
        <section className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewProduct}
              className="btn-purple text-xs font-bold px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Novo Material PDF
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {products.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-purple-200 p-3 flex items-center gap-3"
              >
                <div className="w-16 h-16 shrink-0">
                  <ProductCoverVisual product={p} compact />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-display font-bold text-sm text-purple-950 truncate">
                    {p.name}
                  </div>
                  <div className="text-xs text-purple-600">
                    {p.isFree ? 'Grátis' : formatBRL(p.price)} · {p.pagesCount} págs
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditProduct(p)}
                    className="p-2 rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-100"
                    title="Editar"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(p.id)}
                    className="p-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-100"
                    title="Excluir"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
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
                  <div className="font-display font-bold text-purple-950">
                    #{ord.orderNumber} — {ord.customerFirstName} {ord.customerLastName || ''}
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
                  <div className="text-purple-600">{c.email} · {c.whatsapp || '—'}</div>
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
              <label className="text-xs font-bold text-purple-800 block mb-1">WhatsApp</label>
              <input
                value={draftSettings.whatsappNumber}
                onChange={(e) =>
                  setDraftSettings({ ...draftSettings, whatsappNumber: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
              />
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
      )}

      {/* Tab: Equipe */}
      {tab === 'equipe' && (
        <section className="space-y-4">
          <form
            onSubmit={handleAddTeamUser}
            className="bg-white rounded-2xl border border-purple-200 p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5"
          >
            <input
              required
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="Nome"
              className="px-3 py-2 rounded-xl border border-purple-200 text-xs"
            />
            <input
              required
              value={teamUsername}
              onChange={(e) => setTeamUsername(e.target.value)}
              placeholder="Usuário"
              className="px-3 py-2 rounded-xl border border-purple-200 text-xs"
            />
            <input
              required
              type="password"
              value={teamPassword}
              onChange={(e) => setTeamPassword(e.target.value)}
              placeholder="Senha"
              className="px-3 py-2 rounded-xl border border-purple-200 text-xs"
            />
            <select
              value={teamRole}
              onChange={(e) => setTeamRole(e.target.value as 'ADMIN' | 'GERENTE')}
              className="px-3 py-2 rounded-xl border border-purple-200 text-xs"
            >
              <option value="GERENTE">GERENTE</option>
              <option value="ADMIN">ADMIN</option>
            </select>
            <button type="submit" className="btn-purple text-xs font-bold py-2 rounded-xl">
              Adicionar
            </button>
          </form>

          <div className="space-y-2">
            {team.map((u) => (
              <div
                key={u.id}
                className="bg-white rounded-2xl border border-purple-200 p-3.5 flex items-center justify-between"
              >
                <div>
                  <div className="font-bold text-sm text-purple-950">{u.name}</div>
                  <div className="text-xs text-purple-600">
                    @{u.username} · {u.role}
                  </div>
                </div>
                {u.username !== 'admin' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiService.deleteUser(u.id);
                      setTeam(await apiService.getUsers());
                    }}
                    className="p-2 rounded-xl bg-red-50 text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Product Edit Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-purple-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border-2 border-purple-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-bold text-xl text-purple-950">
                {editingProduct.id ? 'Editar Recurso' : 'Novo Material PDF'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 rounded-xl hover:bg-purple-50"
              >
                <X className="w-5 h-5 text-purple-700" />
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-purple-800 block mb-1">Nome</label>
                <input
                  required
                  value={editingProduct.name || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-purple-800 block mb-1">Categoria</label>
                  <select
                    value={editingProduct.category || 'pedagogicos'}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        category: e.target.value as ProductCategory,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
                  >
                    {CATEGORY_LIST.filter((c) => c.id !== 'todos' && c.id !== 'gratis').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-purple-800 block mb-1">Capa Ilustrada</label>
                  <select
                    value={editingProduct.coverVariant || 'roleta'}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        coverVariant: e.target.value as CoverVariant,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
                  >
                    {COVER_VARIANTS.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-purple-800 block mb-1">Preço (R$)</label>
                  <input
                    type="number"
                    step="0.1"
                    disabled={editingProduct.isFree}
                    value={editingProduct.isFree ? 0 : editingProduct.price ?? 0}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, price: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
                  />
                </div>
                <div>
                  <label className="font-bold text-purple-800 block mb-1">Nº de páginas</label>
                  <input
                    type="number"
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
                <label className="flex items-center gap-1.5 font-bold text-purple-900">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isFree)}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isFree: e.target.checked })
                    }
                  />
                  Gratuito
                </label>
                <label className="flex items-center gap-1.5 font-bold text-purple-900">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isNew)}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isNew: e.target.checked })
                    }
                  />
                  Destaque &quot;Mais Novo&quot;
                </label>
                <label className="flex items-center gap-1.5 font-bold text-purple-900">
                  <input
                    type="checkbox"
                    checked={editingProduct.available !== false}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, available: e.target.checked })
                    }
                  />
                  Publicado
                </label>
              </div>
              <div>
                <label className="font-bold text-purple-800 block mb-1">
                  URL de imagem de capa (opcional)
                </label>
                <input
                  value={editingProduct.imageUrl || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, imageUrl: e.target.value })
                  }
                  placeholder="Deixe vazio para usar capa ilustrada automática"
                  className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
                />
              </div>
              <div>
                <label className="font-bold text-purple-800 block mb-1">Descrição curta</label>
                <input
                  value={editingProduct.shortDescription || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, shortDescription: e.target.value })
                  }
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
                  className="w-full px-3 py-2 rounded-xl border border-purple-200 text-sm"
                />
              </div>
              <button type="submit" className="w-full btn-purple font-bold text-sm py-3 rounded-xl">
                Salvar Material
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
