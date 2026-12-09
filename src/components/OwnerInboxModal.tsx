import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Headphones,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  Send,
  User,
  X,
} from 'lucide-react';
import type { AuthUser, OrderStatus, StoreOrder, SupportThread } from '../types';
import { FORMAT_PRICE } from '../data/products';
import {
  markSupportThreadRead,
  sendSupportMessage,
  SUPPORT_PHONE,
  updateAdminOrderStatus,
} from '../lib/orderSupportService';

interface OwnerInboxModalProps {
  open: boolean;
  isAdmin: boolean;
  user: AuthUser;
  orders: StoreOrder[];
  threads: SupportThread[];
  onClose: () => void;
  onOrdersChange: (next: StoreOrder[]) => void;
  onThreadsChange: (next: SupportThread[]) => void;
}

const STATUS_OPTIONS: { value: OrderStatus; label: string; style: string }[] = [
  { value: 'new', label: 'طلب جديد', style: 'border-[#F5C953]/50 bg-[#F5C953]/15 text-[#F5C953]' },
  { value: 'confirmed', label: 'تم التأكيد', style: 'border-sky-400/50 bg-sky-500/15 text-sky-300' },
  { value: 'shipped', label: 'جاري الشحن', style: 'border-purple-400/50 bg-purple-500/15 text-purple-300' },
  { value: 'delivered', label: 'تم التسليم', style: 'border-[#34D399]/50 bg-[#34D399]/15 text-[#34D399]' },
  { value: 'cancelled', label: 'ملغي', style: 'border-red-400/50 bg-red-500/15 text-red-300' },
];

