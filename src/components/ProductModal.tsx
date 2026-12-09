import React from 'react';
import { ArrowRight, Check, ShoppingBag, X } from 'lucide-react';
import type { Product } from '../types';
import { FORMAT_PRICE } from '../data/products';

interface ProductModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (productId: string) => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  onClose,
  onAddToCart,
}) => {
  if (!product) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={product.name}
        onClick={(e) => e.stopPropagation()}
        className="glass-card relative w-full max-w-2xl overflow-hidden rounded-3xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق التفاصيل"
          className="absolute left-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-[#040706]/80 text-white hover:border-[#34D399]"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          <div className="bg-[#040706]">
            <img
              src={product.image}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="h-64 w-full object-cover md:h-full"
            />
          </div>

          <div className="flex flex-col justify-between p-6">
            <div>
              <p className="text-xs font-medium text-[#34D399]">
                {product.categoryLabel}
              </p>
              <h3 className="mt-1.5 font-display text-2xl font-bold text-white">
                {product.name}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                {product.description}
              </p>

              <ul className="mt-4 space-y-2">
                {product.specs.map((spec) => (
                  <li key={spec} className="flex items-center gap-2 text-xs text-slate-200">
                    <Check className="h-4 w-4 shrink-0 text-[#34D399]" />
                    <span>{spec}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 border-t border-[#34D399]/20 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xl font-bold text-[#34D399] tabular-nums">
                  {FORMAT_PRICE(product.price)}
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm text-slate-200 transition-colors hover:border-[#34D399]/60 hover:text-white whitespace-nowrap shrink-0"
                  >
                    <ArrowRight className="h-4 w-4" />
                    <span>رجوع</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(product.id);
                      onClose();
                    }}
                    className="btn-cyan-gradient flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm whitespace-nowrap shrink-0"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>أضف للسلة</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
