import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bike, Check, Plus, RefreshCw, Shield, ShoppingBag, Smartphone, Trash2, Upload, X } from 'lucide-react';
import type { Product, StoreConfig } from '../types';
import { STORE_PRESETS } from '../data/storeTemplates';
import { FORMAT_PRICE } from '../data/products';

interface StoreCustomizerModalProps {
  open: boolean;
  isAdmin: boolean;
  currentConfig: StoreConfig;
  onClose: () => void;
  onApplyConfig: (config: StoreConfig) => Promise<string | null> | void;
}

export const StoreCustomizerModal: React.FC<StoreCustomizerModalProps> = ({
  open,
  isAdmin,
  currentConfig,
  onClose,
  onApplyConfig,
}) => {
  const [draft, setDraft] = useState<StoreConfig>(currentConfig);
  const [tab, setTab] = useState<'presets' | 'products' | 'json'>('presets');
  const [jsonText, setJsonText] = useState(() => JSON.stringify(currentConfig.products, null, 2));
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('1200');
  const [newCategory, setNewCategory] = useState(currentConfig.categories[0].id);
  const [newSpec, setNewSpec] = useState('');
  const nameSaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(currentConfig);
    setNewCategory(currentConfig.categories[0].id);
    setJsonText(JSON.stringify(currentConfig.products, null, 2));
  }, [open]);

  useEffect(() => {
    return () => {
      if (nameSaveTimerRef.current !== null) {
        window.clearTimeout(nameSaveTimerRef.current);
      }
    };
  }, []);

  if (!open || !isAdmin) return null;

  const applyUpdate = async (next: StoreConfig) => {
    setSaveError(null);
    const err = await onApplyConfig(next);
    if (err) setSaveError(err);
  };

  const switchPreset = (presetKey: 'bikes' | 'cctv' | 'supermarket' | 'electronics') => {
    const preset = STORE_PRESETS[presetKey];
    setDraft(preset);
    setNewCategory(preset.categories[0].id);
    setJsonText(JSON.stringify(preset.products, null, 2));
    setJsonError(null);
    void applyUpdate(preset);
  };

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const catMeta =
      draft.categories.find((c) => c.id === newCategory) ?? draft.categories[0];

    const product: Product = {
      id: `custom-${Date.now()}`,
      name: newName.trim(),
      category: catMeta.id,
      categoryLabel: catMeta.label,
      price: Math.max(1, Number(newPrice) || 100),
      image: draft.products[0]?.image || draft.heroImage,
      shortSpec: newSpec.trim() || 'منتج مضاف حديثاً · جودة مضمونة',
      description: newSpec.trim() || 'منتج مميز متاح للطلب الفوري من المتجر.',
      specs: ['متاح للتوصيل الفوري', 'جودة مضمونة'],
    };

    const updated: StoreConfig = {
      ...draft,
      presetId: 'custom',
      products: [product, ...draft.products],
    };
    setDraft(updated);
    setJsonText(JSON.stringify(updated.products, null, 2));
    void applyUpdate(updated);
    setNewName('');
    setNewSpec('');
  };

  const handleRemoveProduct = (id: string) => {
    const updated: StoreConfig = {
      ...draft,
      presetId: 'custom',
      products: draft.products.filter((p) => p.id !== id),
    };
    setDraft(updated);
    setJsonText(JSON.stringify(updated.products, null, 2));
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
        return {
          id: item.id || `json-prod-${idx}-${Date.now()}`,
          name: item.name?.trim() || `منتج رقم ${idx + 1}`,
          category: cat.id,
          categoryLabel: item.categoryLabel || cat.label,
          price: Number(item.price) > 0 ? Number(item.price) : 500,
          image: item.image || draft.heroImage,
          shortSpec: item.shortSpec || 'منتج متميز',
          description: item.description || item.shortSpec || 'متاح للطلب الآن.',
          specs: Array.isArray(item.specs) && item.specs.length > 0 ? item.specs : ['ضمان جودة'],
          badge: item.badge,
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
        aria-label="تبديل النشاط التجاري وإدارة المنتجات"
        onClick={(e) => e.stopPropagation()}
        className="glass-card flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-[#34D399]/20 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <RefreshCw className="h-5 w-5 text-[#34D399]" />
            <h2 className="font-display text-xl font-bold text-white">
              تبديل النشاط التجاري وتغيير المنتجات في ثانية
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-bold text-slate-200 hover:border-[#34D399] hover:text-white"
            >
              <ArrowRight className="h-4 w-4" />
              <span>رجوع</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white hover:border-[#34D399]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* التبويبات */}
        <div className="flex gap-2 border-b border-[#34D399]/15 bg-[#040706]/60 px-6 py-3">
          <button
            type="button"
            onClick={() => setTab('presets')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'presets'
                ? 'bg-[#34D399] text-[#040706]'
                : 'border border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            تبديل نوع المتجر فوراً
          </button>
          <button
            type="button"
            onClick={() => setTab('products')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'products'
                ? 'bg-[#34D399] text-[#040706]'
                : 'border border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            إضافة وحذف المنتجات ({draft.products.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setJsonText(JSON.stringify(draft.products, null, 2));
              setTab('json');
            }}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'json'
                ? 'bg-[#34D399] text-[#040706]'
                : 'border border-white/15 text-slate-300 hover:text-white'
            }`}
          >
            استبدال الكتالوج بـ JSON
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
                      ? 'border-[#34D399] bg-[#34D399]/15 shadow-[0_0_24px_rgba(52,211,153,0.2)]'
                      : 'border-[#34D399]/20 bg-[#040706]/60 hover:border-[#34D399]/50'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <Bike className="h-6 w-6 text-[#34D399]" />
                    {draft.presetId === 'bikes' && <Check className="h-4 w-4 text-[#34D399]" />}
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
                      ? 'border-[#34D399] bg-[#34D399]/15 shadow-[0_0_24px_rgba(52,211,153,0.2)]'
                      : 'border-[#34D399]/20 bg-[#040706]/60 hover:border-[#34D399]/50'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <Shield className="h-6 w-6 text-[#34D399]" />
                    {draft.presetId === 'cctv' && <Check className="h-4 w-4 text-[#34D399]" />}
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
                      ? 'border-[#34D399] bg-[#34D399]/15 shadow-[0_0_24px_rgba(52,211,153,0.2)]'
                      : 'border-[#34D399]/20 bg-[#040706]/60 hover:border-[#34D399]/50'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <ShoppingBag className="h-6 w-6 text-[#34D399]" />
                    {draft.presetId === 'supermarket' && <Check className="h-4 w-4 text-[#34D399]" />}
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
                      ? 'border-[#34D399] bg-[#34D399]/15 shadow-[0_0_24px_rgba(52,211,153,0.2)]'
                      : 'border-[#34D399]/20 bg-[#040706]/60 hover:border-[#34D399]/50'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <Smartphone className="h-6 w-6 text-[#34D399]" />
                    {draft.presetId === 'electronics' && <Check className="h-4 w-4 text-[#34D399]" />}
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-white">إلكترونيات ذكية</h3>
                    <p className="mt-1 text-xs text-slate-300">
                      هواتف رائدة، أجهزة لابتوب، وسماعات عزل
                    </p>
                  </div>
                </button>
              </div>

              <div className="rounded-2xl border border-[#34D399]/20 bg-[#040706]/55 p-4">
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
                    className="min-h-[42px] flex-1 rounded-xl border border-[#34D399]/25 bg-white/5 px-3 text-sm text-white focus:border-[#34D399] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'products' && (
            <div className="space-y-5">
              <form
                onSubmit={handleAddProduct}
                className="grid grid-cols-1 gap-3 rounded-2xl border border-[#34D399]/20 bg-[#040706]/60 p-4 sm:grid-cols-2"
              >
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="اسم المنتج الجديد"
                  className="min-h-[42px] rounded-xl border border-[#34D399]/25 bg-white/5 px-3 text-sm text-white placeholder-slate-400 focus:border-[#34D399] focus:outline-none"
                />
                <input
                  type="number"
                  required
                  min={1}
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="السعر (ج.م)"
                  className="min-h-[42px] rounded-xl border border-[#34D399]/25 bg-white/5 px-3 text-sm text-white placeholder-slate-400 focus:border-[#34D399] focus:outline-none"
                />
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="min-h-[42px] rounded-xl border border-[#34D399]/25 bg-[#040706] px-3 text-sm text-white focus:border-[#34D399] focus:outline-none"
                >
                  {draft.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newSpec}
                  onChange={(e) => setNewSpec(e.target.value)}
                  placeholder="مواصفات مختصرة"
                  className="min-h-[42px] rounded-xl border border-[#34D399]/25 bg-white/5 px-3 text-sm text-white placeholder-slate-400 focus:border-[#34D399] focus:outline-none"
                />
                <button
                  type="submit"
                  className="btn-cyan-gradient flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 text-sm sm:col-span-2"
                >
                  <Plus className="h-4 w-4" />
                  <span>إضافة المنتج للمتجر فوراً</span>
                </button>
              </form>

              <div className="space-y-2">
                {draft.products.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{p.name}</p>
                      <p className="text-xs text-slate-400">
                        {p.categoryLabel} ·{' '}
                        <span className="text-[#34D399] tabular-nums">{FORMAT_PRICE(p.price)}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveProduct(p.id)}
                      aria-label={`حذف ${p.name}`}
                      className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-red-500/15 hover:text-red-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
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
                className="w-full rounded-2xl border border-[#34D399]/25 bg-[#040706]/90 p-4 font-mono text-xs text-emerald-100 focus:border-[#34D399] focus:outline-none"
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
