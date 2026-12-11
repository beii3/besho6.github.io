import React from 'react';
import { Check, Lock, Scale, ShoppingBag, Star, Trash2, X } from 'lucide-react';
import type { Product, ProductReview } from '../types';
import { FORMAT_PRICE } from '../data/products';

interface CompareModalProps {
  open: boolean;
  isGuest?: boolean;
  products: Product[];
  reviews: ProductReview[];
  onClose: () => void;
  onRemoveProduct: (productId: string) => void;
  onClearAll: () => void;
  onRequireLogin?: () => void;
  onAddToCart: (productId: string) => void;
}

export const CompareModal: React.FC<CompareModalProps> = ({
  open,
  isGuest = false,
  products,
  reviews,
  onClose,
  onRemoveProduct,
  onClearAll,
  onRequireLogin,
  onAddToCart,
}) => {
  if (!open || products.length === 0) return null;

  const getRatingInfo = (productId: string) => {
    const list = reviews.filter((r) => r.productId === productId);
    if (list.length === 0) return null;
    const avg = list.reduce((sum, r) => sum + r.rating, 0) / list.length;
    return { avg: avg.toFixed(1), count: list.length };
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="مقارنة المنتجات"
        onClick={(e) => e.stopPropagation()}
        className="glass-card flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-brand-accent/20 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Scale className="h-5 w-5 text-brand-accent" />
            <div>
              <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                مقارنة المواصفات والأسعار ({products.length})
              </h2>
              <p className="text-xs text-slate-400">
                قارن بين المواصفات والتقييمات والأسعار لاختيار الأنسب لك
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClearAll();
                onClose();
              }}
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-slate-300 hover:border-red-400/50 hover:text-red-300"
            >
              مسح المقارنة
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

        <div className="flex-1 overflow-auto p-5">
          <div
            className="grid gap-4"
            style={{
              gridTemplateColumns: `repeat(${products.length}, minmax(220px, 1fr))`,
            }}
          >
            {products.map((product) => {
              const ratingInfo = getRatingInfo(product.id);
              const isOut = product.inStock === false;
              return (
                <div
                  key={product.id}
                  className="flex flex-col justify-between rounded-2xl border border-brand-accent/20 bg-brand-bg/60 p-4"
                >
                  <div>
                    <div className="product-media-stage relative overflow-hidden rounded-xl">
                      <img
                        src={product.image}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        className="product-media-img aspect-[4/3] w-full object-cover"
                      />
                      <div aria-hidden="true" className="product-media-vignette pointer-events-none absolute inset-0" />
                      <button
                        type="button"
                        onClick={() => onRemoveProduct(product.id)}
                        aria-label={`إزالة ${product.name} من المقارنة`}
                        className="absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-lg bg-brand-bg/80 text-slate-300 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <p className="mt-3 text-xs font-medium text-brand-accent">{product.categoryLabel}</p>
                    <h3 className="mt-1 font-display text-base font-bold text-white">
                      {product.name}
                    </h3>

                    <div className="mt-3 space-y-2.5 border-t border-brand-accent/15 pt-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">السعر</span>
                        <span className="text-base font-bold text-brand-accent tabular-nums">
                          {FORMAT_PRICE(product.price)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">التوفر</span>
                        <span className={isOut ? 'font-bold text-red-300' : 'font-bold text-lime-300'}>
                          {isOut ? 'نفد من المخزون' : 'متاح للشحن'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">تقييم العملاء</span>
                        {ratingInfo ? (
                          <span className="inline-flex items-center gap-1 font-bold text-[#F5C953] tabular-nums">
                            <Star className="h-3.5 w-3.5 fill-current" />
                            {ratingInfo.avg} ({ratingInfo.count})
                          </span>
                        ) : (
                          <span className="text-slate-400">بدون تقييمات</span>
                        )}
                      </div>

                      <div className="border-t border-white/10 pt-2.5">
                        <p className="mb-1.5 font-bold text-slate-200">أبرز المواصفات:</p>
                        <ul className="space-y-1.5">
                          {(product.specs || []).map((spec) => (
                            <li key={spec} className="flex items-start gap-1.5 text-slate-300">
                              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-accent" />
                              <span>{spec}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isOut}
                    onClick={() => {
                      if (isGuest) {
                        onRequireLogin?.();
                        return;
                      }
                      onAddToCart(product.id);
                    }}
                    className={`mt-4 flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold ${
                      isOut
                        ? 'cursor-not-allowed border border-white/15 bg-white/5 text-slate-400'
                        : isGuest
                          ? 'border border-brand-accent/55 bg-brand-surface/80 text-brand-accent hover:border-brand-accent'
                          : 'btn-cyan-gradient'
                    }`}
                  >
                    {isGuest && !isOut ? (
                      <>
                        <Lock className="h-3.5 w-3.5" />
                        <span>سجّل دخولك للشراء</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="h-3.5 w-3.5" />
                        <span>{isOut ? 'نفد من المخزون' : 'أضف للسلة'}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
