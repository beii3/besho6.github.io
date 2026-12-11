import React, { useState } from 'react';
import { ArrowRight, Eye, Lock, Mail, PlayCircle, User, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { AppView, AuthUser } from '../types';
import { signInWithEmail, signInWithGoogle, signUpWithEmail } from '../lib/authService';

interface AuthPageProps {
  mode: 'login' | 'signup';
  requireAuthGate?: boolean;
  storeName?: string;
  onSwitchMode: (mode: AppView) => void;
  onSuccess: (user: AuthUser) => void;
  onEnterGuestMode?: () => void;
  onBackHome: () => void;
  onOpenExplainerVideo?: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  mode,
  requireAuthGate = false,
  storeName = 'بدال برو',
  onSwitchMode,
  onSuccess,
  onEnterGuestMode,
  onBackHome,
  onOpenExplainerVideo,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const isSignup = mode === 'signup';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setLoading(true);

    try {
      if (isSignup) {
        const res = await signUpWithEmail(email, password, fullName);
        if (res.error) {
          setError(res.error);
        } else if (res.needsConfirmation) {
          setInfoMessage(
            'تم إنشاء حسابك! يرجى فحص بريدك الإلكتروني لتأكيد الحساب ثم تسجيل الدخول.'
          );
        } else if (res.user) {
          onSuccess(res.user);
        }
      } else {
        const res = await signInWithEmail(email, password);
        if (res.error) {
          setError(res.error);
        } else if (res.user) {
          onSuccess(res.user);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setInfoMessage(null);
    setLoading(true);
    try {
      const res = await signInWithGoogle();
      if (res.error) {
        setError(res.error);
      } else if (res.user) {
        onSuccess(res.user);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="mx-auto flex min-h-[calc(100vh-74px)] max-w-7xl items-center justify-center px-4 py-10 sm:px-6">
      <div className="glass-card w-full max-w-md rounded-3xl p-6 sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
          {(!requireAuthGate || isSignup) && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setInfoMessage(null);
                if (!requireAuthGate) {
                  onBackHome();
                } else {
                  onSwitchMode('login');
                }
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-brand-accent/25 bg-brand-bg/55 px-3.5 py-2 text-sm text-slate-200 transition-colors hover:border-brand-accent hover:text-brand-accent"
            >
              <ArrowRight className="h-4 w-4" />
              <span>{!requireAuthGate ? 'العودة للمتجر' : 'رجوع'}</span>
            </button>
          )}
          {onOpenExplainerVideo && (
            <button
              type="button"
              onClick={onOpenExplainerVideo}
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand-accent/35 bg-brand-surface/65 px-3.5 py-2 text-xs font-bold text-brand-accent transition-colors hover:border-brand-accent hover:bg-brand-primary/45"
            >
              <PlayCircle className="h-4 w-4" />
              <span>فيديو شرح الموقع والمميزات</span>
            </button>
          )}
        </div>

        <div className="mb-6">
          {requireAuthGate && (
            <div className="mb-3 inline-flex items-center gap-2 rounded-xl border border-brand-accent/35 bg-brand-surface/55 px-3 py-1.5 text-xs font-medium text-brand-accent">
              <Lock className="h-3.5 w-3.5" />
              <span>بوابة الدخول لمتجر {storeName}</span>
            </div>
          )}
          <h1 className="font-display text-3xl font-bold text-white cyan-glow-text">
            {isSignup ? 'إنشاء حساب جديد' : 'تسجيل الدخول'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            {requireAuthGate
              ? isSignup
                ? `أنشئ حسابك الآن للدخول وتصفح أحدث المنتجات والعروض في ${storeName} بأسعار السوق المصري اليوم.`
                : `سجّل دخولك أولاً لعرض جميع المنتجات والأسعار والتسوق في ${storeName}.`
              : isSignup
                ? `سجّل حسابك في متجر ${storeName} لمتابعة طلباتك وإنشاء شجرتك الخاصة ومشاركة الرابط مع أصدقائك.`
                : 'أهلاً بعودتك! سجّل دخولك لمتابعة عربة التسوق وقراءة أمنيات أصدقائك على شجرتك.'}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-2xl border border-red-400/40 bg-red-500/15 p-3.5 text-sm text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
            <span>{error}</span>
          </div>
        )}

        {infoMessage && (
          <div
            role="status"
            className="mb-5 flex items-start gap-2.5 rounded-2xl border border-brand-accent/45 bg-brand-accent/15 p-3.5 text-sm text-brand-text"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
            <span>{infoMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignup && (
            <div>
              <label htmlFor="auth-fullname" className="mb-1.5 block text-sm font-medium text-slate-200">
                الاسم الكامل
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-accent/80" />
                <input
                  id="auth-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: كريم منصور"
                  className="min-h-[46px] w-full rounded-xl border border-brand-accent/25 bg-brand-bg/70 pr-10 pl-4 text-sm text-white placeholder-slate-400 transition-colors focus:border-brand-accent focus:outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1.5 block text-sm font-medium text-slate-200">
              {isSignup ? 'البريد الإلكتروني' : 'البريد الإلكتروني أو اسم المستخدم'}
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-accent/80" />
              <input
                id="auth-email"
                type={isSignup ? 'email' : 'text'}
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="min-h-[46px] w-full rounded-xl border border-brand-accent/25 bg-brand-bg/70 pr-10 pl-4 text-left text-sm text-white placeholder-slate-400 transition-colors focus:border-brand-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="auth-password" className="mb-1.5 block text-sm font-medium text-slate-200">
              كلمة المرور
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-accent/80" />
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="min-h-[46px] w-full rounded-xl border border-brand-accent/25 bg-brand-bg/70 pr-10 pl-4 text-left text-sm text-white placeholder-slate-400 transition-colors focus:border-brand-accent focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn-cyan-gradient min-h-[48px] w-full rounded-xl px-5 py-3 text-base disabled:opacity-60"
          >
            {loading ? 'جاري التنفيذ...' : isSignup ? 'إنشاء الحساب' : 'تسجيل الدخول'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-brand-accent/20" />
          <span className="text-xs text-slate-400">أو</span>
          <div className="h-px flex-1 bg-brand-accent/20" />
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogle}
          className="flex min-h-[46px] w-full items-center justify-center gap-3 rounded-xl border border-brand-accent/30 bg-brand-bg/60 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:border-brand-accent hover:bg-brand-surface/50 disabled:opacity-60"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24">
            <path
              fill="#EA4335"
              d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.9C6.2 7.2 8.9 5 12 5z"
            />
            <path
              fill="#4285F4"
              d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
            />
            <path
              fill="#FBBC05"
              d="M5.3 14.7c-.2-.8-.4-1.7-.4-2.7s.2-1.9.4-2.7L1.6 6.4C.6 8.1 0 10 0 12s.6 3.9 1.6 5.6l3.7-2.9z"
            />
            <path
              fill="#34A853"
              d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.9C3.5 20.4 7.4 23 12 23z"
            />
          </svg>
          <span>المتابعة عبر جوجل</span>
        </button>

        {onEnterGuestMode && (
          <div className="mt-3 space-y-1.5">
            <button
              type="button"
              disabled={loading}
              onClick={onEnterGuestMode}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-brand-accent/40 bg-brand-surface/65 px-4 py-2.5 text-sm font-bold text-brand-accent transition-colors hover:border-brand-accent hover:bg-brand-primary/35 disabled:opacity-60"
            >
              <Eye className="h-4 w-4" />
              <span>الدخول كضيف (تصفح المتجر فقط)</span>
            </button>
            <p className="text-center text-[11px] text-slate-400">
              في وضع الضيف يمكنك تصفح المنتجات والأسعار فقط بدون شراء.
            </p>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-slate-300">
          {isSignup ? 'عندك حساب بالفعل؟ ' : 'مستخدم جديد؟ '}
          <button
            type="button"
            onClick={() => {
              setError(null);
              setInfoMessage(null);
              onSwitchMode(isSignup ? 'login' : 'signup');
            }}
            className="font-bold text-brand-accent hover:underline"
          >
            {isSignup ? 'سجّل دخولك' : 'أنشئ حساباً الآن'}
          </button>
        </p>
      </div>
    </section>
  );
};
