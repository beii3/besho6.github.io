import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Camera, Check, Trash2, User, X, AlertCircle } from 'lucide-react';
import type { AuthUser } from '../types';
import { updateUserProfile } from '../lib/authService';

interface ProfileModalProps {
  open: boolean;
  user: AuthUser;
  onClose: () => void;
  onUpdated: (user: AuthUser) => void;
}

function resizeAvatarToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('الملف المختار ليس صورة صالحة.'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذر معالجة الصورة.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  open,
  user,
  onClose,
  onUpdated,
}) => {
  const [fullName, setFullName] = useState(user.fullName || user.email.split('@')[0]);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatarUrl ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setFullName(user.fullName || user.email.split('@')[0]);
      setAvatarUrl(user.avatarUrl ?? null);
      setError(null);
    }
  }, [open, user]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('يرجى اختيار ملف صورة صالح.');
      return;
    }
    try {
      const dataUrl = await resizeAvatarToDataUrl(file);
      setAvatarUrl(dataUrl);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل الصورة.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await updateUserProfile(user, {
        fullName,
        avatarUrl,
      });
      if (res.error) {
        setError(res.error);
      } else if (res.user) {
        onUpdated(res.user);
        onClose();
      }
    } finally {
      setSaving(false);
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
        aria-label="تعديل الملف الشخصي"
        onClick={(e) => e.stopPropagation()}
        className="glass-card relative w-full max-w-md rounded-3xl p-6 sm:p-7"
      >
        <div className="mb-6 flex items-center justify-between gap-3 border-b border-brand-accent/15 pb-4">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-slate-200 hover:border-brand-accent hover:text-brand-accent"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>رجوع</span>
            </button>
            <h2 className="font-display text-xl font-bold text-white">تعديل الملف الشخصي</h2>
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

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2 rounded-2xl border border-red-400/40 bg-red-500/15 p-3 text-xs text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* صورة الملف الشخصي */}
          <div className="flex flex-col items-center gap-3">
            <div className="relative h-24 w-24 overflow-hidden rounded-full border-2 border-brand-accent/60 bg-brand-surface/70 shadow-[0_0_24px_rgb(var(--brand-accent-rgb)/0.2)]">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={fullName || 'صورة الملف الشخصي'}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <User className="h-10 w-10 text-brand-accent" />
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 rounded-xl border border-brand-accent/45 bg-brand-surface/60 px-3.5 py-2 text-xs font-bold text-brand-accent transition-colors hover:border-brand-accent hover:bg-brand-primary/65"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>{avatarUrl ? 'تغيير الصورة' : 'إضافة صورة'}</span>
              </button>

              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl(null)}
                  className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-red-400/50 hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>إزالة</span>
                </button>
              )}
            </div>
          </div>

          {/* الاسم */}
          <div>
            <label htmlFor="profile-name" className="mb-1.5 block text-sm font-medium text-slate-200">
              الاسم الظاهر في الحساب
            </label>
            <input
              id="profile-name"
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="اكتب اسمك هنا"
              className="min-h-[46px] w-full rounded-xl border border-brand-accent/25 bg-brand-bg/70 px-4 text-sm text-white placeholder-slate-400 transition-colors focus:border-brand-accent focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="btn-cyan-gradient flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl px-5 text-sm disabled:opacity-60"
            >
              <Check className="h-4 w-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] rounded-xl border border-white/15 bg-white/5 px-5 text-sm font-medium text-slate-200 hover:border-brand-accent/50"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
