import React, { useState } from 'react';
import { Check, ExternalLink, MessageCircle, Send, X } from 'lucide-react';
import { StoreSettings } from '../types';
import { OFFICIAL_LOGO_URL } from '../data/initialData';
import { buildWhatsAppUrl, formatPhoneDisplay } from '../utils/format';
import { apiService } from '../services/api';

interface WhatsAppWidgetProps {
  settings: StoreSettings;
  cartCount?: number;
  onOpenCart?: () => void;
  hideBagButton?: boolean;
}

export const WhatsAppWidget: React.FC<WhatsAppWidgetProps> = ({ settings }) => {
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
      {/* Floating bottom-right WhatsApp support widget */}
      <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end">
        {open && (
          <div className="mb-3 w-80 max-w-[calc(100vw-2rem)] rounded-xl overflow-hidden shadow-2xl border border-slate-200 bg-white">
            <div className="bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src={OFFICIAL_LOGO_URL}
                  alt={settings.storeName}
                  className="w-9 h-9 rounded-lg object-cover border border-slate-200"
                />
                <div className="leading-tight">
                  <div className="font-display font-bold text-sm text-[#0F172A]">Fale Conosco</div>
                  <div className="text-[11px] text-[#475569]">
                    {formatPhoneDisplay(settings.whatsappNumber) || settings.storeName}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100"
                aria-label="Fechar Fale Conosco"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[#F8FAFC] p-3.5 space-y-3">
              <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-[#475569] leading-relaxed">
                Oi, tudo bem? Clique abaixo para chamar direto no nosso WhatsApp ou deixe seu recado
                aqui.
              </div>

              <a
                href={directWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold text-xs py-2.5 px-3.5 rounded-xl flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Chamar no WhatsApp agora
                <ExternalLink className="w-3.5 h-3.5 opacity-85" />
              </a>

              {sent ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center space-y-2">
                  <div className="text-xs font-semibold text-emerald-800 flex items-center justify-center gap-1.5">
                    <Check className="w-4 h-4" />
                    Recado enviado para a loja!
                  </div>
                  {lastWaUrl && (
                    <a
                      href={lastWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold px-3 py-1.5 rounded-lg"
                    >
                      Continuar no WhatsApp
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setSent(false)}
                    className="block mx-auto text-[11px] font-semibold text-emerald-700 hover:underline"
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
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-[#0F172A] placeholder:text-slate-400 outline-none focus:border-[#6D28D9]"
                  />
                  <div className="flex gap-1.5">
                    <input
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Ou deixe sua dúvida aqui..."
                      className="flex-1 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-[#0F172A] placeholder:text-slate-400 outline-none focus:border-[#6D28D9]"
                    />
                    <button
                      type="submit"
                      disabled={sending}
                      aria-label="Enviar mensagem"
                      className="w-9 h-9 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white flex items-center justify-center shrink-0 disabled:opacity-60 transition-colors"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </div>
                  {error && (
                    <p className="text-[11px] font-medium text-red-600 bg-white border border-red-200 rounded-lg px-2.5 py-1.5">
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
          className="w-12 h-12 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white shadow-lg flex items-center justify-center border border-white/20 transition-transform hover:scale-105"
        >
          {open ? <X className="w-5 h-5" /> : <MessageCircle className="w-6 h-6" />}
        </button>
      </div>
    </>
  );
};
