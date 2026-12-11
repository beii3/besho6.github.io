import React, { useEffect, useState } from 'react';
import {
  Check,
  Globe,
  Palette,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type { ThemePalette } from '../types';
import {
  DEFAULT_THEME_PALETTE,
  PRESET_THEME_PALETTES,
  sanitizePalette,
} from '../lib/themePalette';

interface ThemePaletteModalProps {
  open: boolean;
  isAdmin: boolean;
  activePalette: ThemePalette;
  onClose: () => void;
  onPreviewPalette: (palette: ThemePalette) => void;
  onSavePersonalPalette: (palette: ThemePalette) => void;
  onSaveStoreWidePalette?: (palette: ThemePalette) => Promise<string | null>;
  onResetToStoreDefault: () => void;
}

const COLOR_SLOTS: {
  key: 'bg' | 'surface' | 'primary' | 'secondary' | 'accent' | 'text';
  label: string;
  hint: string;
}[] = [
  { key: 'bg', label: 'لون الخلفية الرئيسية', hint: 'خلفية الصفحة العامة والشريط العلوي' },
  { key: 'surface', label: 'لون البطاقات والنوافذ', hint: 'خلفيات المنتجات والمودال' },
  { key: 'primary', label: 'اللون الأساسي والأزرار', hint: 'أزرار الإجراءات والوضع النهاري' },
  { key: 'secondary', label: 'اللون الثانوي والتدرجات', hint: 'تدرجات الأزرار والعناوين الفرعية' },
  { key: 'accent', label: 'لون التمييز والأسعار', hint: 'الأسعار والروابط والثلج والفيديو' },
  { key: 'text', label: 'لون النصوص الرئيسية', hint: 'وضوح القراءة في الوضع الليلي' },
];

export const ThemePaletteModal: React.FC<ThemePaletteModalProps> = ({
  open,
  isAdmin,
  activePalette,
  onClose,
  onPreviewPalette,
  onSavePersonalPalette,
  onSaveStoreWidePalette,
  onResetToStoreDefault,
}) => {
  const [draft, setDraft] = useState<ThemePalette>(activePalette);
  const [savingStore, setSavingStore] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(sanitizePalette(activePalette));
      setStatusMessage(null);
      setErrorMessage(null);
    }
  }, [open]);

  if (!open) return null;

  const updateDraft = (next: ThemePalette) => {
    const clean = sanitizePalette(next);
    setDraft(clean);
    setStatusMessage(null);
    setErrorMessage(null);
    onPreviewPalette(clean);
    onSavePersonalPalette(clean);
  };

  const handleSaveStoreWide = async () => {
    if (!onSaveStoreWidePalette) return;
    setSavingStore(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const err = await onSaveStoreWidePalette(draft);
      if (err) {
        setErrorMessage(err);
      } else {
        setStatusMessage('تم اعتماد الألوان الجديدة كألوان افتراضية لكل زوار المتجر.');
      }
    } finally {
      setSavingStore(false);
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
        aria-label="تخصيص ألوان الموقع بالكامل"
        onClick={(e) => e.stopPropagation()}
        className="glass-card flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-brand-accent/20 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-brand-accent/35 bg-brand-surface/75">
              <Palette className="h-5 w-5 text-brand-accent" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-white sm:text-xl">
                تغيير ألوان الموقع بالكامل
              </h2>
              <p className="text-xs text-slate-400">
                اختر ثيم جاهز مريح للعين أو خصص كل لون بحرية مع معاينة فورية في كل الموقع
              </p>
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

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {statusMessage && (
            <div className="rounded-2xl border border-brand-accent/40 bg-brand-surface/75 px-4 py-3 text-xs font-bold text-brand-accent">
              {statusMessage}
            </div>
          )}
          {errorMessage && (
            <div className="rounded-2xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-xs text-red-200">
              {errorMessage}
            </div>
          )}

          {/* باقات ألوان جاهزة */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-white">
                <Sparkles className="h-4 w-4 text-brand-accent" />
                <span>باقات ألوان جاهزة ومريحة للعين</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  updateDraft(DEFAULT_THEME_PALETTE);
                  onResetToStoreDefault();
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-slate-200 hover:border-brand-accent hover:text-brand-accent"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>استعادة Crocodile الافتراضي</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {PRESET_THEME_PALETTES.map((preset) => {
                const isSelected = draft.id === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => updateDraft(preset)}
                    className={`flex flex-col justify-between gap-2.5 rounded-2xl border p-3.5 text-right transition-all ${
                      isSelected
                        ? 'border-brand-accent bg-brand-accent/15'
                        : 'border-white/12 bg-brand-bg/55 hover:border-brand-accent/50'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-xs font-bold text-white">{preset.name}</span>
                      {isSelected && <Check className="h-4 w-4 shrink-0 text-brand-accent" />}
                    </div>
                    <div className="flex items-center gap-1.5" dir="ltr">
                      {[preset.bg, preset.surface, preset.primary, preset.secondary, preset.accent, preset.text].map(
                        (hex, i) => (
                          <span
                            key={`${preset.id}-${i}`}
                            className="h-5 w-5 rounded-full border border-white/25 shadow-sm"
                            style={{ backgroundColor: hex }}
                          />
                        )
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* تخصيص كل لون بدقة */}
          <section className="space-y-3 border-t border-brand-accent/15 pt-5">
            <h3 className="text-sm font-bold text-white">
              تخصيص حر لكل ألوان الموقع (يتطبق مباشرة)
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {COLOR_SLOTS.map((slot) => (
                <label
                  key={slot.key}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-brand-accent/20 bg-brand-bg/55 p-3 transition-colors hover:border-brand-accent/55"
                >
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-white">{slot.label}</span>
                    <span className="mt-0.5 block text-[11px] text-slate-400">{slot.hint}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2" dir="ltr">
                    <span className="font-mono text-[11px] font-bold text-brand-accent">
                      {draft[slot.key]}
                    </span>
                    <input
                      type="color"
                      value={draft[slot.key]}
                      aria-label={slot.label}
                      onChange={(e) =>
                        updateDraft({
                          ...draft,
                          id: 'custom',
                          name: 'ألوان مخصصة',
                          [slot.key]: e.target.value.toUpperCase(),
                        })
                      }
                      className="h-9 w-10 cursor-pointer rounded-lg border border-white/25 bg-transparent p-0.5"
                    />
                  </div>
                </label>
              ))}
            </div>
          </section>
        </div>

        {/* الفوتر وأزرار الحفظ */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brand-accent/20 bg-brand-bg/70 px-5 py-3.5">
          <p className="text-[11px] text-slate-400">
            يتم حفظ اختيارك تلقائياً على متصفحك وينعكس على الكروت، الخلفيات، الثلج، والفيديو.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && onSaveStoreWidePalette && (
              <button
                type="button"
                disabled={savingStore}
                onClick={handleSaveStoreWide}
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-brand-accent/45 bg-brand-surface px-4 text-xs font-bold text-brand-accent transition-colors hover:border-brand-accent disabled:opacity-50"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>{savingStore ? 'جاري الحفظ...' : 'اعتماد الألوان لكل زوار المتجر'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="btn-cyan-gradient min-h-[40px] rounded-xl px-5 text-xs"
            >
              تم، عرض الموقع
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
