import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Printer,
  RefreshCw,
  RotateCcw,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import type { AuthUser, OrderStatus, StoreOrder } from '../types';
import { FORMAT_PRICE } from '../data/products';
import { cancelMyOrder } from '../lib/orderSupportService';

interface CustomerOrdersModalProps {
  open: boolean;
  user: AuthUser | null;
  orders: StoreOrder[];
  loading: boolean;
  onClose: () => void;
  onRefresh: () => void;
  onOrderUpdated: (order: StoreOrder) => void;
  onReorder?: (order: StoreOrder) => Promise<string | null>;
  onPrintInvoice?: (order: StoreOrder) => void;
}

const ORDER_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'new', label: 'طلب جديد' },
  { key: 'confirmed', label: 'تم التأكيد' },
  { key: 'shipped', label: 'جاري الشحن' },
  { key: 'delivered', label: 'تم التسليم' },
];

function getStatusLabel(status: OrderStatus): { label: string; tone: string } {
  switch (status) {
    case 'new':
      return { label: 'طلب جديد', tone: 'text-[#F5C953]' };
    case 'confirmed':
      return { label: 'تم التأكيد', tone: 'text-sky-300' };
    case 'shipped':
      return { label: 'جاري الشحن', tone: 'text-lime-300' };
    case 'delivered':
      return { label: 'تم التسليم', tone: 'text-brand-accent' };
    case 'cancelled':
      return { label: 'ملغي', tone: 'text-red-300' };
  }
}

