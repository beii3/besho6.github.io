import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bike,
  Check,
  ImagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Shield,
  ShoppingBag,
  Smartphone,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Product, PromoCoupon, StoreConfig } from '../types';
import { STORE_PRESETS } from '../data/storeTemplates';
import { FORMAT_PRICE } from '../data/products';
import { resolveStoreCoupons } from '../lib/orderSupportService';

interface StoreCustomizerModalProps {
  open: boolean;
  isAdmin: boolean;
  currentConfig: StoreConfig;
  onClose: () => void;
  onApplyConfig: (config: StoreConfig) => Promise<string | null> | void;
}

function sanitizeProductImage(raw: string | undefined, fallback: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return fallback;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(trimmed)
  ) {
    return trimmed;
  }
  return fallback;
}

async function compressProductImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 720;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas error'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

export const StoreCustomizerModal: React.FC<StoreCustomizerModalProps> = ({
  open,
  isAdmin,
  currentConfig,
  onClose,
  onApplyConfig,
}) => {
  const [draft, setDraft] = useState<StoreConfig>(currentConfig);
  const [tab, setTab] = useState<'presets' | 'products' | 'coupons' | 'json'>('presets');
  const [jsonText, setJsonText] = useState(() => JSON.stringify(currentConfig.products, null, 2));
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // إضافة / تعديل منتج
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState('1200');
  const [prodCategory, setProdCategory] = useState(currentConfig.categories[0].id);
  const [prodShortSpec, setProdShortSpec] = useState('');
  const [prodDescription, setProdDescription] = useState('');
  const [prodSpecsText, setProdSpecsText] = useState('');
  const [prodImage, setProdImage] = useState('');
  const [prodGallery, setProdGallery] = useState<string[]>([]);
  const [prodGalleryUrlInput, setProdGalleryUrlInput] = useState('');
  const [prodBadge, setProdBadge] = useState('');
  const [prodSizesText, setProdSizesText] = useState('');
  const [prodColorsText, setProdColorsText] = useState('');
  const [prodInStock, setProdInStock] = useState(true);

  // أكواد الخصم
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percent' | 'fixed'>('percent');
  const [couponValue, setCouponValue] = useState('10');
  const [couponMinSubtotal, setCouponMinSubtotal] = useState('1000');

  const nameSaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(currentConfig);
    setProdCategory(currentConfig.categories[0].id);
    setJsonText(JSON.stringify(currentConfig.products, null, 2));
    setEditingProductId(null);
  }, [open]);

  useEffect(() => {
    return () => {
      if (nameSaveTimerRef.current !== null) {
        window.clearTimeout(nameSaveTimerRef.current);
      }
    };
  }, []);

  if (!open || !isAdmin) return null;

  const activeCoupons = resolveStoreCoupons(draft);

  const applyUpdate = async (next: StoreConfig) => {
    setSaveError(null);
    const err = await onApplyConfig(next);
    if (err) setSaveError(err);
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setProdName('');
    setProdPrice('1200');
    setProdCategory(draft.categories[0].id);
    setProdShortSpec('');
    setProdDescription('');
    setProdSpecsText('');
    setProdImage('');
    setProdGallery([]);
    setProdGalleryUrlInput('');
    setProdBadge('');
    setProdSizesText('');
    setProdColorsText('');
    setProdInStock(true);
  };

  const startEditProduct = (product: Product) => {
    setEditingProductId(product.id);
    setProdName(product.name);
    setProdPrice(String(product.price));
    setProdCategory(product.category);
    setProdShortSpec(product.shortSpec);
    setProdDescription(product.description);
    setProdSpecsText((product.specs || []).join('\n'));
    setProdImage(product.image);
    setProdGallery(Array.isArray(product.gallery) ? product.gallery : []);
    setProdGalleryUrlInput('');
    setProdBadge(product.badge || '');
    setProdSizesText((product.sizes || []).join('، '));
    setProdColorsText((product.colors || []).join('، '));
    setProdInStock(product.inStock !== false);
  };

  const switchPreset = (presetKey: 'bikes' | 'cctv' | 'supermarket' | 'electronics') => {
    const preset: StoreConfig = {
      ...STORE_PRESETS[presetKey],
      ...(draft.supportPhone !== undefined ? { supportPhone: draft.supportPhone } : {}),
      ...(draft.coupons !== undefined ? { coupons: draft.coupons } : {}),
    };
    setDraft(preset);
    setProdCategory(preset.categories[0].id);
    setJsonText(JSON.stringify(preset.products, null, 2));
    setJsonError(null);
    resetProductForm();
    void applyUpdate(preset);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim()) return;
    const catMeta =
      draft.categories.find((c) => c.id === prodCategory) ?? draft.categories[0];

    const parsedSpecs = prodSpecsText
      .split(/\n|،|,/)
      .map((s) => s.trim())
      .filter(Boolean);

    const safeSpecs =
      parsedSpecs.length > 0 ? parsedSpecs : ['متاح للتوصيل الفوري', 'جودة مضمونة'];

    const parsedSizes = prodSizesText
      .split(/\n|،|,/)
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedColors = prodColorsText
      .split(/\n|،|,/)
      .map((c) => c.trim())
      .filter(Boolean);

    const existing = editingProductId
      ? draft.products.find((p) => p.id === editingProductId)
      : undefined;

    const mainImage = sanitizeProductImage(
      prodImage,
      existing?.image || draft.products[0]?.image || draft.heroImage
    );

    const cleanGallery: string[] = [];
    for (const rawImg of prodGallery) {
      const safe = sanitizeProductImage(rawImg, '');
      if (safe && safe !== mainImage && !cleanGallery.includes(safe)) {
        cleanGallery.push(safe);
      }
      if (cleanGallery.length >= 7) break;
    }

    const product: Product = {
      id: editingProductId || `custom-${Date.now()}`,
      name: prodName.trim(),
      category: catMeta.id,
      categoryLabel: catMeta.label,
      price: Math.max(1, Math.round(Number(prodPrice) || 100)),
      image: mainImage,
      ...(cleanGallery.length > 0 ? { gallery: cleanGallery } : {}),
      shortSpec: prodShortSpec.trim() || existing?.shortSpec || 'منتج مميز · جودة مضمونة',
      description:
        prodDescription.trim() ||
        prodShortSpec.trim() ||
        existing?.description ||
        'منتج مميز متاح للطلب الفوري من المتجر.',
      specs: safeSpecs,
      ...(prodBadge.trim() ? { badge: prodBadge.trim() } : {}),
      ...(parsedSizes.length > 0 ? { sizes: parsedSizes } : {}),
      ...(parsedColors.length > 0 ? { colors: parsedColors } : {}),
      inStock: prodInStock,
    };

    const nextProducts = editingProductId
      ? draft.products.map((p) => (p.id === editingProductId ? product : p))
      : [product, ...draft.products];

    const updated: StoreConfig = {
      ...draft,
      presetId: 'custom',
      products: nextProducts,
    };
    setDraft(updated);
    setJsonText(JSON.stringify(updated.products, null, 2));
    void applyUpdate(updated);
    resetProductForm();
  };

  const handleToggleStock = (productId: string) => {
    const nextProducts = draft.products.map((p) =>
      p.id === productId ? { ...p, inStock: p.inStock === false ? true : false } : p
    );
    const updated: StoreConfig = {
      ...draft,
      presetId: 'custom',
      products: nextProducts,
    };
    setDraft(updated);
    setJsonText(JSON.stringify(updated.products, null, 2));
    void applyUpdate(updated);
  };

  const handleRemoveProduct = (id: string) => {
    if (editingProductId === id) resetProductForm();
    const updated: StoreConfig = {
      ...draft,
      presetId: 'custom',
      products: draft.products.filter((p) => p.id !== id),
    };
    setDraft(updated);
    setJsonText(JSON.stringify(updated.products, null, 2));
    void applyUpdate(updated);
  };

  const handleAddCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (code.length < 3) return;
    const valueNum = Math.max(1, Math.round(Number(couponValue) || 10));
    const minSub = Math.max(0, Math.round(Number(couponMinSubtotal) || 0));

    const newCoupon: PromoCoupon = {
      code,
      type: couponType,
      value: couponType === 'percent' ? Math.min(90, valueNum) : valueNum,
      minSubtotal: minSub > 0 ? minSub : undefined,
      active: true,
      label: couponType === 'percent' ? `خصم ${Math.min(90, valueNum)}%` : `خصم ${valueNum} ج.م`,
    };

    const nextCoupons = [
      newCoupon,
      ...activeCoupons.filter((c) => c.code.toUpperCase() !== code),
    ];
    const updated: StoreConfig = { ...draft, coupons: nextCoupons };
    setDraft(updated);
    void applyUpdate(updated);
    setCouponCode('');
  };

  const handleToggleCoupon = (code: string) => {
    const nextCoupons = activeCoupons.map((c) =>
      c.code === code ? { ...c, active: !c.active } : c
    );
    const updated: StoreConfig = { ...draft, coupons: nextCoupons };
    setDraft(updated);
    void applyUpdate(updated);
  };

  const handleDeleteCoupon = (code: string) => {
    const nextCoupons = activeCoupons.filter((c) => c.code !== code);
    const updated: StoreConfig = { ...draft, coupons: nextCoupons };
    setDraft(updated);
    void applyUpdate(updated);
  };

  const handleApplyJson = () => {
    setJsonError(null);
    try {
      const parsed = JSON.parse(jsonText) as Partial<Product>[];
      if (!Array.isArray(parsed) || parsed.length === 0) {
        setJsonError('يرجى إدخال مصفوفة JSON تحتوي على منتج واحد على الأقل.');
        return;
      }

      const normalized: Product[] = parsed.map((item, idx) => {
        const cat =
          draft.categories.find((c) => c.id === item.category) ??
          draft.categories[idx % 3];
        const cleanItemGallery = Array.isArray(item.gallery)
          ? item.gallery
              .map((g) => sanitizeProductImage(typeof g === 'string' ? g : '', ''))
              .filter(Boolean)
              .slice(0, 7)
          : [];
        return {
          id: item.id || `json-prod-${idx}-${Date.now()}`,
          name: item.name?.trim() || `منتج رقم ${idx + 1}`,
          category: cat.id,
          categoryLabel: item.categoryLabel || cat.label,
          price: Number(item.price) > 0 ? Number(item.price) : 500,
          image: sanitizeProductImage(item.image, draft.heroImage),
          ...(cleanItemGallery.length > 0 ? { gallery: cleanItemGallery } : {}),
          shortSpec: item.shortSpec || 'منتج متميز',
          description: item.description || item.shortSpec || 'متاح للطلب الآن.',
          specs: Array.isArray(item.specs) && item.specs.length > 0 ? item.specs : ['ضمان جودة'],
          badge: item.badge,
          inStock: item.inStock !== false,
        };
      });

      const updated: StoreConfig = {
        ...draft,
        presetId: 'custom',
        products: normalized,
      };
      setDraft(updated);
      void applyUpdate(updated);
    } catch {
      setJsonError('صيغة JSON غير صالحة. تأكد من الأقواس والفواصل.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="إدارة المتجر والمنتجات وأكواد الخصم"
        onClick={(e) => e.stopPropagation()}
        className="glass-card flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-brand-accent/20 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <RefreshCw className="h-5 w-5 text-brand-accent" />
            <h2 className="font-display text-xl font-bold text-white">
              لوحة إدارة المتجر والمنتجات
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-slate-200 hover:border-brand-accent hover:text-white"
            >
              <ArrowRight className="h-4 w-4" />
              <span>رجوع</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white hover:border-brand-accent"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* التبويبات */}
        <div className="flex flex-wrap gap-2 border-b border-brand-accent/15 bg-brand-bg/60 px-6 py-3">
          <button
            type="button"
            onClick={() => setTab('presets')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'presets'
                ? 'bg-brand-accent text-brand-bg'
                : 'border border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            نوع المتجر
          </button>
          <button
            type="button"
            onClick={() => setTab('products')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'products'
                ? 'bg-brand-accent text-brand-bg'
                : 'border border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            إدارة المنتجات ({draft.products.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('coupons')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'coupons'
                ? 'bg-brand-accent text-brand-bg'
                : 'border border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            أكواد الخصم ({activeCoupons.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setJsonText(JSON.stringify(draft.products, null, 2));
              setTab('json');
            }}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'json'
                ? 'bg-brand-accent text-brand-bg'
                : 'border border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            JSON
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {saveError && (
            <div className="mb-4 rounded-xl border border-red-400/40 bg-red-500/15 p-3 text-xs text-red-200">
              {saveError}
            </div>
          )}

          {tab === 'presets' && (
            <div className="space-y-5">
              <p className="text-sm text-slate-300">
                اختر نوع النشاط ليتم تحديث اسم المتجر، التصنيفات، المنتجات، والآراء بالكامل عند جميع الزوار والعملاء فوراً:
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => switchPreset('bikes')}
                  className={`flex flex-col items-start gap-3 rounded-2xl border p-4 text-right transition-all ${
                    draft.presetId === 'bikes'
                      ? 'border-brand-accent bg-brand-accent/15 shadow-[0_0_24px_rgb(var(--brand-accent-rgb)/0.2)]'
                      : 'border-brand-accent/20 bg-brand-bg/60 hover:border-brand-accent/50'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <Bike className="h-6 w-6 text-brand-accent" />
                    {draft.presetId === 'bikes' && <Check className="h-4 w-4 text-brand-accent" />}
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-white">متجر عجل Trinx و Galaxy</h3>
                    <p className="mt-1 text-xs text-slate-300">
                      موديلات مصرية حقيقية وأسعار السوق المصري اليوم
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => switchPreset('cctv')}
                  className={`flex flex-col items-start gap-3 rounded-2xl border p-4 text-right transition-all ${
                    draft.presetId === 'cctv'
                      ? 'border-brand-accent bg-brand-accent/15 shadow-[0_0_24px_rgb(var(--brand-accent-rgb)/0.2)]'
                      : 'border-brand-accent/20 bg-brand-bg/60 hover:border-brand-accent/50'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <Shield className="h-6 w-6 text-brand-accent" />
                    {draft.presetId === 'cctv' && <Check className="h-4 w-4 text-brand-accent" />}
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-white">كاميرات مراقبة</h3>
                    <p className="mt-1 text-xs text-slate-300">
                      كاميرات 4K، عدسات رؤية ليلية، وأجهزة NVR
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => switchPreset('supermarket')}
                  className={`flex flex-col items-start gap-3 rounded-2xl border p-4 text-right transition-all ${
                    draft.presetId === 'supermarket'
                      ? 'border-brand-accent bg-brand-accent/15 shadow-[0_0_24px_rgb(var(--brand-accent-rgb)/0.2)]'
                      : 'border-brand-accent/20 bg-brand-bg/60 hover:border-brand-accent/50'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <ShoppingBag className="h-6 w-6 text-brand-accent" />
                    {draft.presetId === 'supermarket' && <Check className="h-4 w-4 text-brand-accent" />}
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-white">سوبر ماركت</h3>
                    <p className="mt-1 text-xs text-slate-300">
                      ألبان ومخبوزات، خضار وفواكه، وبقالة طازجة
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => switchPreset('electronics')}
                  className={`flex flex-col items-start gap-3 rounded-2xl border p-4 text-right transition-all ${
                    draft.presetId === 'electronics'
                      ? 'border-brand-accent bg-brand-accent/15 shadow-[0_0_24px_rgb(var(--brand-accent-rgb)/0.2)]'
                      : 'border-brand-accent/20 bg-brand-bg/60 hover:border-brand-accent/50'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <Smartphone className="h-6 w-6 text-brand-accent" />
                    {draft.presetId === 'electronics' && <Check className="h-4 w-4 text-brand-accent" />}
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-white">إلكترونيات ذكية</h3>
                    <p className="mt-1 text-xs text-slate-300">
                      هواتف رائدة، أجهزة لابتوب، وسماعات عزل
                    </p>
                  </div>
                </button>
              </div>

              <div className="rounded-2xl border border-brand-accent/20 bg-brand-bg/55 p-4">
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  تعديل اسم المتجر الحالي مباشرة:
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={draft.storeName}
                    onChange={(e) => {
                      const next = { ...draft, storeName: e.target.value };
                      setDraft(next);
                      if (nameSaveTimerRef.current !== null) {
                        window.clearTimeout(nameSaveTimerRef.current);
                      }
                      if (next.storeName.trim()) {
                        nameSaveTimerRef.current = window.setTimeout(() => {
                          void applyUpdate(next);
                        }, 300);
                      }
                    }}
                    className="min-h-[42px] flex-1 rounded-xl border border-brand-accent/25 bg-white/5 px-3 text-sm text-white focus:border-brand-accent focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'products' && (
            <div className="space-y-5">
              <form
                onSubmit={handleSaveProduct}
                className="space-y-3 rounded-2xl border border-brand-accent/20 bg-brand-bg/60 p-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">
                    {editingProductId ? 'تعديل المنتج المحدد' : 'إضافة منتج جديد'}
                  </h3>
                  {editingProductId && (
                    <button
                      type="button"
                      onClick={resetProductForm}
                      className="text-xs text-slate-300 underline hover:text-white"
                    >
                      إلغاء التعديل
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    placeholder="اسم المنتج"
                    className="min-h-[42px] rounded-xl border border-brand-accent/25 bg-white/5 px-3 text-sm text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    placeholder="السعر (ج.م)"
                    className="min-h-[42px] rounded-xl border border-brand-accent/25 bg-white/5 px-3 text-sm text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                  />
                  <select
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    className="min-h-[42px] rounded-xl border border-brand-accent/25 bg-brand-bg px-3 text-sm text-white focus:border-brand-accent focus:outline-none"
                  >
                    {draft.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={prodBadge}
                    onChange={(e) => setProdBadge(e.target.value)}
                    placeholder="شارة اختيارية (مثلاً: الأكثر مبيعاً)"
                    className="min-h-[42px] rounded-xl border border-brand-accent/25 bg-white/5 px-3 text-sm text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                  />
                </div>

                <input
                  type="text"
                  value={prodShortSpec}
                  onChange={(e) => setProdShortSpec(e.target.value)}
                  placeholder="وصف مختصر يظهر على الكارت (مثلاً: الخامة أو المقاس · الضمان · أبرز ميزة)"
                  className="min-h-[42px] w-full rounded-xl border border-brand-accent/25 bg-white/5 px-3 text-sm text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                />

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <textarea
                    rows={2}
                    value={prodDescription}
                    onChange={(e) => setProdDescription(e.target.value)}
                    placeholder="الوصف التفصيلي للمنتج..."
                    className="w-full rounded-xl border border-brand-accent/25 bg-white/5 p-3 text-xs text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                  />
                  <textarea
                    rows={2}
                    value={prodSpecsText}
                    onChange={(e) => setProdSpecsText(e.target.value)}
                    placeholder="المواصفات (كل ميزة في سطر جديد أو مفصولة بفاصلة)"
                    className="w-full rounded-xl border border-brand-accent/25 bg-white/5 p-3 text-xs text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                  />
                  <input
                    type="text"
                    value={prodSizesText}
                    onChange={(e) => setProdSizesText(e.target.value)}
                    placeholder="المقاسات المتاحة (مفصولة بفاصلة، مثلاً: 26&quot;, 27.5&quot;, 29&quot;)"
                    className="min-h-[40px] rounded-xl border border-brand-accent/25 bg-white/5 px-3 text-xs text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                  />
                  <input
                    type="text"
                    value={prodColorsText}
                    onChange={(e) => setProdColorsText(e.target.value)}
                    placeholder="الألوان المتاحة (مفصولة بفاصلة، مثلاً: أسود مطفي، أخضر، أزرق)"
                    className="min-h-[40px] rounded-xl border border-brand-accent/25 bg-white/5 px-3 text-xs text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    type="text"
                    dir="ltr"
                    value={prodImage}
                    onChange={(e) => setProdImage(e.target.value)}
                    placeholder="رابط صورة المنتج أو ارفع صورة..."
                    className="min-h-[40px] min-w-[200px] flex-1 rounded-xl border border-brand-accent/25 bg-white/5 px-3 text-left text-xs text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                  />
                  <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-brand-accent/35 bg-brand-surface/60 px-3 text-xs font-bold text-brand-accent hover:border-brand-accent">
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>رفع صورة</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const dataUrl = await compressProductImage(file);
                          setProdImage(dataUrl);
                        } catch {
                          // ignore invalid image
                        }
                      }}
                    />
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs text-slate-200">
                    <input
                      type="checkbox"
                      checked={prodInStock}
                      onChange={(e) => setProdInStock(e.target.checked)}
                      className="h-4 w-4 accent-brand-accent"
                    />
                    <span>متاح بالمخزون</span>
                  </label>
                </div>

                {/* صور إضافية للمعرض (زوايا وتفاصيل المنتج) */}
                <div className="space-y-2 rounded-xl border border-brand-accent/20 bg-white/5 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-200">
                      صور إضافية للمعرض ({prodGallery.length}/7)
                    </span>
                    <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-brand-accent/35 bg-brand-surface/60 px-2.5 text-[11px] font-bold text-brand-accent hover:border-brand-accent">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>رفع صور إضافية</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={async (e) => {
                          const files = Array.from(e.target.files || []);
                          e.target.value = '';
                          if (files.length === 0) return;
                          const uploaded: string[] = [];
                          for (const file of files.slice(0, 7 - prodGallery.length)) {
                            try {
                              const dataUrl = await compressProductImage(file);
                              uploaded.push(dataUrl);
                            } catch {
                              // ignore invalid file
                            }
                          }
                          if (uploaded.length > 0) {
                            setProdGallery((prev) => [...prev, ...uploaded].slice(0, 7));
                          }
                        }}
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      dir="ltr"
                      value={prodGalleryUrlInput}
                      onChange={(e) => setProdGalleryUrlInput(e.target.value)}
                      placeholder="أو الصق رابط صورة إضافية ثم اضغط إضافة..."
                      className="min-h-[36px] min-w-[180px] flex-1 rounded-lg border border-brand-accent/20 bg-brand-bg/70 px-2.5 text-left text-xs text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!prodGalleryUrlInput.trim() || prodGallery.length >= 7}
                      onClick={() => {
                        const safe = sanitizeProductImage(prodGalleryUrlInput, '');
                        if (!safe) return;
                        setProdGallery((prev) =>
                          prev.includes(safe) || prev.length >= 7 ? prev : [...prev, safe]
                        );
                        setProdGalleryUrlInput('');
                      }}
                      className="min-h-[36px] rounded-lg border border-brand-accent/35 bg-brand-surface/70 px-3 text-xs font-bold text-brand-accent hover:border-brand-accent disabled:opacity-40"
                    >
                      إضافة رابط
                    </button>
                  </div>

                  {prodGallery.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {prodGallery.map((imgSrc, idx) => (
                        <div
                          key={`${idx}-${imgSrc.slice(0, 24)}`}
                          className="relative h-14 w-16 overflow-hidden rounded-lg border border-white/20 bg-brand-bg"
                        >
                          <img
                            src={imgSrc}
                            alt={`صورة إضافية ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            aria-label={`حذف الصورة الإضافية ${idx + 1}`}
                            onClick={() =>
                              setProdGallery((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="absolute left-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/80 text-white hover:bg-red-500"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="btn-cyan-gradient flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm"
                >
                  {editingProductId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  <span>
                    {editingProductId ? 'حفظ التعديلات على المنتج' : 'إضافة المنتج للمتجر فوراً'}
                  </span>
                </button>
              </form>

              <div className="space-y-2">
                {draft.products.map((p) => {
                  const isOut = p.inStock === false;
                  return (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div className="product-media-stage relative h-11 w-11 shrink-0 overflow-hidden rounded-lg">
                          <img
                            src={p.image}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="product-media-img h-full w-full object-cover"
                          />
                          <div aria-hidden="true" className="product-media-vignette pointer-events-none absolute inset-0" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-white">{p.name}</p>
                          <p className="text-xs text-slate-400">
                            {p.categoryLabel} ·{' '}
                            <span className="font-bold text-brand-accent tabular-nums">
                              {FORMAT_PRICE(p.price)}
                            </span>{' '}
                            ·{' '}
                            <span className={isOut ? 'text-red-300' : 'text-lime-300'}>
                              {isOut ? 'نفد من المخزون' : 'متاح'}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleStock(p.id)}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                            isOut
                              ? 'border-brand-accent/40 bg-brand-surface/60 text-brand-accent'
                              : 'border-amber-400/35 bg-amber-500/10 text-amber-200'
                          }`}
                        >
                          {isOut ? 'إرجاع للمخزون' : 'نفد من المخزون'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditProduct(p)}
                          aria-label={`تعديل ${p.name}`}
                          className="rounded-lg border border-white/15 p-2 text-slate-200 hover:border-brand-accent hover:text-brand-accent"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveProduct(p.id)}
                          aria-label={`حذف ${p.name}`}
                          className="rounded-lg p-2 text-slate-400 hover:bg-red-500/15 hover:text-red-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'coupons' && (
            <div className="space-y-5">
              <form
                onSubmit={handleAddCoupon}
                className="grid grid-cols-1 gap-3 rounded-2xl border border-brand-accent/20 bg-brand-bg/60 p-4 sm:grid-cols-2"
              >
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="كود الخصم (مثلاً: BIKE15)"
                  className="min-h-[42px] rounded-xl border border-brand-accent/25 bg-white/5 px-3 text-left text-sm uppercase text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                />
                <select
                  value={couponType}
                  onChange={(e) => setCouponType(e.target.value as 'percent' | 'fixed')}
                  className="min-h-[42px] rounded-xl border border-brand-accent/25 bg-brand-bg px-3 text-sm text-white focus:border-brand-accent focus:outline-none"
                >
                  <option value="percent">نسبة مئوية (%)</option>
                  <option value="fixed">مبلغ ثابت (ج.م)</option>
                </select>
                <input
                  type="number"
                  required
                  min={1}
                  max={couponType === 'percent' ? 90 : 50000}
                  value={couponValue}
                  onChange={(e) => setCouponValue(e.target.value)}
                  placeholder={couponType === 'percent' ? 'نسبة الخصم %' : 'قيمة الخصم بالجنيه'}
                  className="min-h-[42px] rounded-xl border border-brand-accent/25 bg-white/5 px-3 text-sm text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                />
                <input
                  type="number"
                  min={0}
                  value={couponMinSubtotal}
                  onChange={(e) => setCouponMinSubtotal(e.target.value)}
                  placeholder="الحد الأدنى للطلب (ج.م)"
                  className="min-h-[42px] rounded-xl border border-brand-accent/25 bg-white/5 px-3 text-sm text-white placeholder-slate-400 focus:border-brand-accent focus:outline-none"
                />
                <button
                  type="submit"
                  className="btn-cyan-gradient flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 text-sm sm:col-span-2"
                >
                  <Tag className="h-4 w-4" />
                  <span>إضافة / تحديث كود الخصم</span>
                </button>
              </form>

              <div className="space-y-2.5">
                {activeCoupons.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    لا توجد أكواد خصم مضافة حالياً.
                  </p>
                ) : (
                  activeCoupons.map((coupon) => (
                    <div
                      key={coupon.code}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span dir="ltr" className="font-mono text-sm font-bold text-brand-accent">
                            {coupon.code}
                          </span>
                          <span className="text-xs text-slate-300">
                            · {coupon.type === 'percent' ? `خصم ${coupon.value}%` : `خصم ${FORMAT_PRICE(coupon.value)}`}
                          </span>
                          {coupon.minSubtotal ? (
                            <span className="text-xs text-slate-400">
                              · حد أدنى {FORMAT_PRICE(coupon.minSubtotal)}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleCoupon(coupon.code)}
                          className={`rounded-lg border px-3 py-1 text-xs font-bold ${
                            coupon.active
                              ? 'border-brand-accent/40 bg-brand-surface/60 text-brand-accent'
                              : 'border-white/15 text-slate-400'
                          }`}
                        >
                          {coupon.active ? 'نشط' : 'متوقف'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCoupon(coupon.code)}
                          aria-label={`حذف كود ${coupon.code}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/15 hover:text-red-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'json' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-300">
                الصق قائمة منتجات بصيغة JSON لاستبدال كافة منتجات الموقع في ثانية واحدة:
              </p>
              {jsonError && (
                <p className="rounded-xl border border-red-400/40 bg-red-500/15 p-3 text-xs text-red-200">
                  {jsonError}
                </p>
              )}
              <textarea
                dir="ltr"
                rows={12}
                value={jsonText}
                onChange={(e) => setJsonText(e.target.value)}
                className="w-full rounded-2xl border border-brand-accent/25 bg-brand-bg/90 p-4 font-mono text-xs text-brand-text focus:border-brand-accent focus:outline-none"
              />
              <button
                type="button"
                onClick={handleApplyJson}
                className="btn-cyan-gradient flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 text-sm"
              >
                <Upload className="h-4 w-4" />
                <span>تطبيق الكتالوج الآن</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
