import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Pencil, RotateCw, TreePine, Users } from 'lucide-react';
import type { TreeVisitorBadge } from '../types';

const TreeScene3D = lazy(() => import('./TreeScene3D'));

interface DecorateTreeSectionProps {
  visitors: TreeVisitorBadge[];
  currentUserId?: string;
  onEditMyProfile: () => void;
}

export const DecorateTreeSection: React.FC<DecorateTreeSectionProps> = ({
  visitors,
  currentUserId,
  onEditMyProfile,
}) => {
  const sectionRef = useRef<HTMLElement>(null);
  const [shouldLoad3D, setShouldLoad3D] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || shouldLoad3D) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad3D(true);
          observer.disconnect();
        }
      },
      { rootMargin: '260px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldLoad3D]);

  return (
    <section
      id="decorate-tree"
      ref={sectionRef}
      className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20"
    >
      {/* بطاقة شجرة الشتاء التفاعلية بنفس طابع لوحة الألوان المريحة */}
      <div className="tree-showcase-card relative overflow-hidden rounded-3xl border border-brand-accent/30 bg-gradient-to-l from-brand-bg via-brand-surface to-brand-primary/45 shadow-[0_24px_64px_-16px_rgba(0,0,0,0.55)]">
        {/* توهج زيتوني وذهبي هادئ في الخلفية */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_24%_48%,rgb(var(--brand-accent-rgb)/0.16),transparent_55%),radial-gradient(circle_at_80%_20%,rgb(var(--brand-primary-rgb)/0.28),transparent_50%)]"
        />

        <div className="relative grid grid-cols-1 items-center lg:grid-cols-12">
          {/* العمود النصي على اليمين */}
          <div className="space-y-6 p-7 sm:p-10 lg:col-span-5 lg:p-12">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#F5C953]/45 bg-brand-bg/60 px-4 py-1.5 text-xs font-bold tracking-wide text-[#F5C953]">
              <TreePine className="h-3.5 w-3.5" />
              <span>شجرة الزوار · تحديث تلقائي</span>
            </div>

            <h2 className="font-display text-3xl font-bold leading-[1.2] text-white sm:text-5xl">
              شجرة أصدقاء وزوار المتجر
            </h2>

            <p className="text-base leading-relaxed text-slate-200/90 sm:text-lg">
              أي زائر يدخل الموقع يظهر اسمه وصورته تلقائياً على الشجرة، وإذا عدّلت اسمك أو صورتك من ملفك الشخصي تتحدث على الشجرة فوراً.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={onEditMyProfile}
                className="flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#F5C953] px-6 py-3 text-sm font-bold text-[#111807] shadow-[0_10px_28px_-6px_rgba(245,201,83,0.45)] transition-colors hover:bg-[#fbd56d]"
              >
                <Pencil className="h-4 w-4" />
                <span>تعديل اسمي وصورتي</span>
              </button>

              <div className="flex items-center gap-2 text-sm font-medium text-[#F5C953]">
                <Users className="h-4 w-4" />
                <span className="tabular-nums">{visitors.length} زائر على الشجرة</span>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1 text-xs text-slate-300/85">
              <RotateCw className="h-3.5 w-3.5 text-brand-accent" />
              <span>اسحب الشجرة يميناً أو يساراً لتدويرها 360 درجة ومشاهدة جميع الأسماء والصور</span>
            </div>
          </div>

          {/* مشهد الشجرة الشتوية على اليسار */}
          <div className="relative lg:col-span-7">
            {shouldLoad3D ? (
              <Suspense
                fallback={
                  <div className="flex h-[460px] flex-col items-center justify-center gap-3 sm:h-[540px]">
                    <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#F5C953]/30 border-t-[#F5C953]" />
                    <p className="text-sm text-slate-200">جاري تجهيز الشجرة...</p>
                  </div>
                }
              >
                <TreeScene3D visitors={visitors} currentUserId={currentUserId} />
              </Suspense>
            ) : (
              <div className="flex h-[460px] flex-col items-center justify-center gap-3 sm:h-[540px]">
                <TreePine className="h-10 w-10 text-[#F5C953]" />
                <p className="text-sm text-slate-200">يتم تجهيز الشجرة عند الاقتراب...</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
