import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Minus,
  Phone,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import type { AuthUser, CartItem, Product } from '../types';
import { FORMAT_PRICE, PRODUCTS } from '../data/products';
import { submitStoreOrder, SUPPORT_PHONE } from '../lib/orderSupportService';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  products?: Product[];
  user: AuthUser | null;
  isSyncedToAccount: boolean;
  onClose: () => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onClearCart: () => Promise<void>;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  products = PRODUCTS,
  user,
  isSyncedToAccount,
  onClose,
  onUpdateQuantity,
  onClearCart,
}) => {
  const [checkoutStep, setCheckoutStep] = useState<'cart' | 'shipping' | 'done'>('cart');
  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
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
  const shippingCost = subtotal === 0 || subtotal >= 15000 ? 0 : 150;
  const total = subtotal + shippingCost;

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
        items: detailedItems.map((entry) => ({
          productId: entry.product.id,
          name: entry.product.name,
          price: entry.product.price,
          quantity: entry.quantity,
        })),
      });
      if (res.error || !res.order) {
        setSubmitError(res.error || 'تعذر إرسال الطلب.');
        return;
      }
      setOrderNumber(res.order.orderNumber);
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
        className="flex h-full w-full max-w-md flex-col border-r border-[#34D399]/25 bg-[#040706]/95 shadow-2xl"
      >
        {/* رأس السلة */}
        <div className="flex items-center justify-between border-b border-[#34D399]/20 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#34D399]" />
            <h2 className="font-display text-xl font-bold text-white">عربة التسوق</h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="إغلاق عربة التسوق"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:border-[#34D399]/50 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* المحتوى */}
        <div className="flex-1 overflow-y-auto p-5">
          {checkoutStep === 'done' ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-[#34D399]/45 bg-[#34D399]/15">
                <CheckCircle2 className="h-8 w-8 text-[#34D399]" />
              </div>
              <h3 className="font-display text-2xl font-bold text-white">
                تم إرسال طلبك بنجاح
              </h3>
              <p className="mt-2 text-sm text-slate-300">
                رقم الطلب الخاص بك:{' '}
                <span className="font-bold text-[#34D399] tabular-nums">{orderNumber}</span>
              </p>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                تم تسجيل الطلب في لوحة المتجر وسيتواصل معك فريق خدمة العملاء لتأكيد التوصيل. الدفع عند الاستلام متاح.
              </p>
              <a
                href={`tel:${SUPPORT_PHONE}`}
                className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#34D399]/35 bg-[#072A1E]/55 px-4 py-2 text-xs font-bold text-[#34D399] hover:border-[#34D399]"
              >
                <Phone className="h-3.5 w-3.5" />
                <span dir="ltr">رقم الدعم المباشر: {SUPPORT_PHONE}</span>
              </a>
              <button
                type="button"
                onClick={resetAndClose}
                className="btn-cyan-gradient mt-6 min-h-[46px] rounded-xl px-6 py-2.5 text-sm"
              >
                متابعة التسوق
              </button>
            </div>
          ) : detailedItems.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#34D399]/25 bg-[#072A1E]/30">
                <ShoppingBag className="h-8 w-8 text-[#34D399]" />
              </div>
              <p className="font-display text-xl font-semibold text-white">
                عربة التسوق فارغة حالياً
              </p>
              <p className="mt-2 text-sm text-slate-400">
                أضف الدراجات أو المنتجات المفضلة لديك لتبدأ طلبك بسهولة.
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

              <div className="rounded-2xl border border-[#34D399]/20 bg-[#072A1E]/25 p-4 text-sm text-slate-200">
                <div className="flex items-center justify-between">
                  <span>إجمالي الطلب المستحق:</span>
                  <span className="font-bold text-[#34D399] tabular-nums">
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
                  className="min-h-[44px] w-full rounded-xl border border-[#34D399]/25 bg-white/5 px-4 text-sm text-white placeholder-slate-400 focus:border-[#34D399] focus:outline-none"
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
                  className="min-h-[44px] w-full rounded-xl border border-[#34D399]/25 bg-white/5 px-4 text-left text-sm text-white placeholder-slate-400 focus:border-[#34D399] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-200">
                  عنوان التوصيل بالتفصيل
                </label>
                <textarea
                  required
                  rows={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="المحافظة، الحي، الشارع، رقم العقار"
                  className="w-full rounded-xl border border-[#34D399]/25 bg-white/5 p-3 text-sm text-white placeholder-slate-400 focus:border-[#34D399] focus:outline-none"
                />
              </div>
            </form>
          ) : (
            <div className="space-y-3.5">
              {isSyncedToAccount && (
                <p className="text-xs text-[#34D399]/90">
                  عربة التسوق محفوظة ومزامنة تلقائياً مع حسابك.
                </p>
              )}
              {detailedItems.map(({ product, quantity }) => (
                <div
                  key={product.id}
                  className="flex gap-3.5 rounded-2xl border border-[#34D399]/20 bg-[#072A1E]/25 p-3"
                >
                  <img
                    src={product.image}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    className="h-20 w-20 shrink-0 rounded-xl object-cover bg-[#040706]"
                  />
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="truncate text-sm font-bold text-white">
                        {product.name}
                      </h4>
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
                      <div className="flex items-center gap-1 rounded-lg border border-[#34D399]/25 bg-[#040706]/60 p-0.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, quantity + 1)}
                          aria-label="زيادة الكمية"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-200 hover:bg-[#34D399]/20 hover:text-[#34D399]"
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
                          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-200 hover:bg-[#34D399]/20 hover:text-[#34D399]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-[#34D399] tabular-nums">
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
          <div className="border-t border-[#34D399]/20 bg-[#040706]/90 p-5">
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between text-slate-300">
                <span>الإجمالي الفرعي</span>
                <span className="tabular-nums">{FORMAT_PRICE(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>الشحن المؤمّن</span>
                <span className="tabular-nums">
                  {shippingCost === 0 ? 'مجاني' : FORMAT_PRICE(shippingCost)}
                </span>
              </div>
              <div className="my-2 h-px bg-[#34D399]/15" />
              <div className="flex items-center justify-between text-base font-bold text-white">
                <span>الإجمالي الكلي</span>
                <span className="text-[#34D399] tabular-nums">{FORMAT_PRICE(total)}</span>
              </div>
            </div>

            {checkoutStep === 'cart' ? (
              <div className="mt-4 grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="col-span-1 flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-white/20 text-sm text-slate-200 hover:border-[#34D399]/60 hover:bg-white/5"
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
