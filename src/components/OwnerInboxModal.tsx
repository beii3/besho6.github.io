import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Headphones,
  ImagePlus,
  MapPin,
  MessageSquare,
  Package,
  Pencil,
  Phone,
  Printer,
  Send,
  Star,
  Trash2,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import type {
  AuthUser,
  OrderStatus,
  Product,
  ProductReview,
  StoreOrder,
  SupportThread,
} from '../types';
import { FORMAT_PRICE } from '../data/products';
import {
  compressChatImageFile,
  markSupportThreadRead,
  sendSupportMessage,
  updateAdminOrderStatus,
} from '../lib/orderSupportService';

interface OwnerInboxModalProps {
  open: boolean;
  isAdmin: boolean;
  user: AuthUser;
  supportPhone: string;
  orders: StoreOrder[];
  threads: SupportThread[];
  products?: Product[];
  reviews?: ProductReview[];
  onClose: () => void;
  onOrdersChange: (next: StoreOrder[]) => void;
  onThreadsChange: (next: SupportThread[]) => void;
  onUpdateSupportPhone: (nextPhone: string) => Promise<string | null> | void;
  onPrintInvoice?: (order: StoreOrder) => void;
}

const STATUS_OPTIONS: { value: OrderStatus; label: string; style: string }[] = [
  { value: 'new', label: 'طلب جديد', style: 'border-[#F5C953]/50 bg-[#F5C953]/15 text-[#F5C953]' },
  { value: 'confirmed', label: 'تم التأكيد', style: 'border-sky-400/50 bg-sky-500/15 text-sky-300' },
  { value: 'shipped', label: 'جاري الشحن', style: 'border-brand-secondary/50 bg-brand-secondary/15 text-brand-accent' },
  { value: 'delivered', label: 'تم التسليم', style: 'border-brand-accent/50 bg-brand-accent/15 text-brand-accent' },
  { value: 'cancelled', label: 'ملغي', style: 'border-red-400/50 bg-red-500/15 text-red-300' },
];

