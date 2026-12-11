import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Lock,
  Maximize2,
  MessageCircle,
  RotateCcw,
  Scale,
  Send,
  Share2,
  ShoppingBag,
  Star,
  X,
  ZoomIn,
  ZoomOut,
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

interface GallerySlide {
  id: string;
  src: string;
  label: string;
  focusScale: number;
  focusOrigin: string;
}

function buildProductGallerySlides(product: Product): GallerySlide[] {
  const uniqueUrls: string[] = [];
  for (const url of [product.image, ...(product.gallery || [])]) {
    const clean = (url || '').trim();
    if (clean && !uniqueUrls.includes(clean)) {
      uniqueUrls.push(clean);
    }
  }

  if (uniqueUrls.length >= 2) {
    return uniqueUrls.map((src, idx) => ({
      id: `${product.id}-img-${idx}`,
      src,
      label: idx === 0 ? 'الرئيسية' : `زاوية ${idx + 1}`,
      focusScale: 1,
      focusOrigin: '50% 50%',
    }));
  }

  const baseSrc = uniqueUrls[0] || product.image;
  return [
    {
      id: `${product.id}-full`,
      src: baseSrc,
      label: 'كامل',
      focusScale: 1,
      focusOrigin: '50% 50%',
    },
    {
      id: `${product.id}-center`,
      src: baseSrc,
      label: 'المنتصف',
      focusScale: 1.85,
      focusOrigin: '50% 52%',
    },
    {
      id: `${product.id}-front`,
      src: baseSrc,
      label: 'المقدمة',
      focusScale: 2.0,
      focusOrigin: '80% 48%',
    },
    {
      id: `${product.id}-rear`,
      src: baseSrc,
      label: 'التفاصيل',
      focusScale: 2.0,
      focusOrigin: '20% 52%',
    },
  ];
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

  // معرض الصور والتكبير الاحترافي
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [manualZoom, setManualZoom] = useState(1);
  const [hoverOrigin, setHoverOrigin] = useState<{ x: number; y: number } | null>(null);
  const [panOffset, setPanOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxZoom, setLightboxZoom] = useState(1);
  const [lightboxPan, setLightboxPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    target: 'stage' | 'lightbox';
  } | null>(null);

  const slides = useMemo(
    () => (product ? buildProductGallerySlides(product) : []),
    [product]
  );

  useEffect(() => {
    if (!product) return;
    const { sizes, colors } = resolveProductVariants(product);
    setSelectedSize(sizes[0]);
    setSelectedColor(colors[0]);
    setLinkCopied(false);
    setActiveSlideIdx(0);
    setManualZoom(1);
    setHoverOrigin(null);
    setPanOffset({ x: 0, y: 0 });
    setLightboxOpen(false);
    setLightboxZoom(1);
    setLightboxPan({ x: 0, y: 0 });
  }, [product?.id]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setLightboxOpen(false);
      } else if (e.key === 'ArrowLeft') {
        setActiveSlideIdx((prev) => (prev + 1) % Math.max(1, slides.length));
        setLightboxZoom(1);
        setLightboxPan({ x: 0, y: 0 });
      } else if (e.key === 'ArrowRight') {
        setActiveSlideIdx((prev) => (prev - 1 + Math.max(1, slides.length)) % Math.max(1, slides.length));
        setLightboxZoom(1);
        setLightboxPan({ x: 0, y: 0 });
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxOpen, slides.length]);

  if (!product) return null;

  const activeSlide = slides[activeSlideIdx] ?? slides[0];
  const { sizes, colors } = resolveProductVariants(product);
  const effectiveSize = selectedSize ?? sizes[0];
  const effectiveColor = selectedColor ?? colors[0];
  const productReviews = reviews.filter((r) => r.productId === product.id);
  const avgRating =
    productReviews.length > 0
      ? (productReviews.reduce((sum, r) => sum + r.rating, 0) / productReviews.length).toFixed(1)
      : null;
  const isOut = product.inStock === false;

  const effectiveScale =
    manualZoom > 1
      ? manualZoom
      : hoverOrigin
        ? Math.max(2.3, activeSlide.focusScale)
        : activeSlide.focusScale;
  const effectiveOrigin =
    manualZoom > 1
      ? '50% 50%'
      : hoverOrigin
        ? `${hoverOrigin.x}% ${hoverOrigin.y}%`
        : activeSlide.focusOrigin;

  const handleSelectSlide = (idx: number) => {
    const safe = ((idx % slides.length) + slides.length) % slides.length;
    setActiveSlideIdx(safe);
    setManualZoom(1);
    setPanOffset({ x: 0, y: 0 });
    setLightboxZoom(1);
    setLightboxPan({ x: 0, y: 0 });
  };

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
        className="glass-card relative max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق التفاصيل"
          className="absolute left-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-brand-bg/80 text-white hover:border-brand-accent"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* معرض الصور التفاعلي + الزوم الاحترافي */}
          <div className="flex flex-col border-b border-brand-accent/15 md:border-b-0 md:border-l">
            <div
              className={`product-media-stage relative h-72 w-full select-none overflow-hidden sm:h-80 md:h-[360px] ${
                manualZoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
              }`}
              onMouseMove={(e) => {
                if (manualZoom > 1 || dragStateRef.current?.active) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
                const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
                setHoverOrigin({ x, y });
              }}
              onMouseLeave={() => {
                setHoverOrigin(null);
              }}
              onPointerDown={(e) => {
                if (manualZoom <= 1) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                dragStateRef.current = {
                  active: true,
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: panOffset.x,
                  origY: panOffset.y,
                  target: 'stage',
                };
              }}
              onPointerMove={(e) => {
                const drag = dragStateRef.current;
                if (!drag || !drag.active || drag.target !== 'stage') return;
                const dx = e.clientX - drag.startX;
                const dy = e.clientY - drag.startY;
                const maxPan = 140 * (manualZoom - 1);
                setPanOffset({
                  x: Math.max(-maxPan, Math.min(maxPan, drag.origX + dx)),
                  y: Math.max(-maxPan, Math.min(maxPan, drag.origY + dy)),
                });
              }}
              onPointerUp={() => {
                if (dragStateRef.current?.target === 'stage') {
                  dragStateRef.current = null;
                }
              }}
              onClick={() => {
                if (manualZoom === 1) {
                  setManualZoom(2.2);
                  setPanOffset({ x: 0, y: 0 });
                }
              }}
            >
              <img
                src={activeSlide.src}
                alt={`${product.name} - ${activeSlide.label}`}
                referrerPolicy="no-referrer"
                draggable={false}
                style={{
                  transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${effectiveScale})`,
                  transformOrigin: effectiveOrigin,
                }}
                className="product-media-img h-full w-full object-cover transition-transform duration-150 ease-out"
              />
              <div aria-hidden="true" className="product-media-vignette pointer-events-none absolute inset-0" />

              {/* شريط أدوات التكبير وملء الشاشة */}
              <div
                className="absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-brand-bg/85 p-1 backdrop-blur-md">
                  <button
                    type="button"
                    aria-label="تكبير الصورة"
                    onClick={() => {
                      setManualZoom((prev) => Math.min(3.4, Number((prev + 0.7).toFixed(1))));
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-white hover:bg-brand-accent hover:text-brand-bg"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="تصغير الصورة"
                    onClick={() => {
                      setManualZoom((prev) => {
                        const next = Math.max(1, Number((prev - 0.7).toFixed(1)));
                        if (next === 1) setPanOffset({ x: 0, y: 0 });
                        return next;
                      });
                    }}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-white hover:bg-brand-accent hover:text-brand-bg"
                  >
                    <ZoomOut className="h-3.5 w-3.5" />
                  </button>
                  {manualZoom > 1 && (
                    <button
                      type="button"
                      aria-label="إعادة ضبط التكبير"
                      onClick={() => {
                        setManualZoom(1);
                        setPanOffset({ x: 0, y: 0 });
                      }}
                      className="flex h-7 items-center gap-1 rounded-lg px-2 text-[10px] font-bold text-brand-accent hover:bg-white/10"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>{manualZoom.toFixed(1)}x</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setLightboxZoom(1);
                    setLightboxPan({ x: 0, y: 0 });
                    setLightboxOpen(true);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-white/20 bg-brand-bg/85 px-2.5 text-[11px] font-bold text-white backdrop-blur-md hover:border-brand-accent hover:text-brand-accent"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>تكبير كامل</span>
                </button>
              </div>

              {slides.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="الصورة السابقة"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectSlide(activeSlideIdx - 1);
                    }}
                    className="absolute right-2.5 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-brand-bg/75 text-white hover:border-brand-accent"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="الصورة التالية"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectSlide(activeSlideIdx + 1);
                    }}
                    className="absolute left-2.5 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-brand-bg/75 text-white hover:border-brand-accent"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>

            {/* شريط الصور المصغرة */}
            <div className="flex items-center gap-2 overflow-x-auto bg-brand-bg/60 p-3">
              {slides.map((slide, idx) => {
                const isActive = idx === activeSlideIdx;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => handleSelectSlide(idx)}
                    className={`group relative flex h-16 w-20 shrink-0 flex-col overflow-hidden rounded-xl border transition-all ${
                      isActive
                        ? 'border-brand-accent ring-2 ring-brand-accent/40'
                        : 'border-white/15 opacity-75 hover:border-brand-accent/50 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={slide.src}
                      alt={slide.label}
                      referrerPolicy="no-referrer"
                      style={{
                        transform: `scale(${slide.focusScale})`,
                        transformOrigin: slide.focusOrigin,
                      }}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute inset-x-0 bottom-0 bg-brand-bg/85 py-0.5 text-center text-[9px] font-bold text-white">
                      {slide.label}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="px-3 pb-2.5 text-[11px] text-slate-400">
              حرّك الماوس أو المس الصورة للتكبير وفحص التفاصيل، أو اضغط «تكبير كامل» للمعاينة الشاملة.
            </p>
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

      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`معاينة مكبرة — ${product.name}`}
          onClick={(e) => {
            e.stopPropagation();
            setLightboxOpen(false);
          }}
          className="fixed inset-0 z-[70] flex flex-col bg-black/92 backdrop-blur-md"
        >
          {/* شريط التحكم العلوي */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-brand-bg/85 px-4 py-3 sm:px-6"
          >
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-white sm:text-base">
                {product.name}
              </p>
              <p className="text-[11px] text-brand-accent">
                {activeSlide.label} · {activeSlideIdx + 1} / {slides.length}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 p-1">
                <button
                  type="button"
                  aria-label="تصغير"
                  onClick={() => {
                    setLightboxZoom((prev) => {
                      const next = Math.max(1, Number((prev - 0.6).toFixed(1)));
                      if (next === 1) setLightboxPan({ x: 0, y: 0 });
                      return next;
                    });
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-white hover:bg-brand-accent hover:text-brand-bg"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <span className="min-w-[44px] text-center text-xs font-bold text-white tabular-nums">
                  {Math.round(lightboxZoom * 100)}%
                </span>
                <button
                  type="button"
                  aria-label="تكبير"
                  onClick={() => {
                    setLightboxZoom((prev) => Math.min(4, Number((prev + 0.6).toFixed(1))));
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-white hover:bg-brand-accent hover:text-brand-bg"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                {lightboxZoom > 1 && (
                  <button
                    type="button"
                    aria-label="إعادة الضبط"
                    onClick={() => {
                      setLightboxZoom(1);
                      setLightboxPan({ x: 0, y: 0 });
                    }}
                    className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-bold text-brand-accent hover:bg-white/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>إعادة</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                aria-label="إغلاق المعاينة المكبرة"
                onClick={() => setLightboxOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/5 text-white hover:border-brand-accent hover:text-brand-accent"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* منطقة العرض المكبرة */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex flex-1 items-center justify-center overflow-hidden p-4 sm:p-8"
          >
            <div
              className={`relative flex h-full w-full max-w-5xl select-none items-center justify-center overflow-hidden rounded-2xl ${
                lightboxZoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
              }`}
              onPointerDown={(e) => {
                if (lightboxZoom <= 1) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                dragStateRef.current = {
                  active: true,
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: lightboxPan.x,
                  origY: lightboxPan.y,
                  target: 'lightbox',
                };
              }}
              onPointerMove={(e) => {
                const drag = dragStateRef.current;
                if (!drag || !drag.active || drag.target !== 'lightbox') return;
                const dx = e.clientX - drag.startX;
                const dy = e.clientY - drag.startY;
                const maxPan = 260 * (lightboxZoom - 1);
                setLightboxPan({
                  x: Math.max(-maxPan, Math.min(maxPan, drag.origX + dx)),
                  y: Math.max(-maxPan, Math.min(maxPan, drag.origY + dy)),
                });
              }}
              onPointerUp={() => {
                if (dragStateRef.current?.target === 'lightbox') {
                  dragStateRef.current = null;
                }
              }}
              onPointerCancel={() => {
                if (dragStateRef.current?.target === 'lightbox') {
                  dragStateRef.current = null;
                }
              }}
              onClick={() => {
                if (lightboxZoom === 1) {
                  setLightboxZoom(2.2);
                  setLightboxPan({ x: 0, y: 0 });
                }
              }}
              onDoubleClick={() => {
                if (lightboxZoom > 1) {
                  setLightboxZoom(1);
                  setLightboxPan({ x: 0, y: 0 });
                } else {
                  setLightboxZoom(2.4);
                }
              }}
            >
              <img
                src={activeSlide.src}
                alt={`${product.name} - ${activeSlide.label}`}
                referrerPolicy="no-referrer"
                draggable={false}
                style={{
                  transform: `translate(${lightboxPan.x}px, ${lightboxPan.y}px) scale(${
                    lightboxZoom > 1 ? lightboxZoom : activeSlide.focusScale
                  })`,
                  transformOrigin: lightboxZoom > 1 ? '50% 50%' : activeSlide.focusOrigin,
                }}
                className="max-h-full max-w-full rounded-2xl object-contain transition-transform duration-150 ease-out"
              />
            </div>

            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="الصورة السابقة"
                  onClick={() => handleSelectSlide(activeSlideIdx - 1)}
                  className="absolute right-4 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-brand-bg/85 text-white hover:border-brand-accent hover:text-brand-accent"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-label="الصورة التالية"
                  onClick={() => handleSelectSlide(activeSlideIdx + 1)}
                  className="absolute left-4 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-brand-bg/85 text-white hover:border-brand-accent hover:text-brand-accent"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              </>
            )}
          </div>

          {/* شريط المصغرات السفلي */}
          {slides.length > 1 && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex items-center justify-center gap-2.5 overflow-x-auto border-t border-white/10 bg-brand-bg/85 px-4 py-3"
            >
              {slides.map((slide, idx) => {
                const isActive = idx === activeSlideIdx;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => handleSelectSlide(idx)}
                    className={`relative h-14 w-18 shrink-0 overflow-hidden rounded-xl border transition-all ${
                      isActive
                        ? 'border-brand-accent ring-2 ring-brand-accent/50'
                        : 'border-white/15 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={slide.src}
                      alt={slide.label}
                      referrerPolicy="no-referrer"
                      style={{
                        transform: `scale(${slide.focusScale})`,
                        transformOrigin: slide.focusOrigin,
                      }}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute inset-x-0 bottom-0 bg-brand-bg/85 py-0.5 text-center text-[9px] font-bold text-white">
                      {slide.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