export const CustomerOrdersModal: React.FC<CustomerOrdersModalProps> = ({
  open,
  user,
  orders,
  loading,
  onClose,
  onRefresh,
  onOrderUpdated,
  onReorder,
  onPrintInvoice,
}) => {
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!open || !user) return null;

  const handleCancelOrder = async (orderId: string) => {
    setActionError(null);
    setCancellingId(orderId);
    try {
      const res = await cancelMyOrder(user, orderId);
      if (res.error || !res.order) {
        setActionError(res.error || 'تعذر إلغاء الطلب.');
        return;
      }
      onOrderUpdated(res.order);
      setConfirmCancelId(null);
    } finally {
      setCancellingId(null);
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
        aria-label="طلباتي ومتابعة الشحن"
        onClick={(e) => e.stopPropagation()}
        className="glass-card flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-brand-accent/20 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Package className="h-5 w-5 text-brand-accent" />
            <div>
              <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                طلباتي ومتابعة الحالة
              </h2>
              <p className="text-xs text-slate-400">
                تحديث لحظي لحالة الطلب وإمكانية الإلغاء قبل الشحن
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              aria-label="تحديث الطلبات"
              title="تحديث"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:border-brand-accent hover:text-brand-accent"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:border-brand-accent"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {actionError && (
            <div className="rounded-2xl border border-red-400/40 bg-red-500/15 p-3 text-xs text-red-200">
              {actionError}
            </div>
          )}

          {loading && orders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-slate-300">
              <div className="mb-3 h-8 w-8 animate-spin rounded-full border-2 border-brand-accent/25 border-t-brand-accent" />
              <p className="text-sm">جاري تحميل طلباتك...</p>
            </div>
          ) : orders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <Package className="mb-3 h-11 w-11 text-brand-accent/70" />
              <h3 className="font-display text-lg font-bold text-white">لا توجد طلبات حتى الآن</h3>
              <p className="mt-1.5 text-xs text-slate-400">
                أضف منتجاتك المفضلة للسلة وأكمل الطلب لتتابعه هنا خطوة بخطوة.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="btn-cyan-gradient mt-5 flex min-h-[42px] items-center gap-1.5 rounded-xl px-5 text-xs"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                <span>تصفح المنتجات</span>
              </button>
            </div>
          ) : (
            orders.map((order) => {
              const statusMeta = getStatusLabel(order.status);
              const activeStepIdx = ORDER_STEPS.findIndex((s) => s.key === order.status);
              const canCancel = order.status === 'new' || order.status === 'confirmed';

              return (
                <div
                  key={order.id}
                  className="rounded-2xl border border-brand-accent/20 bg-brand-bg/60 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-accent/10 pb-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-brand-accent tabular-nums">
                        #{order.orderNumber}
                      </span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-400">
                        {new Date(order.createdAt).toLocaleString('ar-EG')}
                      </span>
                    </div>
                    <span className={`text-xs font-bold ${statusMeta.tone}`}>
                      {statusMeta.label}
                    </span>
                  </div>

                  {/* شريط مراحل الطلب */}
                  {order.status === 'cancelled' ? (
                    <div className="mt-3 flex items-center gap-2 rounded-xl border border-red-400/25 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                      <XCircle className="h-4 w-4 shrink-0" />
                      <span>تم إلغاء هذا الطلب.</span>
                    </div>
                  ) : (
                    <div className="mt-4 grid grid-cols-4 gap-2">
                      {ORDER_STEPS.map((step, idx) => {
                        const completed = activeStepIdx >= idx;
                        return (
                          <div key={step.key} className="space-y-1.5">
                            <div
                              className={`h-1.5 rounded-full transition-colors ${
                                completed ? 'bg-brand-accent' : 'bg-white/10'
                              }`}
                            />
                            <div className="flex items-center gap-1 text-[11px]">
                              {idx === 2 ? (
                                <Truck
                                  className={`h-3 w-3 shrink-0 ${
                                    completed ? 'text-brand-accent' : 'text-slate-500'
                                  }`}
                                />
                              ) : idx === 3 ? (
                                <CheckCircle2
                                  className={`h-3 w-3 shrink-0 ${
                                    completed ? 'text-brand-accent' : 'text-slate-500'
                                  }`}
                                />
                              ) : (
                                <Clock
                                  className={`h-3 w-3 shrink-0 ${
                                    completed ? 'text-brand-accent' : 'text-slate-500'
                                  }`}
                                />
                              )}
                              <span
                                className={`truncate ${
                                  completed ? 'font-bold text-white' : 'text-slate-400'
                                }`}
                              >
                                {step.label}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* تفاصيل المنتجات والعنوان */}
                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="space-y-1.5 text-xs text-slate-300">
                      <p className="flex items-start gap-1.5">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-accent" />
                        <span>
                          {order.governorate ? `${order.governorate} · ` : ''}
                          {order.address}
                        </span>
                      </p>
                      {order.estimatedDelivery && (
                        <p className="text-[11px] text-[#F5C953]">
                          موعد التوصيل المتوقع: {order.estimatedDelivery}
                        </p>
                      )}
                      {order.notes && (
                        <p className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-200">
                          ملاحظاتك: {order.notes}
                        </p>
                      )}
                      {order.couponCode && order.discountAmount ? (
                        <p className="text-brand-accent">
                          كود خصم {order.couponCode}: -{FORMAT_PRICE(order.discountAmount)}
                        </p>
                      ) : null}
                    </div>

                    <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs">
                      <div className="space-y-1.5">
                        {order.items.map((item, idx) => (
                          <div
                            key={`${item.productId}-${idx}`}
                            className="flex items-start justify-between gap-2"
                          >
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
                      <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2 font-bold text-white">
                        <span>الإجمالي شامل الشحن</span>
                        <span className="text-brand-accent tabular-nums">
                          {FORMAT_PRICE(order.total)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-brand-accent/10 pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {onReorder && (
                        <button
                          type="button"
                          disabled={reorderingId === order.id}
                          onClick={async () => {
                            setActionError(null);
                            setReorderingId(order.id);
                            try {
                              const err = await onReorder(order);
                              if (err) setActionError(err);
                            } finally {
                              setReorderingId(null);
                            }
                          }}
                          className="flex min-h-[34px] items-center gap-1.5 rounded-xl border border-brand-accent/40 bg-brand-surface/60 px-3 text-xs font-bold text-brand-accent transition-colors hover:border-brand-accent disabled:opacity-50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>{reorderingId === order.id ? 'جاري التحميل...' : 'إعادة الطلب'}</span>
                        </button>
                      )}
                      {onPrintInvoice && (
                        <button
                          type="button"
                          onClick={() => onPrintInvoice(order)}
                          className="flex min-h-[34px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-brand-accent hover:text-brand-accent"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>طباعة الفاتورة</span>
                        </button>
                      )}
                    </div>

                    {canCancel && (
                      <div className="flex flex-wrap items-center gap-2">
                        {confirmCancelId === order.id ? (
                          <>
                            <span className="text-xs text-slate-300">تأكيد إلغاء الطلب؟</span>
                            <button
                              type="button"
                              disabled={cancellingId === order.id}
                              onClick={() => handleCancelOrder(order.id)}
                              className="min-h-[34px] rounded-xl border border-red-400/50 bg-red-500/20 px-3 text-xs font-bold text-red-200 hover:bg-red-500/30 disabled:opacity-50"
                            >
                              {cancellingId === order.id ? 'جاري الإلغاء...' : 'نعم، إلغاء الطلب'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(null)}
                              className="min-h-[34px] rounded-xl border border-white/15 px-3 text-xs text-slate-300 hover:text-white"
                            >
                              تراجع
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(order.id)}
                            className="min-h-[34px] rounded-xl border border-red-400/35 px-3 text-xs font-medium text-red-300 transition-colors hover:bg-red-500/15"
                          >
                            إلغاء الطلب
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
