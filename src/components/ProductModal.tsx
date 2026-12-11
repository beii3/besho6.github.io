import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Heart,
  Lock,
  MessageCircle,
  Scale,
  Send,
  Share2,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react';
import type { AuthUser, Product, ProductReview } from '../types';
import { FORMAT_PRICE } from '../data/products';
import { resolveProductVariants, submitProductReview } from '../lib/orderSupportService';

interface ProductModalProps {
  product: Product | null;
  user: AuthUser | null;
  isGuest?: boolean;
  supportPhone?: string;
  reviews: ProductReview[];
  isWishlisted: boolean;
  isCompared: boolean;
  onToggleWishlist: (productId: string) => void;
  onToggleCompare: (productId: string) => void;
  onReviewAdded: (review: ProductReview) => void;
  onRequireLogin?: () => void;
  onClose: () => void;
  onAddToCart: (
    productId: string,
    variant?: { selectedSize?: string; selectedColor?: string }
  ) => void;
}

function formatWhatsAppEgypt(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('20')) return digits;
  if (digits.startsWith('0')) return `2${digits}`;
  return digits;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  user,
  isGuest = false,
  supportPhone,
  reviews,
  isWishlisted,
  isCompared,
  onToggleWishlist,
  onToggleCompare,
  onReviewAdded,
  onRequireLogin,
  onClose,
  onAddToCart,
}) => {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | undefined>(undefined);
  const [selectedColor, setSelectedColor] = useState<string | undefined>(undefined);
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => {
    if (!product) return;
    const { sizes, colors } = resolveProductVariants(product);
    setSelectedSize(sizes[0]);
    setSelectedColor(colors[0]);
    setLinkCopied(false);
  }, [product?.id]);

  if (!product) return null;

  const { sizes, colors } = resolveProductVariants(product);
  const effectiveSize = selectedSize ?? sizes[0];
  const effectiveColor = selectedColor ?? colors[0];
  const productReviews = reviews.filter((r) => r.productId === product.id);
  const avgRating =
    productReviews.length > 0
      ? (productReviews.reduce((sum, r) => sum + r.rating, 0) / productReviews.length).toFixed(1)
      : null;
  const isOut = product.inStock === false;

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setReviewError(null);
    setSubmittingReview(true);
    try {
      const res = await submitProductReview({
        user,
        productId: product.id,
        rating,
        comment: comment.trim(),
      });
      if (res.error || !res.review) {
        setReviewError(res.error || 'تعذر حفظ التقييم.');
        return;
      }
      onReviewAdded(res.review);
      setComment('');
      setRating(5);
    } finally {
      setSubmittingReview(false);
    }
  };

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
        className="glass-card relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق التفاصيل"
          className="absolute left-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-brand-bg/80 text-white hover:border-brand-accent"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          <div className="product-media-stage relative overflow-hidden">
            <img
              src={product.image}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="product-media-img h-64 w-full object-cover md:h-full"
            />
            <div aria-hidden="true" className="product-media-vignette pointer-events-none absolute inset-0" />
          </div>

          <div className="flex flex-col justify-between p-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium text-brand-accent">{product.categoryLabel}</span>
                {avgRating && (
                  <>
                    <span className="text-slate-500">·</span>
                    <span className="inline-flex items-center gap-1 font-bold text-[#F5C953] tabular-nums">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {avgRating} ({productReviews.length})
                    </span>
                  </>
                )}
                {isOut && (
                  <>
                    <span className="text-slate-500">·</span>
                    <span className="font-bold text-red-300">نفد من المخزون</span>
                  </>
                )}
              </div>

              <h3 className="mt-1.5 font-display text-2xl font-bold text-white">
                {product.name}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                {product.description}
              </p>

              <ul className="mt-4 space-y-2">
                {product.specs.map((spec) => (
                  <li key={spec} className="flex items-center gap-2 text-xs text-slate-200">
                    <Check className="h-4 w-4 shrink-0 text-brand-accent" />
                    <span>{spec}</span>
                  </li>
                ))}
              </ul>

              {(sizes.length > 0 || colors.length > 0) && (
                <div className="mt-4 space-y-3 rounded-2xl border border-brand-accent/15 bg-white/5 p-3.5">
                  {sizes.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-bold text-slate-300">المقاس:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {sizes.map((size) => {
                          const active = effectiveSize === size;
                          return (
                            <button
                              key={size}
                              type="button"
                              onClick={() => setSelectedSize(size)}
                              className={`min-h-[32px] rounded-xl border px-3 text-xs font-bold transition-colors ${
                                active
                                  ? 'border-brand-accent bg-brand-accent text-brand-bg'
                                  : 'border-white/15 bg-brand-bg/50 text-slate-200 hover:border-brand-accent/60'
                              }`}
                            >
                              {size}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {colors.length > 0 && (
                    <div>
                      <p className="mb-1.5 text-[11px] font-bold text-slate-300">اللون:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {colors.map((color) => {
                          const active = effectiveColor === color;
                          return (
                            <button
                              key={color}
                              type="button"
                              onClick={() => setSelectedColor(color)}
                              className={`min-h-[32px] rounded-xl border px-3 text-xs font-bold transition-colors ${
                                active
                                  ? 'border-brand-accent bg-brand-accent/20 text-brand-accent'
                                  : 'border-white/15 bg-brand-bg/50 text-slate-200 hover:border-brand-accent/60'
                              }`}
                            >
                              {color}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleWishlist(product.id)}
                  className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
                    isWishlisted
                      ? 'border-rose-400/60 bg-rose-500/15 text-rose-300'
                      : 'border-white/15 bg-white/5 text-slate-200 hover:border-brand-accent'
                  }`}
                >
                  <Heart className={`h-3.5 w-3.5 ${isWishlisted ? 'fill-current' : ''}`} />
                  <span>{isWishlisted ? 'في المفضلة' : 'أضف للمفضلة'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleCompare(product.id)}
                  className={`flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
                    isCompared
                      ? 'border-brand-accent bg-brand-accent/15 text-brand-accent'
                      : 'border-white/15 bg-white/5 text-slate-200 hover:border-brand-accent'
                  }`}
                >
                  <Scale className="h-3.5 w-3.5" />
                  <span>{isCompared ? 'محدد للمقارنة' : 'مقارنة'}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const shareUrl = `${window.location.origin}/?product=${encodeURIComponent(product.id)}`;
                    try {
                      if (navigator.share) {
                        await navigator.share({
                          title: product.name,
                          text: `${product.name} — ${FORMAT_PRICE(product.price)}`,
                          url: shareUrl,
                        });
                        return;
                      }
                    } catch {
                      // fallback to clipboard
                    }
                    try {
                      await navigator.clipboard.writeText(shareUrl);
                      setLinkCopied(true);
                      window.setTimeout(() => setLinkCopied(false), 2000);
                    } catch {
                      // ignore clipboard errors
                    }
                  }}
                  className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-slate-200 transition-colors hover:border-brand-accent hover:text-brand-accent"
                >
                  {linkCopied ? <Check className="h-3.5 w-3.5 text-brand-accent" /> : <Share2 className="h-3.5 w-3.5" />}
                  <span>{linkCopied ? 'تم نسخ الرابط' : 'مشاركة الرابط'}</span>
                </button>
                {supportPhone && formatWhatsAppEgypt(supportPhone) && (
                  <a
                    href={`https://wa.me/${formatWhatsAppEgypt(supportPhone)}?text=${encodeURIComponent(
                      `مرحباً، أستفسر عن: ${product.name} (${FORMAT_PRICE(product.price)})${
                        effectiveSize ? ` · المقاس: ${effectiveSize}` : ''
                      }${effectiveColor ? ` · اللون: ${effectiveColor}` : ''}\n${window.location.origin}/?product=${encodeURIComponent(product.id)}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-brand-accent/40 bg-brand-surface/60 px-3 text-xs font-bold text-brand-accent transition-colors hover:border-brand-accent"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>واتساب</span>
                  </a>
                )}
              </div>
            </div>

            <div className="mt-6 border-t border-brand-accent/20 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xl font-bold text-brand-accent tabular-nums">
                  {FORMAT_PRICE(product.price)}
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm text-slate-200 transition-colors hover:border-brand-accent/60 hover:text-white whitespace-nowrap shrink-0"
                  >
                    <ArrowRight className="h-4 w-4" />
                    <span>رجوع</span>
                  </button>
                  <button
                    type="button"
                    disabled={isOut}
                    onClick={() => {
                      if (isGuest || !user) {
                        onRequireLogin?.();
                        return;
                      }
                      onAddToCart(product.id, {
                        ...(effectiveSize ? { selectedSize: effectiveSize } : {}),
                        ...(effectiveColor ? { selectedColor: effectiveColor } : {}),
                      });
                      onClose();
                    }}
                    className={`flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm whitespace-nowrap shrink-0 ${
                      isOut
                        ? 'cursor-not-allowed border border-white/15 bg-white/5 font-bold text-slate-400'
                        : isGuest || !user
                          ? 'border border-brand-accent/55 bg-brand-surface/80 font-bold text-brand-accent transition-colors hover:border-brand-accent hover:bg-brand-primary/35'
                          : 'btn-cyan-gradient'
                    }`}
                  >
                    {isGuest || !user ? (
                      <>
                        <Lock className="h-4 w-4" />
                        <span>{isOut ? 'نفد من المخزون' : 'سجّل دخولك للشراء'}</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="h-4 w-4" />
                        <span>{isOut ? 'نفد من المخزون' : 'أضف للسلة'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
              {(isGuest || !user) && !isOut && (
                <p className="mt-2.5 text-[11px] font-medium text-brand-accent/90">
                  أنت تتصفح في وضع الضيف — الشراء غير متاح بدون تسجيل الدخول.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* قسم تقييمات وآراء العملاء */}
        <div className="border-t border-brand-accent/20 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display text-lg font-bold text-white">
              تقييمات وآراء العملاء ({productReviews.length})
            </h4>
            {avgRating && (
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#F5C953] tabular-nums">
                <Star className="h-4 w-4 fill-current" />
                <span>{avgRating} / 5</span>
              </span>
            )}
          </div>

          {user ? (
            <form
              onSubmit={handleSubmitReview}
              className="mt-4 space-y-3 rounded-2xl border border-brand-accent/20 bg-brand-bg/55 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-200">أضف تقييمك للمنتج:</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((starVal) => (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => setRating(starVal)}
                      aria-label={`${starVal} نجوم`}
                      className="p-0.5 text-[#F5C953] transition-transform hover:scale-110"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          starVal <= rating ? 'fill-current' : 'text-slate-500'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {reviewError && <p className="text-xs text-red-300">{reviewError}</p>}

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={400}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="اكتب رأيك وتجربتك مع المنتج..."
                  className="min-h-[42px] flex-1 rounded-xl border border-brand-accent/25 bg-white/5 px-3.5 text-xs text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submittingReview || comment.trim().length < 3}
                  className="btn-cyan-gradient flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-4 text-xs disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{submittingReview ? 'جاري النشر...' : 'نشر التقييم'}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-accent/20 bg-brand-bg/45 px-4 py-3 text-xs text-slate-300">
              <span>سجّل دخولك لتتمكن من إضافة تقييمك وشراء هذا المنتج.</span>
              {onRequireLogin && (
                <button
                  type="button"
                  onClick={onRequireLogin}
                  className="font-bold text-brand-accent hover:underline"
                >
                  تسجيل الدخول
                </button>
              )}
            </div>
          )}

          <div className="mt-4 space-y-2.5">
            {productReviews.length === 0 ? (
              <p className="text-xs text-slate-400">
                لا توجد تقييمات على هذا المنتج بعد — كن أول من يشارك تجربته!
              </p>
            ) : (
              productReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-2xl border border-white/10 bg-white/5 p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white">{rev.authorName}</span>
                      {rev.verifiedPurchase && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-accent">
                          <BadgeCheck className="h-3.5 w-3.5" />
                          مشتري موثق
                        </span>
                      )}
                      <span className="text-slate-500">·</span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(rev.createdAt).toLocaleDateString('ar-EG')}
                      </span>
                    </div>
                    <div className="flex items-center gap-0.5 text-[#F5C953]">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          className={`h-3.5 w-3.5 ${n <= rev.rating ? 'fill-current' : 'text-slate-600'}`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="mt-2 leading-relaxed text-slate-200">{rev.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