export const OwnerInboxModal: React.FC<OwnerInboxModalProps> = ({
  open,
  isAdmin,
  user,
  supportPhone,
  orders,
  threads,
  products = [],
  reviews = [],
  onClose,
  onOrdersChange,
  onThreadsChange,
  onUpdateSupportPhone,
  onPrintInvoice,
}) => {
  const [tab, setTab] = useState<'orders' | 'support' | 'analytics'>('orders');
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyImage, setReplyImage] = useState<string | null>(null);
  const [processingReplyImg, setProcessingReplyImg] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [zoomedChatImg, setZoomedChatImg] = useState<string | null>(null);
  const [sendingReply, setSendingReply] = useState(false);
  const [editingPhone, setEditingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState(supportPhone);
  const [savingPhone, setSavingPhone] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setPhoneInput(supportPhone);
      setEditingPhone(false);
      setPhoneError(null);
      setReplyImage(null);
      setReplyError(null);
      setZoomedChatImg(null);
    }
  }, [open, supportPhone]);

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

  const activeOrders = orders.filter((o) => o.status !== 'cancelled');
  const deliveredOrders = orders.filter((o) => o.status === 'delivered');
  const totalSalesRevenue = activeOrders.reduce((sum, o) => sum + o.total, 0);
  const deliveredRevenue = deliveredOrders.reduce((sum, o) => sum + o.total, 0);
  const avgOrderValue = activeOrders.length > 0 ? Math.round(totalSalesRevenue / activeOrders.length) : 0;
  const totalUnitsSold = activeOrders.reduce(
    (sum, o) => sum + o.items.reduce((itemSum, item) => itemSum + item.quantity, 0),
    0
  );
  const avgStoreRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : '—';

  const productSalesMap = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const order of activeOrders) {
    for (const item of order.items) {
      const prev = productSalesMap.get(item.productId) ?? { name: item.name, qty: 0, revenue: 0 };
      productSalesMap.set(item.productId, {
        name: item.name || prev.name,
        qty: prev.qty + item.quantity,
        revenue: prev.revenue + item.price * item.quantity,
      });
    }
  }
  const topSellingProducts = Array.from(productSalesMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);
  const maxTopRevenue = topSellingProducts[0]?.revenue || 1;

  const reviewByProduct = new Map<string, { sum: number; count: number }>();
  for (const rev of reviews) {
    const prev = reviewByProduct.get(rev.productId) ?? { sum: 0, count: 0 };
    reviewByProduct.set(rev.productId, { sum: prev.sum + rev.rating, count: prev.count + 1 });
  }
  const topRatedProducts = Array.from(reviewByProduct.entries())
    .map(([productId, stats]) => {
      const prod = products.find((p) => p.id === productId);
      return {
        productId,
        name: prod?.name || productId,
        avg: Number((stats.sum / stats.count).toFixed(1)),
        count: stats.count,
      };
    })
    .sort((a, b) => b.avg - a.avg || b.count - a.count)
    .slice(0, 5);

  const governorateBreakdown = Array.from(
    activeOrders.reduce((map, o) => {
      const label = o.governorate || 'غير محددة';
      const prev = map.get(label) ?? { label, count: 0, revenue: 0 };
      map.set(label, { label, count: prev.count + 1, revenue: prev.revenue + o.total });
      return map;
    }, new Map<string, { label: string; count: number; revenue: number }>())
  )
    .map(([, val]) => val)
    .sort((a, b) => b.count - a.count);

  const handleStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    onOrdersChange(
      orders.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
    );
    await updateAdminOrderStatus(user, orderId, nextStatus);
  };

  const handlePickReplyImage = async (file: File | undefined | null) => {
    if (!file) return;
    setReplyError(null);
    setProcessingReplyImg(true);
    try {
      const compressed = await compressChatImageFile(file);
      setReplyImage(compressed);
    } catch (err) {
      setReplyError(err instanceof Error ? err.message : 'تعذر تجهيز الصورة.');
    } finally {
      setProcessingReplyImg(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || (!replyText.trim() && !replyImage) || sendingReply || processingReplyImg) return;
    const clean = replyText.trim();
    const attachedImg = replyImage;
    setReplyText('');
    setReplyImage(null);
    setReplyError(null);
    setSendingReply(true);
    try {
      const res = await sendSupportMessage({
        user,
        threadId: activeThread.threadId,
        senderRole: 'owner',
        text: clean,
        ...(attachedImg ? { imageUrl: attachedImg } : {}),
      });
      if (res.error) {
        setReplyText(clean);
        setReplyImage(attachedImg);
        setReplyError(res.error);
      } else if (res.thread) {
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
        <div className="border-b border-brand-accent/20 bg-brand-bg/85 px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-slate-200 hover:border-brand-accent hover:text-brand-accent"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                <span>رجوع</span>
              </button>
              <div>
                <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                  إدارة الطلبات وشات الدعم
                </h2>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                  {supportPhone ? (
                    <>
                      <span>رقم الدعم المعروض للعملاء:</span>
                      <span dir="ltr" className="font-bold text-brand-accent">
                        {supportPhone}
                      </span>
                    </>
                  ) : (
                    <span>رقم الدعم مخفي حالياً عن العملاء</span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setPhoneInput(supportPhone);
                      setPhoneError(null);
                      setEditingPhone((prev) => !prev);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-brand-accent/35 bg-brand-surface/60 px-2 py-0.5 text-[11px] font-bold text-brand-accent hover:border-brand-accent"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>{supportPhone ? 'تغيير / إزالة' : 'إضافة رقم دعم'}</span>
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:border-brand-accent"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {editingPhone && (
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-brand-accent/25 bg-white/5 p-3">
              <input
                type="tel"
                dir="ltr"
                maxLength={24}
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="01204488608"
                className="min-h-[38px] min-w-[170px] flex-1 rounded-xl border border-brand-accent/30 bg-brand-bg/70 px-3 text-left text-xs text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
              />
              <button
                type="button"
                disabled={savingPhone || !phoneInput.trim()}
                onClick={async () => {
                  const cleaned = phoneInput.trim();
                  if (cleaned.length < 4) {
                    setPhoneError('يرجى كتابة رقم دعم صحيح أو الضغط على إزالة الرقم.');
                    return;
                  }
                  setPhoneError(null);
                  setSavingPhone(true);
                  try {
                    const err = await onUpdateSupportPhone(cleaned);
                    if (err) {
                      setPhoneError(err);
                    } else {
                      setEditingPhone(false);
                    }
                  } finally {
                    setSavingPhone(false);
                  }
                }}
                className="btn-cyan-gradient min-h-[38px] rounded-xl px-4 text-xs disabled:opacity-50"
              >
                {savingPhone ? 'جاري الحفظ...' : 'حفظ الرقم'}
              </button>
              {supportPhone && (
                <button
                  type="button"
                  disabled={savingPhone}
                  onClick={async () => {
                    setPhoneError(null);
                    setSavingPhone(true);
                    try {
                      const err = await onUpdateSupportPhone('');
                      if (err) {
                        setPhoneError(err);
                      } else {
                        setPhoneInput('');
                        setEditingPhone(false);
                      }
                    } finally {
                      setSavingPhone(false);
                    }
                  }}
                  className="flex min-h-[38px] items-center gap-1 rounded-xl border border-red-400/40 bg-red-500/15 px-3 text-xs font-bold text-red-200 hover:bg-red-500/25 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>إزالة الرقم</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingPhone(false)}
                className="min-h-[38px] rounded-xl border border-white/15 px-3 text-xs text-slate-300 hover:text-white"
              >
                إلغاء
              </button>
              {phoneError && (
                <p className="w-full text-[11px] text-red-300">{phoneError}</p>
              )}
            </div>
          )}
        </div>

        {/* التبويبات */}
        <div className="flex flex-wrap gap-2 border-b border-brand-accent/15 bg-brand-bg/55 px-5 py-3">
          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'orders'
                ? 'bg-brand-accent text-brand-bg'
                : 'border border-white/15 text-slate-200 hover:border-brand-accent/40'
            }`}
          >
            <Package className="h-4 w-4" />
            <span>الطلبات الواردة ({orders.length})</span>
            {newOrdersCount > 0 && (
              <span className="rounded-full bg-brand-bg px-2 py-0.5 text-[10px] text-[#F5C953] tabular-nums">
                {newOrdersCount} جديد
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('support')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'support'
                ? 'bg-brand-accent text-brand-bg'
                : 'border border-white/15 text-slate-200 hover:border-brand-accent/40'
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

          <button
            type="button"
            onClick={() => setTab('analytics')}
            className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'analytics'
                ? 'bg-brand-accent text-brand-bg'
                : 'border border-white/15 text-slate-200 hover:border-brand-accent/40'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span>إحصائيات المبيعات</span>
          </button>
        </div>

        {/* المحتوى */}
        <div className="flex-1 overflow-hidden">
          {tab === 'orders' ? (
            <div className="h-full space-y-4 overflow-y-auto p-5">
              {orders.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-slate-300">
                  <Package className="mb-3 h-10 w-10 text-brand-accent/70" />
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
                      className="rounded-2xl border border-brand-accent/20 bg-brand-bg/65 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand-accent/10 pb-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-bold text-brand-accent tabular-nums">
                            #{order.orderNumber}
                          </span>
                          <span className="text-xs text-slate-400">
                            {new Date(order.createdAt).toLocaleString('ar-EG')}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {onPrintInvoice && (
                            <button
                              type="button"
                              onClick={() => onPrintInvoice(order)}
                              className="flex min-h-[34px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-brand-accent hover:text-brand-accent"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              <span>فاتورة</span>
                            </button>
                          )}
                          <select
                            value={order.status}
                            onChange={(e) =>
                              handleStatusChange(order.id, e.target.value as OrderStatus)
                            }
                            aria-label={`تغيير حالة الطلب ${order.orderNumber}`}
                            className={`rounded-xl border px-3 py-1.5 text-xs font-bold focus:outline-none ${statusMeta.style}`}
                          >
                            {STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value} className="bg-brand-bg text-white">
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="space-y-1.5 text-xs text-slate-200">
                          <p className="flex items-center gap-2">
                            <User className="h-3.5 w-3.5 text-brand-accent" />
                            <span className="font-bold text-white">{order.customerName}</span>
                          </p>
                          <p className="flex items-center gap-2">
                            <Phone className="h-3.5 w-3.5 text-brand-accent" />
                            <a
                              href={`tel:${order.phone}`}
                              dir="ltr"
                              className="font-bold text-brand-accent hover:underline"
                            >
                              {order.phone}
                            </a>
                          </p>
                          <p className="flex items-start gap-2 text-slate-300">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-accent" />
                            <span>
                              {order.governorate ? `${order.governorate} · ` : ''}
                              {order.address}
                            </span>
                          </p>
                          {order.estimatedDelivery && (
                            <p className="text-[11px] text-[#F5C953]">
                              التوصيل المتوقع: {order.estimatedDelivery}
                            </p>
                          )}
                          {order.notes && (
                            <p className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-200">
                              ملاحظات العميل: {order.notes}
                            </p>
                          )}
                        </div>

                        <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs">
                          <div className="space-y-1.5">
                            {order.items.map((item, idx) => (
                              <div key={`${item.productId}-${idx}`} className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <span className="block truncate text-slate-200">
                                    {item.name} × {item.quantity}
                                  </span>
                                  {(item.selectedSize || item.selectedColor) && (
                                    <span className="block text-[10px] text-brand-accent">
                                      {[item.selectedSize, item.selectedColor].filter(Boolean).join(' · ')}
                                    </span>
                                  )}
                                </div>
                                <span className="shrink-0 font-bold text-brand-accent tabular-nums">
                                  {FORMAT_PRICE(item.price * item.quantity)}
                                </span>
                              </div>
                            ))}
                          </div>
                          {order.couponCode && order.discountAmount ? (
                            <div className="mt-2 flex items-center justify-between text-[11px] text-brand-accent">
                              <span>كوبون ({order.couponCode})</span>
                              <span className="tabular-nums">-{FORMAT_PRICE(order.discountAmount)}</span>
                            </div>
                          ) : null}
                          <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2 font-bold text-white">
                            <span>الإجمالي شامل الشحن</span>
                            <span className="text-brand-accent tabular-nums">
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
          ) : tab === 'analytics' ? (
            <div className="h-full space-y-5 overflow-y-auto p-5">
              {/* بطاقات المؤشرات الرئيسية */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-brand-accent/25 bg-brand-bg/65 p-4">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>إجمالي المبيعات النشطة</span>
                    <TrendingUp className="h-4 w-4 text-brand-accent" />
                  </div>
                  <p className="mt-2 font-display text-xl font-bold text-brand-accent tabular-nums">
                    {FORMAT_PRICE(totalSalesRevenue)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                    من {activeOrders.length} طلب ({totalUnitsSold} قطعة)
                  </p>
                </div>

                <div className="rounded-2xl border border-brand-accent/25 bg-brand-bg/65 p-4">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>الطلبات المسلمة فعلياً</span>
                    <Package className="h-4 w-4 text-brand-accent" />
                  </div>
                  <p className="mt-2 font-display text-xl font-bold text-white tabular-nums">
                    {FORMAT_PRICE(deliveredRevenue)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                    {deliveredOrders.length} طلب تم تسليمه
                  </p>
                </div>

                <div className="rounded-2xl border border-brand-accent/25 bg-brand-bg/65 p-4">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>متوسط قيمة الطلب</span>
                    <BarChart3 className="h-4 w-4 text-[#F5C953]" />
                  </div>
                  <p className="mt-2 font-display text-xl font-bold text-[#F5C953] tabular-nums">
                    {FORMAT_PRICE(avgOrderValue)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                    إجمالي الكتالوج: {products.length} منتج
                  </p>
                </div>

                <div className="rounded-2xl border border-brand-accent/25 bg-brand-bg/65 p-4">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>تقييم المتجر العام</span>
                    <Star className="h-4 w-4 fill-current text-[#F5C953]" />
                  </div>
                  <p className="mt-2 font-display text-xl font-bold text-white tabular-nums">
                    {avgStoreRating} / 5
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                    بناءً على {reviews.length} تقييم عملاء
                  </p>
                </div>
              </div>

              {/* توزيع حالات الطلبات + الشحن حسب المحافظات */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-brand-accent/20 bg-brand-bg/65 p-4">
                  <h3 className="mb-3 font-display text-base font-bold text-white">
                    توزيع حالات الطلبات
                  </h3>
                  <div className="space-y-2.5">
                    {STATUS_OPTIONS.map((opt) => {
                      const count = orders.filter((o) => o.status === opt.value).length;
                      const pct = orders.length > 0 ? Math.round((count / orders.length) * 100) : 0;
                      return (
                        <div key={opt.value} className="space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="text-slate-200">{opt.label}</span>
                            <span className="font-bold text-brand-accent tabular-nums">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-brand-accent transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl border border-brand-accent/20 bg-brand-bg/65 p-4">
                  <h3 className="mb-3 font-display text-base font-bold text-white">
                    الطلبات حسب المحافظة
                  </h3>
                  {governorateBreakdown.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-400">
                      لا توجد طلبات مسجلة بعد لعرض توزيع المحافظات.
                    </p>
                  ) : (
                    <div className="space-y-2.5 text-xs">
                      {governorateBreakdown.map((g) => (
                        <div
                          key={g.label}
                          className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2"
                        >
                          <span className="font-medium text-slate-200">{g.label}</span>
                          <div className="flex items-center gap-3 tabular-nums">
                            <span className="text-slate-400">{g.count} طلب</span>
                            <span className="font-bold text-brand-accent">{FORMAT_PRICE(g.revenue)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* الأكثر مبيعاً + الأعلى تقييماً */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-brand-accent/20 bg-brand-bg/65 p-4">
                  <h3 className="mb-3 font-display text-base font-bold text-white">
                    المنتجات الأكثر مبيعاً
                  </h3>
                  {topSellingProducts.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      ستظهر هنا المنتجات الأكثر مبيعاً مع أول طلبات المتجر.
                    </p>
                  ) : (
                    <div className="space-y-3 text-xs">
                      {topSellingProducts.map((item) => {
                        const pct = Math.max(8, Math.round((item.revenue / maxTopRevenue) * 100));
                        return (
                          <div key={item.name} className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-bold text-white">{item.name}</span>
                              <span className="shrink-0 text-brand-accent tabular-nums">
                                {item.qty} مبيعة · {FORMAT_PRICE(item.revenue)}
                              </span>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                              <div
                                className="h-full rounded-full bg-brand-accent"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-brand-accent/20 bg-brand-bg/65 p-4">
                  <h3 className="mb-3 font-display text-base font-bold text-white">
                    المنتجات الأعلى تقييماً
                  </h3>
                  {topRatedProducts.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      لا توجد تقييمات مضافة بعد.
                    </p>
                  ) : (
                    <div className="space-y-2.5 text-xs">
                      {topRatedProducts.map((item) => (
                        <div
                          key={item.productId}
                          className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2"
                        >
                          <span className="truncate font-medium text-white">{item.name}</span>
                          <span className="inline-flex shrink-0 items-center gap-1 font-bold text-[#F5C953] tabular-nums">
                            <Star className="h-3.5 w-3.5 fill-current" />
                            {item.avg} ({item.count})
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid h-full grid-cols-1 md:grid-cols-12">
              {/* قائمة المحادثات */}
              <div
                className={`border-b border-brand-accent/15 overflow-y-auto md:col-span-4 md:border-b-0 md:border-l ${
                  activeThread ? 'hidden md:block' : 'block'
                }`}
              >
                {threads.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center text-slate-400">
                    <MessageSquare className="mb-2 h-8 w-8 text-brand-accent/60" />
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
                        className={`flex w-full items-center gap-3 border-b border-brand-accent/10 px-4 py-3.5 text-right transition-colors ${
                          isSelected ? 'bg-brand-surface/75' : 'hover:bg-white/5'
                        }`}
                      >
                        {thread.customerAvatar ? (
                          <img
                            src={thread.customerAvatar}
                            alt={thread.customerName}
                            className="h-10 w-10 shrink-0 rounded-full border border-brand-accent/40 object-cover"
                          />
                        ) : (
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-brand-accent/35 bg-brand-surface text-sm font-bold text-brand-accent">
                            {thread.customerName.slice(0, 1)}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-bold text-white">
                              {thread.customerName}
                            </span>
                            {thread.unreadByOwner > 0 && (
                              <span className="rounded-full bg-brand-accent px-1.5 py-0.5 text-[10px] font-bold text-brand-bg tabular-nums">
                                {thread.unreadByOwner}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-slate-400">
                            {lastMsg?.text || (lastMsg?.imageUrl ? '📷 صورة مرفقة' : 'بدء محادثة جديدة')}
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
                    <div className="flex items-center justify-between border-b border-brand-accent/15 bg-brand-bg/50 px-4 py-3">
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
                              className={`max-w-[80%] space-y-2 rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                                isOwnerMsg
                                  ? 'rounded-tr-sm bg-brand-accent font-medium text-brand-bg'
                                  : 'rounded-tl-sm border border-white/15 bg-brand-bg/80 text-white'
                              }`}
                            >
                              {msg.imageUrl && (
                                <button
                                  type="button"
                                  onClick={() => setZoomedChatImg(msg.imageUrl!)}
                                  className="block overflow-hidden rounded-xl border border-black/15"
                                >
                                  <img
                                    src={msg.imageUrl}
                                    alt="صورة مرفقة في المحادثة"
                                    className="max-h-52 w-full object-cover transition-transform hover:scale-105"
                                  />
                                </button>
                              )}
                              {msg.text && <p className="whitespace-pre-wrap">{msg.text}</p>}
                            </div>
                          </div>
                        );
                      })}
                      <div ref={bottomRef} />
                    </div>

                    {replyError && (
                      <p className="border-t border-red-400/20 bg-red-500/15 px-4 py-2 text-xs text-red-200">
                        {replyError}
                      </p>
                    )}

                    {replyImage && (
                      <div className="flex items-center justify-between gap-2 border-t border-brand-accent/15 bg-brand-surface/55 px-3 py-2">
                        <div className="flex items-center gap-2">
                          <img
                            src={replyImage}
                            alt="معاينة الصورة المرفقة"
                            className="h-12 w-12 rounded-lg border border-brand-accent/40 object-cover"
                          />
                          <span className="text-[11px] font-medium text-brand-accent">
                            صورة جاهزة للإرسال للعميل
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReplyImage(null)}
                          aria-label="إلغاء الصورة"
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-slate-300 hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    <form
                      onSubmit={handleSendReply}
                      className="flex items-center gap-2 border-t border-brand-accent/15 bg-brand-bg/70 p-3"
                    >
                      <label
                        title="إرفاق صورة للعميل"
                        className={`flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl border border-brand-accent/30 bg-white/5 text-brand-accent transition-colors hover:border-brand-accent ${
                          processingReplyImg ? 'opacity-50' : ''
                        }`}
                      >
                        <ImagePlus className="h-4 w-4" />
                        <input
                          type="file"
                          accept="image/*"
                          disabled={processingReplyImg || sendingReply}
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            void handlePickReplyImage(file);
                            e.currentTarget.value = '';
                          }}
                        />
                      </label>
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        onPaste={(e) => {
                          const items = e.clipboardData?.items;
                          if (!items) return;
                          for (const item of items) {
                            if (item.type.startsWith('image/')) {
                              e.preventDefault();
                              void handlePickReplyImage(item.getAsFile());
                              break;
                            }
                          }
                        }}
                        placeholder={`اكتب ردك أو الصق صورة لـ ${activeThread.customerName}...`}
                        className="min-h-[44px] flex-1 rounded-xl border border-brand-accent/25 bg-white/5 px-4 text-xs text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={
                          sendingReply ||
                          processingReplyImg ||
                          (!replyText.trim() && !replyImage)
                        }
                        className="btn-cyan-gradient flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>إرسال الرد</span>
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center text-slate-400">
                    <Headphones className="mb-2 h-8 w-8 text-brand-accent/60" />
                    <p className="text-sm text-slate-300">اختر محادثة عميل لعرض الرسائل والرد عليها.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {zoomedChatImg && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
          onClick={() => setZoomedChatImg(null)}
        >
          <button
            type="button"
            onClick={() => setZoomedChatImg(null)}
            aria-label="إغلاق الصورة"
            className="absolute left-4 top-4 flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-black/60 text-white hover:border-brand-accent"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={zoomedChatImg}
            alt="عرض الصورة بالحجم الكامل"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
