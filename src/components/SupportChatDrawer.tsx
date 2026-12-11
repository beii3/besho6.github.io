import React, { useEffect, useRef, useState } from 'react';
import { Headphones, MessageCircle, Phone, Send, X } from 'lucide-react';
import type { AuthUser, SupportMessage } from '../types';
import { sendSupportMessage, SUPPORT_PHONE } from '../lib/orderSupportService';

interface SupportChatDrawerProps {
  open: boolean;
  user: AuthUser;
  supportPhone?: string;
  messages: SupportMessage[];
  onClose: () => void;
  onMessagesChange: (next: SupportMessage[]) => void;
}

export const SupportChatDrawer: React.FC<SupportChatDrawerProps> = ({
  open,
  user,
  supportPhone = SUPPORT_PHONE,
  messages,
  onClose,
  onMessagesChange,
}) => {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const threadId = user.id || user.email.trim().toLowerCase();

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages.length]);

  if (!open) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || sending) return;
    setError(null);
    setSending(true);

    const optimisticId = `msg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const optimisticMsg: SupportMessage = {
      id: optimisticId,
      threadId,
      senderRole: 'customer',
      senderName: user.fullName || user.email.split('@')[0] || 'عميل',
      text: clean,
      createdAt: new Date().toISOString(),
    };
    const prevMessages = messages;
    onMessagesChange([...messages, optimisticMsg]);
    setText('');

    try {
      const res = await sendSupportMessage({
        user,
        threadId,
        senderRole: 'customer',
        text: clean,
        id: optimisticId,
      });
      if (res.error) {
        onMessagesChange(prevMessages);
        setText(clean);
        setError(res.error);
      } else if (res.thread) {
        onMessagesChange(res.thread.messages);
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-start bg-black/55 p-4 sm:items-end sm:justify-start">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="شات الدعم المباشر"
        className="glass-card flex h-[500px] max-h-[82vh] w-full max-w-sm flex-col overflow-hidden rounded-3xl shadow-2xl"
      >
        {/* رأس الشات */}
        <div className="flex items-center justify-between border-b border-brand-accent/20 bg-brand-bg/85 px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-brand-accent/40 bg-brand-surface/70">
              <Headphones className="h-4 w-4 text-brand-accent" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-white">الدعم المباشر</h2>
              {supportPhone ? (
                <a
                  href={`tel:${supportPhone}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-accent hover:underline"
                >
                  <Phone className="h-3 w-3" />
                  <span dir="ltr">{supportPhone}</span>
                </a>
              ) : (
                <p className="text-[11px] text-brand-accent">خدمة العملاء الفورية</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق شات الدعم"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:border-brand-accent"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* شريط رقم الدعم السريع */}
        {supportPhone && (
          <div className="flex items-center justify-between border-b border-brand-accent/10 bg-brand-surface/40 px-4 py-2 text-[11px] text-slate-200">
            <span>للتواصل الهاتفي الفوري:</span>
            <a
              href={`tel:${supportPhone}`}
              dir="ltr"
              className="font-bold text-brand-accent tabular-nums hover:underline"
            >
              {supportPhone}
            </a>
          </div>
        )}

        {/* الرسائل */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-slate-300">
              <MessageCircle className="mb-2 h-8 w-8 text-brand-accent/80" />
              <p className="text-sm font-bold text-white">أهلاً بك في خدمة العملاء</p>
              <p className="mt-1 max-w-[240px] text-xs leading-relaxed text-slate-300">
                {supportPhone ? (
                  <>
                    اكتب رسالتك هنا وسيرد عليك صاحب المتجر مباشرة، أو اتصل على{' '}
                    <span dir="ltr" className="font-bold text-brand-accent">
                      {supportPhone}
                    </span>
                    .
                  </>
                ) : (
                  'اكتب رسالتك هنا وسيرد عليك صاحب المتجر مباشرة في أقرب وقت.'
                )}
              </p>
            </div>
          ) : (
            messages.map((msg) => {
              const isCustomer = msg.senderRole === 'customer';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}
                >
                  <span className="mb-1 text-[10px] text-slate-400">
                    {isCustomer ? 'أنت' : 'إدارة المتجر'}
                  </span>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isCustomer
                        ? 'rounded-tr-sm bg-brand-accent font-medium text-brand-bg'
                        : 'rounded-tl-sm border border-[#F5C953]/35 bg-brand-surface/85 text-white'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {error && (
          <p className="border-t border-red-400/20 bg-red-500/15 px-4 py-2 text-xs text-red-200">
            {error}
          </p>
        )}

        {/* حقل الإرسال */}
        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 border-t border-brand-accent/20 bg-brand-bg/85 p-3"
        >
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="اكتب رسالتك للدعم..."
            className="min-h-[42px] flex-1 rounded-xl border border-brand-accent/25 bg-white/5 px-3.5 text-xs text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            aria-label="إرسال"
            className="btn-cyan-gradient flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
