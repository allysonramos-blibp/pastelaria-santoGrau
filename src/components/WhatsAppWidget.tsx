import React, { useState } from 'react';
import { Check, ExternalLink, MessageCircle, Send, ShoppingBag, X } from 'lucide-react';
import { StoreSettings } from '../types';
import { OFFICIAL_LOGO_URL } from '../data/initialData';
import { buildWhatsAppUrl, formatPhoneDisplay } from '../utils/format';
import { apiService } from '../services/api';

interface WhatsAppWidgetProps {
  settings: StoreSettings;
  cartCount: number;
  onOpenCart: () => void;
  hideBagButton?: boolean;
}

export const WhatsAppWidget: React.FC<WhatsAppWidgetProps> = ({
  settings,
  cartCount,
  onOpenCart,
  hideBagButton = false,
}) => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [lastWaUrl, setLastWaUrl] = useState('');

  const buildDirectMessage = () => {
    const cleanMsg =
      message.trim() || 'Olá! Vim pela loja Um Minuto e gostaria de tirar uma dúvida.';
    return name.trim() ? `Olá! Sou ${name.trim()}. ${cleanMsg}` : cleanMsg;
  };

  const directWaUrl = buildWhatsAppUrl(settings.whatsappNumber, buildDirectMessage());

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setError('');
    setSending(true);
    const waUrl = buildWhatsAppUrl(settings.whatsappNumber, buildDirectMessage());
    setLastWaUrl(waUrl);
    try {
      await apiService.sendMessage({
        name: name.trim() || 'Visitante WhatsApp',
        contact: 'Balão Fale Conosco',
        text: message.trim(),
      });
      setSent(true);
      setMessage('');
    } catch {
      setError('Não foi possível registrar no painel, mas você pode chamar direto no WhatsApp abaixo.');
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* Floating bottom-left WhatsApp button + mini chat */}
      <div className="fixed bottom-4 left-4 z-40">
        {open && (
          <div className="mb-3 w-80 max-w-[calc(100vw-2rem)] rounded-3xl overflow-hidden shadow-2xl border border-emerald-200 bg-white">
            <div className="bg-emerald-600 text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src={OFFICIAL_LOGO_URL}
                  alt={settings.storeName}
                  className="w-9 h-9 rounded-full object-cover border-2 border-white"
                />
                <div className="leading-tight">
                  <div className="font-display font-bold text-sm">Fale Conosco</div>
                  <div className="text-[11px] text-emerald-100">
                    {formatPhoneDisplay(settings.whatsappNumber) || settings.storeName}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg hover:bg-white/15"
                aria-label="Fechar Fale Conosco"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-whatsapp-doodle p-3.5 space-y-3">
              <div className="bg-white rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-xs text-gray-800 shadow-xs leading-relaxed">
                Oi, tudo bem? Clique abaixo para chamar direto no nosso WhatsApp ou deixe seu recado
                aqui!
              </div>

              {/* Direct 1-click WhatsApp link (never blocked by popup blockers) */}
              <a
                href={directWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full bg-[#25D366] hover:bg-[#1ebe5a] text-white font-bold text-xs py-2.5 px-3.5 rounded-xl shadow-xs flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Chamar no WhatsApp agora
                <ExternalLink className="w-3.5 h-3.5 opacity-85" />
              </a>

              {sent ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 text-center space-y-2">
                  <div className="text-xs font-bold text-emerald-800 flex items-center justify-center gap-1.5">
                    <Check className="w-4 h-4" />
                    Recado enviado para a loja!
                  </div>
                  {lastWaUrl && (
                    <a
                      href={lastWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg"
                    >
                      Continuar no WhatsApp
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setSent(false)}
                    className="block mx-auto text-[11px] font-bold text-emerald-700 hover:underline"
                  >
                    Enviar outra mensagem
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSend} className="space-y-2">
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Seu nome (opcional)"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-emerald-200 text-xs outline-none focus:border-emerald-500"
                  />
                  <div className="flex gap-1.5">
                    <input
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Ou deixe sua dúvida aqui..."
                      className="flex-1 px-3 py-2 rounded-xl bg-white border border-emerald-200 text-xs outline-none focus:border-emerald-500"
                    />
                    <button
                      type="submit"
                      disabled={sending}
                      aria-label="Enviar mensagem"
                      className="w-9 h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center shrink-0 disabled:opacity-60"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                  {error && (
                    <p className="text-[11px] font-bold text-red-600 bg-white/90 rounded-lg px-2 py-1">
                      {error}
                    </p>
                  )}
                </form>
              )}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Falar no WhatsApp"
          className="w-13 h-13 rounded-full bg-[#25D366] hover:bg-[#1ebe5a] text-white shadow-xl flex items-center justify-center border-2 border-white transition-transform hover:scale-105"
        >
          {open ? <X className="w-6 h-6" /> : <MessageCircle className="w-7 h-7 fill-white/15" />}
        </button>
      </div>

      {/* Floating bottom-right pink Sacola button */}
      {!hideBagButton && (
        <button
          type="button"
          onClick={onOpenCart}
          aria-label="Abrir sacola"
          className="fixed bottom-4 right-4 z-40 w-13 h-13 rounded-full bg-pink-200 hover:bg-pink-300 text-purple-950 shadow-xl flex items-center justify-center border-2 border-white transition-transform hover:scale-105"
        >
          <ShoppingBag className="w-5 h-5" />
          <span className="absolute -top-1 -left-1 min-w-[20px] h-5 px-1 rounded-full bg-yellow-300 border border-purple-900/15 text-purple-950 text-[10px] font-extrabold flex items-center justify-center">
            {cartCount}
          </span>
        </button>
      )}
    </>
  );
};