export const OwnerInboxModal: React.FC<OwnerInboxModalProps> = ({
  open,
  isAdmin,
  user,
  orders,
  threads,
  onClose,
  onOrdersChange,
  onThreadsChange,
}) => {
  const [tab, setTab] = useState<'orders' | 'support'>('orders');
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeThread = threads.find((t) => t.threadId === selectedThreadId) ?? null;

  useEffect(() => {
    if (open && tab === 'support' && !selectedThreadId && threads.length > 0) {
      setSelectedThreadId(threads[0].threadId);
    }
  }, [open, tab, selectedThreadId, threads]);

  useEffect(() => {
    if (open && tab === 'support' && activeThread && activeThread.unreadByOwner > 0) {
      void markSupportThreadRead(user, activeThread.threadId);
      onThreadsChange(
        threads.map((t) =>
          t.threadId === activeThread.threadId ? { ...t, unreadByOwner: 0 } : t
        )
      );
    }
  }, [open, tab, activeThread?.threadId, activeThread?.unreadByOwner]);

  useEffect(() => {
    if (open && tab === 'support' && activeThread) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, tab, activeThread?.messages.length]);

  if (!open || !isAdmin) return null;

  const newOrdersCount = orders.filter((o) => o.status === 'new').length;
  const unreadMessagesCount = threads.reduce((sum, t) => sum + (t.unreadByOwner || 0), 0);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    onOrdersChange(
      orders.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
    );
    await updateAdminOrderStatus(user, orderId, nextStatus);
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim() || sendingReply) return;
    const clean = replyText.trim();
    setReplyText('');
    setSendingReply(true);
    try {
      const res = await sendSupportMessage({
        user,
        threadId: activeThread.threadId,
        senderRole: 'owner',
        text: clean,
      });
      if (res.thread) {
        onThreadsChange(
          threads.map((t) => (t.threadId === res.thread!.threadId ? res.thread! : t))
        );
      }
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="الطلبات وشات الدعم"
        onClick={(e) => e.stopPropagation()}
        className="glass-card flex h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl"
      >
        {/* الرأس */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#34D399]/20 bg-[#040706]/85 px-5 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-slate-200 hover:border-[#34D399] hover:text-[#34D399]"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>رجوع</span>
            </button>
            <div>
              <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                إدارة الطلبات وشات الدعم
              </h2>
              <p className="text-[11px] text-slate-400">
                رقم الدعم المعروض للعملاء:{' '}
                <span dir="ltr" className="font-bold text-[#34D399]">
                  {SUPPORT_PHONE}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:border-[#34D399]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* التبويبات */}
        <div className="flex gap-2 border-b border-[#34D399]/15 bg-[#040706]/55 px-5 py-3">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'orders'
                ? 'bg-[#34D399] text-[#040706]'
                : 'border border-white/15 text-slate-200 hover:border-[#34D399]/40'
            }`}
          >
            <Package className="h-4 w-4" />
            <span>الطلبات الواردة ({orders.length})</span>
            {newOrdersCount > 0 && (
              <span className="rounded-full bg-[#040706] px-2 py-0.5 text-[10px] text-[#F5C953] tabular-nums">
                {newOrdersCount} جديد
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('support')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'support'
                ? 'bg-[#34D399] text-[#040706]'
                : 'border border-white/15 text-slate-200 hover:border-[#34D399]/40'
            }`}
          >
            <Headphones className="h-4 w-4" />
            <span>رسائل العملاء ({threads.length})</span>
            {unreadMessagesCount > 0 && (
              <span className="rounded-full bg-red-500 px-2 py-0.5 text-[10px] text-white tabular-nums">
                {unreadMessagesCount}
              </span>
            )}
          </button>
        </div>

        {/* المحتوى */}
        <div className="flex-1 overflow-hidden">
          {tab === 'orders' ? (
            <div className="h-full space-y-4 overflow-y-auto p-5">
              {orders.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-slate-300">
                  <Package className="mb-3 h-10 w-10 text-[#34D399]/70" />
                  <p className="font-display text-lg font-bold text-white">لا توجد طلبات واردة بعد</p>
                  <p className="mt-1 text-xs text-slate-400">
                    بمجرد أن يطلب أي عميل من السلة، سيظهر طلبه هنا فوراً بالاسم والموبايل والعنوان.
                  </p>
                </div>
              ) : (
                orders.map((order) => {
                  const statusMeta =
                    STATUS_OPTIONS.find((s) => s.value === order.status) ?? STATUS_OPTIONS[0];
                  return (
                    <div
                      key={order.id}
                      className="rounded-2xl border border-[#34D399]/20 bg-[#040706]/65 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#34D399]/10 pb-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-bold text-[#34D399] tabular-nums">
                            #{order.orderNumber}
                          </span>
                          <span className="text-xs text-slate-400">
                            {new Date(order.createdAt).toLocaleString('ar-EG')}
                          </span>
                        </div>

                        <select
                          value={order.status}
                          onChange={(e) =>
                            handleStatusChange(order.id, e.target.value as OrderStatus)
                          }
                          aria-label={`تغيير حالة الطلب ${order.orderNumber}`}
                          className={`rounded-xl border px-3 py-1.5 text-xs font-bold focus:outline-none ${statusMeta.style}`}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value} className="bg-[#040706] text-white">
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="space-y-1.5 text-xs text-slate-200">
                          <p className="flex items-center gap-2">
                            <User className="h-3.5 w-3.5 text-[#34D399]" />
                            <span className="font-bold text-white">{order.customerName}</span>
                          </p>
                          <p className="flex items-center gap-2">
                            <Phone className="h-3.5 w-3.5 text-[#34D399]" />
                            <a
                              href={`tel:${order.phone}`}
                              dir="ltr"
                              className="font-bold text-[#34D399] hover:underline"
                            >
                              {order.phone}
                            </a>
                          </p>
                          <p className="flex items-start gap-2 text-slate-300">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                            <span>{order.address}</span>
                          </p>
                        </div>

                        <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs">
                          <div className="space-y-1">
                            {order.items.map((item, idx) => (
                              <div key={`${item.productId}-${idx}`} className="flex justify-between gap-2">
                                <span className="truncate text-slate-200">
                                  {item.name} × {item.quantity}
                                </span>
                                <span className="shrink-0 font-bold text-[#34D399] tabular-nums">
                                  {FORMAT_PRICE(item.price * item.quantity)}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2 font-bold text-white">
                            <span>الإجمالي شامل الشحن</span>
                            <span className="text-[#34D399] tabular-nums">
                              {FORMAT_PRICE(order.total)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="grid h-full grid-cols-1 md:grid-cols-12">
              {/* قائمة المحادثات */}
              <div
                className={`border-b border-[#34D399]/15 overflow-y-auto md:col-span-4 md:border-b-0 md:border-l ${
                  activeThread ? 'hidden md:block' : 'block'
                }`}
              >
                {threads.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center text-slate-400">
                    <MessageSquare className="mb-2 h-8 w-8 text-[#34D399]/60" />
                    <p className="text-sm font-bold text-white">لا توجد رسائل دعم بعد</p>
                    <p className="mt-1 text-xs">عندما يراسلك أي عميل ستظهر محادثته هنا للرد الفوري.</p>
                  </div>
                ) : (
                  threads.map((thread) => {
                    const lastMsg = thread.messages[thread.messages.length - 1];
                    const isSelected = thread.threadId === selectedThreadId;
                    return (
                      <button
                        key={thread.threadId}
                        type="button"
                        onClick={() => setSelectedThreadId(thread.threadId)}
                        className={`flex w-full items-center gap-3 border-b border-[#34D399]/10 px-4 py-3.5 text-right transition-colors ${
                          isSelected ? 'bg-[#072A1E]/75' : 'hover:bg-white/5'
                        }`}
                      >
                        {thread.customerAvatar ? (
                          <img
                            src={thread.customerAvatar}
                            alt={thread.customerName}
                            className="h-10 w-10 shrink-0 rounded-full border border-[#34D399]/40 object-cover"
                          />
                        ) : (
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#34D399]/35 bg-[#072A1E] text-sm font-bold text-[#34D399]">
                            {thread.customerName.slice(0, 1)}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-bold text-white">
                              {thread.customerName}
                            </span>
                            {thread.unreadByOwner > 0 && (
                              <span className="rounded-full bg-[#34D399] px-1.5 py-0.5 text-[10px] font-bold text-[#040706] tabular-nums">
                                {thread.unreadByOwner}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-slate-400">
                            {lastMsg?.text || 'بدء محادثة جديدة'}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* منطقة المحادثة والرد */}
              <div
                className={`flex h-full flex-col overflow-hidden md:col-span-8 ${
                  activeThread ? 'flex' : 'hidden md:flex'
                }`}
              >
                {activeThread ? (
                  <>
                    <div className="flex items-center justify-between border-b border-[#34D399]/15 bg-[#040706]/50 px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setSelectedThreadId(null)}
                          className="rounded-lg border border-white/15 px-2.5 py-1 text-xs text-slate-200 md:hidden"
                        >
                          رجوع
                        </button>
                        <span className="text-sm font-bold text-white">
                          {activeThread.customerName}
                        </span>
                        {activeThread.customerEmail && (
                          <span className="hidden text-xs text-slate-400 sm:inline">
                            ({activeThread.customerEmail})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex-1 space-y-3 overflow-y-auto p-4">
                      {activeThread.messages.map((msg) => {
                        const isOwnerMsg = msg.senderRole === 'owner';
                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${isOwnerMsg ? 'items-start' : 'items-end'}`}
                          >
                            <span className="mb-1 text-[10px] text-slate-400">
                              {isOwnerMsg ? 'ردك (المالك)' : activeThread.customerName}
                            </span>
                            <div
                              className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                                isOwnerMsg
                                  ? 'rounded-tr-sm bg-[#34D399] font-medium text-[#040706]'
                                  : 'rounded-tl-sm border border-white/15 bg-[#040706]/80 text-white'
                              }`}
                            >
                              {msg.text}
                            </div>
                          </div>
                        );
                      })}
                      <div ref={bottomRef} />
                    </div>

                    <form
                      onSubmit={handleSendReply}
                      className="flex items-center gap-2 border-t border-[#34D399]/15 bg-[#040706]/70 p-3"
                    >
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={`اكتب ردك لـ ${activeThread.customerName}...`}
                        className="min-h-[44px] flex-1 rounded-xl border border-[#34D399]/25 bg-white/5 px-4 text-xs text-white placeholder-slate-400 focus:border-[#34D399] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={sendingReply || !replyText.trim()}
                        className="btn-cyan-gradient flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>إرسال الرد</span>
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center text-slate-400">
                    <Headphones className="mb-2 h-8 w-8 text-[#34D399]/60" />
                    <p className="text-sm text-slate-300">اختر محادثة عميل لعرض الرسائل والرد عليها.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
