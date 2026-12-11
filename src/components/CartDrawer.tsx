import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Minus,
  Package,
  Phone,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { AuthUser, CartItem, Product, PromoCoupon, StoreOrder } from '../types';
import { FORMAT_PRICE, PRODUCTS } from '../data/products';
import {
  DEFAULT_STORE_COUPONS,
  evaluateCouponDiscount,
  FREE_SHIPPING_THRESHOLD,
  GOVERNORATE_SHIPPING_RATES,
  resolveShippingByGovernorate,
  submitStoreOrder,
  SUPPORT_PHONE,
} from '../lib/orderSupportService';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  products?: Product[];
  coupons?: PromoCoupon[];
  user: AuthUser | null;
  supportPhone?: string;
  isSyncedToAccount: boolean;
  onClose: () => void;
  onOpenMyOrders?: () => void;
  onOrderCreated?: (order: StoreOrder) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onClearCart: () => Promise<void>;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  products = PRODUCTS,
  coupons = DEFAULT_STORE_COUPONS,
  user,
  supportPhone = SUPPORT_PHONE,
  isSyncedToAccount,
  onClose,
  onOpenMyOrders,
  onOrderCreated,
  onUpdateQuantity,
  onClearCart,
}) => {
  const [checkoutStep, setCheckoutStep] = useState<'cart' | 'shipping' | 'done'>('cart');
  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState('');
  const [governorateId, setGovernorateId] = useState(GOVERNORATE_SHIPPING_RATES[0].id);
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [lastEta, setLastEta] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (open && user?.fullName && !customerName) {
      setCustomerName(user.fullName);
    }
  }, [open, user?.fullName, customerName]);

  if (!open) return null;

  const detailedItems = items
    .map((item) => {
      const product =
        products.find((p) => p.id === item.productId) ??
        PRODUCTS.find((p) => p.id === item.productId);
      return product ? { ...item, product } : null;
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const subtotal = detailedItems.reduce(
    (sum, entry) => sum + entry.product.price * entry.quantity,
    0
  );
  const couponEval = appliedCouponCode
    ? evaluateCouponDiscount(subtotal, appliedCouponCode, coupons)
    : { coupon: null, discountAmount: 0, error: null };
  const discountAmount = couponEval.discountAmount;
  const activeCoupon = couponEval.coupon;
  const netSubtotal = Math.max(0, subtotal - discountAmount);
  const { governorate: selectedGov, cost: shippingCost } = resolveShippingByGovernorate(
    governorateId,
    netSubtotal
  );
  const total = netSubtotal + shippingCost;
  const activeCouponsList = coupons.filter((c) => c.active);

  const handleApplyCoupon = (codeToApply?: string) => {
    const candidate = (codeToApply ?? couponInput).trim().toUpperCase();
    const res = evaluateCouponDiscount(subtotal, candidate, coupons);
    if (res.error || !res.coupon) {
      setCouponError(res.error || 'كود الخصم غير صالح.');
      return;
    }
    setCouponError(null);
    setCouponInput(res.coupon.code);
    setAppliedCouponCode(res.coupon.code);
  };

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await submitStoreOrder({
        user,
        customerName,
        phone,
        address,
        governorateId,
        notes,
        couponCode: activeCoupon ? activeCoupon.code : undefined,
        items: detailedItems.map((entry) => ({
          productId: entry.product.id,
          name: entry.product.name,
          price: entry.product.price,
          quantity: entry.quantity,
          ...(entry.selectedSize ? { selectedSize: entry.selectedSize } : {}),
          ...(entry.selectedColor ? { selectedColor: entry.selectedColor } : {}),
        })),
      });
      if (res.error || !res.order) {
        setSubmitError(res.error || 'تعذر إرسال الطلب.');
        return;
      }
      setOrderNumber(res.order.orderNumber);
      setLastEta(res.order.estimatedDelivery || selectedGov.eta);
      setNotes('');
      setAppliedCouponCode('');
      setCouponInput('');
      setCouponError(null);
      onOrderCreated?.(res.order);
      await onClearCart();
      setCheckoutStep('done');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setSubmitError(null);
    setCheckoutStep('cart');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="عربة التسوق"
        className="flex h-full w-full max-w-md flex-col border-r border-brand-accent/25 bg-brand-bg/95 shadow-2xl"
      >
        {/* رأس السلة */}
        <div className="flex items-center justify-between border-b border-brand-accent/20 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-brand-accent" />
            <h2 className="font-display text-xl font-bold text-white">عربة التسوق</h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="إغلاق عربة التسوق"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:border-brand-accent/50 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* المحتوى */}
        <div className="flex-1 overflow-y-auto p-5">
          {checkoutStep === 'done' ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-brand-accent/45 bg-brand-accent/15">
                <CheckCircle2 className="h-8 w-8 text-brand-accent" />
              </div>
              <h3 className="font-display text-2xl font-bold text-white">
                تم إرسال طلبك بنجاح
              </h3>
              <p className="mt-2 text-sm text-slate-300">
                رقم الطلب الخاص بك:{' '}
                <span className="font-bold text-brand-accent tabular-nums">{orderNumber}</span>
              </p>
              {lastEta && (
                <p className="mt-1 text-xs font-bold text-[#F5C953]">
                  مدة التوصيل المتوقعة: {lastEta}
                </p>
              )}
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                تم تسجيل الطلب في لوحة المتجر وسيتواصل معك فريق خدمة العملاء لتأكيد التوصيل. الدفع عند الاستلام متاح.
              </p>
              {supportPhone && (
                <a
                  href={`tel:${supportPhone}`}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl border border-brand-accent/35 bg-brand-surface/55 px-4 py-2 text-xs font-bold text-brand-accent hover:border-brand-accent"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span dir="ltr">رقم الدعم المباشر: {supportPhone}</span>
                </a>
              )}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                {onOpenMyOrders && (
                  <button
                    type="button"
                    onClick={() => {
                      resetAndClose();
                      onOpenMyOrders();
                    }}
                    className="flex min-h-[46px] items-center gap-2 rounded-xl border border-brand-accent/45 bg-brand-surface/70 px-5 py-2.5 text-sm font-bold text-brand-accent hover:border-brand-accent"
                  >
                    <Package className="h-4 w-4" />
                    <span>متابعة طلباتي</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="btn-cyan-gradient min-h-[46px] rounded-xl px-6 py-2.5 text-sm"
                >
                  متابعة التسوق
                </button>
              </div>
            </div>
          ) : detailedItems.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-brand-accent/25 bg-brand-surface/30">
                <ShoppingBag className="h-8 w-8 text-brand-accent" />
              </div>
              <p className="font-display text-xl font-semibold text-white">
                عربة التسوق فارغة حالياً
              </p>
              <p className="mt-2 text-sm text-slate-400">
                أضف المنتجات المفضلة لديك لتبدأ طلبك بسهولة.
              </p>
              <button
                type="button"
                onClick={resetAndClose}
                className="btn-cyan-gradient mt-6 min-h-[44px] rounded-xl px-6 py-2.5 text-sm"
              >
                استكشف المنتجات
              </button>
            </div>
          ) : checkoutStep === 'shipping' ? (
            <form id="checkout-form" onSubmit={handleConfirmOrder} className="space-y-4">
              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-2xl border border-red-400/40 bg-red-500/15 p-3 text-xs text-red-200"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="rounded-2xl border border-brand-accent/20 bg-brand-surface/25 p-4 text-sm text-slate-200">
                <div className="flex items-center justify-between">
                  <span>إجمالي الطلب المستحق:</span>
                  <span className="font-bold text-brand-accent tabular-nums">
                    {FORMAT_PRICE(total)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  الدفع عند الاستلام بعد المعاينة الكاملة للمنتج
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-200">
                  الاسم الكامل
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="الاسم ثلاثي"
                  className="min-h-[44px] w-full rounded-xl border border-brand-accent/25 bg-white/5 px-4 text-sm text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-200">
                  رقم الموبايل
                </label>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="010xxxxxxxx"
                  className="min-h-[44px] w-full rounded-xl border border-brand-accent/25 bg-white/5 px-4 text-left text-sm text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-200">
                  المحافظة / منطقة الشحن
                </label>
                <select
                  value={governorateId}
                  onChange={(e) => setGovernorateId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-brand-accent/25 bg-brand-bg px-3 text-sm text-white focus:border-brand-accent focus:outline-none"
                >
                  {GOVERNORATE_SHIPPING_RATES.map((gov) => (
                    <option key={gov.id} value={gov.id}>
                      {gov.label} —{' '}
                      {netSubtotal >= FREE_SHIPPING_THRESHOLD ? 'مجاني' : FORMAT_PRICE(gov.cost)} ({gov.eta})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-200">
                  عنوان التوصيل بالتفصيل
                </label>
                <textarea
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="المركز / الحي، الشارع، رقم العقار"
                  className="w-full rounded-xl border border-brand-accent/25 bg-white/5 p-3 text-sm text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-200">
                  ملاحظات الطلب أو التوصيل (اختياري)
                </label>
                <input
                  type="text"
                  maxLength={250}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثلاً: التواصل بعد الساعة 5 مساءً، تغليف إضافي..."
                  className="min-h-[42px] w-full rounded-xl border border-brand-accent/25 bg-white/5 px-4 text-xs text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                />
              </div>
            </form>
          ) : (
            <div className="space-y-3.5">
              {isSyncedToAccount && (
                <p className="text-xs text-brand-accent/90">
                  عربة التسوق محفوظة ومزامنة تلقائياً مع حسابك.
                </p>
              )}
              {detailedItems.map(({ product, quantity, selectedSize, selectedColor }) => (
                <div
                  key={product.id}
                  className="flex gap-3.5 rounded-2xl border border-brand-accent/20 bg-brand-surface/25 p-3"
                >
                  <div className="product-media-stage relative h-20 w-20 shrink-0 overflow-hidden rounded-xl">
                    <img
                      src={product.image}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="product-media-img h-full w-full object-cover"
                    />
                    <div aria-hidden="true" className="product-media-vignette pointer-events-none absolute inset-0" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="truncate text-sm font-bold text-white">
                          {product.name}
                        </h4>
                        {(selectedSize || selectedColor) && (
                          <p className="mt-0.5 truncate text-[11px] text-brand-accent">
                            {[
                              selectedSize ? `المقاس: ${selectedSize}` : '',
                              selectedColor ? `اللون: ${selectedColor}` : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onUpdateQuantity(product.id, 0)}
                        aria-label={`حذف ${product.name}`}
                        className="shrink-0 p-1 text-slate-400 transition-colors hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 rounded-lg border border-brand-accent/25 bg-brand-bg/60 p-0.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, quantity + 1)}
                          aria-label="زيادة الكمية"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-200 hover:bg-brand-accent/20 hover:text-brand-accent"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[24px] text-center text-xs font-bold text-white tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, quantity - 1)}
                          aria-label="تقليل الكمية"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-200 hover:bg-brand-accent/20 hover:text-brand-accent"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-brand-accent tabular-nums">
                        {FORMAT_PRICE(product.price * quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* التذييل وحساب الإجمالي */}
        {detailedItems.length > 0 && checkoutStep !== 'done' && (
          <div className="border-t border-brand-accent/20 bg-brand-bg/90 p-5">
            {checkoutStep === 'cart' && (
              <div className="mb-4 space-y-2 border-b border-brand-accent/15 pb-3.5">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Tag className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-brand-accent" />
                    <input
                      type="text"
                      dir="ltr"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="كود الخصم (WELCOME10)"
                      className="min-h-[38px] w-full rounded-xl border border-brand-accent/25 bg-white/5 pr-8 pl-3 text-left text-xs uppercase text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                    />
                  </div>
                  {activeCoupon ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCouponCode('');
                        setCouponInput('');
                        setCouponError(null);
                      }}
                      className="min-h-[38px] rounded-xl border border-red-400/35 px-3 text-xs font-bold text-red-300 hover:bg-red-500/15"
                    >
                      إلغاء
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleApplyCoupon()}
                      className="min-h-[38px] rounded-xl border border-brand-accent/40 bg-brand-surface/70 px-3.5 text-xs font-bold text-brand-accent hover:border-brand-accent"
                    >
                      تطبيق
                    </button>
                  )}
                </div>

                {couponError && <p className="text-[11px] text-red-300">{couponError}</p>}

                {!activeCoupon && activeCouponsList.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    <span>كوبون متاح:</span>
                    {activeCouponsList.slice(0, 2).map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => handleApplyCoupon(c.code)}
                        className="font-bold text-brand-accent underline decoration-brand-accent/50 underline-offset-2 hover:text-white"
                      >
                        {c.code} ({c.type === 'percent' ? `${c.value}%` : FORMAT_PRICE(c.value)})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between text-slate-300">
                <span>الإجمالي الفرعي</span>
                <span className="tabular-nums">{FORMAT_PRICE(subtotal)}</span>
              </div>
              {activeCoupon && discountAmount > 0 && (
                <div className="flex items-center justify-between text-brand-accent">
                  <span>خصم الكوبون ({activeCoupon.code})</span>
                  <span className="font-bold tabular-nums">-{FORMAT_PRICE(discountAmount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-slate-300">
                <span>
                  الشحن المؤمّن ({selectedGov.label} · {selectedGov.eta})
                </span>
                <span className="tabular-nums">
                  {shippingCost === 0 ? 'مجاني' : FORMAT_PRICE(shippingCost)}
                </span>
              </div>
              <div className="my-2 h-px bg-brand-accent/15" />
              <div className="flex items-center justify-between text-base font-bold text-white">
                <span>الإجمالي الكلي</span>
                <span className="text-brand-accent tabular-nums">{FORMAT_PRICE(total)}</span>
              </div>
            </div>

            {checkoutStep === 'cart' ? (
              <div className="mt-4 grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="col-span-1 flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-white/20 text-sm text-slate-200 hover:border-brand-accent/60 hover:bg-white/5"
                >
                  <ArrowRight className="h-4 w-4" />
                  <span>رجوع</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCheckoutStep('shipping')}
                  className="btn-cyan-gradient col-span-2 min-h-[48px] rounded-xl px-5 py-3 text-base"
                >
                  إتمام الطلب
                </button>
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setCheckoutStep('cart')}
                  className="col-span-1 min-h-[48px] rounded-xl border border-white/20 text-sm text-slate-200 hover:bg-white/5"
                >
                  رجوع
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="btn-cyan-gradient col-span-2 min-h-[48px] rounded-xl px-4 text-sm disabled:opacity-60"
                >
                  {submitting ? 'جاري إرسال الطلب...' : 'تأكيد الطلب الآن'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
