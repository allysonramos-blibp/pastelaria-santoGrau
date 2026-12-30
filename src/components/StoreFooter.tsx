import React, { useState } from 'react';
import { Check, Instagram, Mail, MessageCircle, Send, X } from 'lucide-react';
import { StoreSettings } from '../types';
import { OFFICIAL_LOGO_URL } from '../data/initialData';
import { buildWhatsAppUrl } from '../utils/format';
import { apiService } from '../services/api';

interface StoreFooterProps {
  settings: StoreSettings;
  contactModalOpen: boolean;
  onCloseContactModal: () => void;
  onOpenContactModal: () => void;
}

export const StoreFooter: React.FC<StoreFooterProps> = ({
  settings,
  contactModalOpen,
  onCloseContactModal,
  onOpenContactModal,
}) => {
  const [infoModal, setInfoModal] = useState<'sobre' | 'privacidade' | null>(null);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSendContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    try {
      await apiService.sendMessage({ name: name || 'Visitante', contact, text });
      setSent(true);
      setName('');
      setContact('');
      setText('');
      setTimeout(() => {
        setSent(false);
        onCloseContactModal();
      }, 1800);
    } catch {
      setSent(false);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <footer className="mt-12 bg-white border-t-2 border-purple-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <img
                  src={OFFICIAL_LOGO_URL}
                  alt={settings.storeName}
                  className="w-11 h-11 rounded-2xl object-cover border border-purple-200"
                />
                <div>
                  <div className="font-display font-bold text-lg text-purple-900">
                    {settings.storeName}
                  </div>
                  <div className="text-[11px] font-semibold text-teal-700">
                    Recursos Pedagógicos
                  </div>
                </div>
              </div>
              <p className="text-xs text-purple-700 leading-relaxed max-w-xs">
                {settings.slogan}
              </p>
            </div>

            <div>
              <h3 className="font-display font-bold text-base text-purple-900 mb-3">
                Ajuda
              </h3>
              <ul className="space-y-2 text-sm text-purple-700 font-semibold">
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoModal('sobre')}
                    className="hover:text-purple-950 hover:underline"
                  >
                    Sobre Nós
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setInfoModal('privacidade')}
                    className="hover:text-purple-950 hover:underline"
                  >
                    Política de Privacidade
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenContactModal}
                    className="hover:text-purple-950 hover:underline"
                  >
                    Fale Conosco
                  </button>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display font-bold text-base text-purple-900 mb-3">
                Canais Oficiais
              </h3>
              <div className="space-y-2 text-sm text-purple-700 font-semibold">
                <a
                  href={buildWhatsAppUrl(
                    settings.whatsappNumber,
                    'Olá! Gostaria de saber mais sobre os materiais do Um Minuto.'
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 hover:text-emerald-700"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-600" />
                  WhatsApp Oficial
                </a>
                <a
                  href={settings.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 hover:text-pink-600"
                >
                  <Instagram className="w-4 h-4 text-pink-500" />
                  {settings.instagramHandle}
                </a>
                <button
                  type="button"
                  onClick={onOpenContactModal}
                  className="flex items-center gap-2 hover:text-purple-950"
                >
                  <Mail className="w-4 h-4 text-purple-600" />
                  {settings.supportEmail}
                </button>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-purple-100 text-center text-xs font-semibold text-purple-600">
            {settings.storeName} © {new Date().getFullYear()} — Todos os direitos reservados.
          </div>
        </div>
      </footer>

      {/* Info Modal (Sobre Nós / Privacidade) */}
      {infoModal && (
        <div className="fixed inset-0 z-50 bg-purple-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border-2 border-purple-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-xl text-purple-900">
                {infoModal === 'sobre' ? 'Sobre Nós' : 'Política de Privacidade'}
              </h3>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="p-1.5 rounded-xl hover:bg-purple-50 text-purple-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-purple-800 leading-relaxed">
              {infoModal === 'sobre'
                ? settings.aboutText
                : 'Seus dados pessoais (nome, e-mail e WhatsApp) são utilizados exclusivamente para processar pedidos, liberar o acesso à Página de Downloads e oferecer suporte pedagógico. Não compartilhamos informações com terceiros e não armazenamos dados sensíveis de cartão de crédito.'}
            </p>
            <button
              type="button"
              onClick={() => setInfoModal(null)}
              className="w-full btn-purple font-bold text-sm py-2.5 rounded-xl"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      {/* Contact Modal */}
      {contactModalOpen && (
        <div className="fixed inset-0 z-50 bg-purple-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border-2 border-purple-200">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display font-bold text-xl text-purple-900">Fale Conosco</h3>
                <p className="text-xs text-purple-600 font-semibold">
                  Envie sua dúvida que respondemos rapidinho!
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseContactModal}
                className="p-1.5 rounded-xl hover:bg-purple-50 text-purple-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {sent ? (
              <div className="py-8 text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <Check className="w-6 h-6" />
                </div>
                <p className="font-display font-bold text-purple-900">Mensagem enviada!</p>
                <p className="text-xs text-purple-600">Em breve entraremos em contato com você.</p>
              </div>
            ) : (
              <form onSubmit={handleSendContact} className="space-y-3">
                <div>
                  <label className="text-xs font-bold text-purple-800 block mb-1">Seu Nome</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex.: Prô Maria"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-purple-200 text-sm outline-none focus:border-purple-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-purple-800 block mb-1">
                    E-mail ou WhatsApp
                  </label>
                  <input
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="(11) 99999-9999 ou email@exemplo.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-purple-200 text-sm outline-none focus:border-purple-600"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-purple-800 block mb-1">Mensagem</label>
                  <textarea
                    required
                    rows={3}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Como podemos te ajudar?"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-purple-200 text-sm outline-none focus:border-purple-600 resize-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={sending}
                  className="w-full btn-purple font-bold text-sm py-3 rounded-xl flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  {sending ? 'Enviando...' : 'Enviar Mensagem'}
                </button>
                <a
                  href={buildWhatsAppUrl(
                    settings.whatsappNumber,
                    text.trim()
                      ? `Olá! Sou ${name.trim() || 'cliente'}. ${text.trim()}`
                      : 'Olá! Vim pelo site Um Minuto e gostaria de falar com vocês.'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full bg-[#25D366] hover:bg-[#1ebe5a] text-white font-bold text-sm py-2.5 rounded-xl flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Preferir falar direto no WhatsApp
                </a>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
};
