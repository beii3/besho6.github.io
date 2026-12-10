import React, { useEffect, useRef, useState } from 'react';
import {
  Bike,
  ChevronDown,
  Headphones,
  Inbox,
  LogOut,
  Menu,
  Moon,
  Pencil,
  RefreshCw,
  ShoppingBag,
  Sun,
  TreePine,
  User,
  X,
} from 'lucide-react';
import type { AppView, AuthUser, CategoryMeta, ProductCategory } from '../types';

interface NavbarProps {
  storeName: string;
  categories: [CategoryMeta, CategoryMeta, CategoryMeta];
  user: AuthUser | null;
  isAdmin?: boolean;
  cartCount: number;
  hideStoreNav?: boolean;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  onNavigateView: (view: AppView) => void;
  onSelectCategory: (category: ProductCategory) => void;
  onOpenCart: () => void;
  onOpenCustomizer?: () => void;
  onOpenInbox?: () => void;
  inboxBadgeCount?: number;
  onOpenSupport?: () => void;
  onOpenProfile?: () => void;
  onScrollToTree: () => void;
  onSignOut: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  storeName,
  categories,
  user,
  isAdmin = false,
  cartCount,
  hideStoreNav = false,
  theme = 'dark',
  onToggleTheme,
  onNavigateView,
  onSelectCategory,
  onOpenCart,
  onOpenCustomizer,
  onOpenInbox,
  inboxBadgeCount = 0,
  onOpenSupport,
  onOpenProfile,
  onScrollToTree,
  onSignOut,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen]);

  const handleCategoryClick = (cat: ProductCategory) => {
    setMobileMenuOpen(false);
    onNavigateView('home');
    onSelectCategory(cat);
  };

  const displayName = user ? user.fullName || user.email.split('@')[0] : '';

  return (
    <header className="sticky top-0 z-40 border-b border-[#34D399]/20 bg-[#040706]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:gap-8">
        {/* شعار المتجر */}
        <button
          type="button"
          onClick={() => {
            onNavigateView('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex shrink-0 items-center gap-2.5 text-right whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#34D399]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#34D399]/40 bg-[#072A1E]/60 shadow-[0_0_16px_rgba(52,211,153,0.28)]">
            <Bike className="h-5 w-5 text-[#34D399]" />
          </span>
          <span className="font-display text-xl font-bold tracking-tight text-white">
            {storeName}
          </span>
        </button>

        {/* روابط الأقسام (ديسكتوب) */}
        {!hideStoreNav && (
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-200 md:flex">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryClick(cat.id)}
                className="whitespace-nowrap shrink-0 transition-colors hover:text-[#34D399] py-1.5"
              >
                {cat.label}
              </button>
            ))}
          </nav>
        )}

        {/* السلة وأزرار الحساب */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
              title={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
              className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#34D399]/30 bg-white/5 px-3 py-2 text-xs font-bold text-slate-100 transition-colors hover:border-[#34D399] whitespace-nowrap shrink-0"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-4 w-4 text-[#F5C953]" />
                  <span className="hidden lg:inline">نهاري</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-[#047857]" />
                  <span className="hidden lg:inline">ليلي</span>
                </>
              )}
            </button>
          )}

          {!hideStoreNav && (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label="فتح عربة التسوق"
              className="relative flex min-h-[42px] items-center gap-2 rounded-xl border border-[#34D399]/30 bg-[#072A1E]/40 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:border-[#34D399]/70 hover:bg-[#072A1E]/70 whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-4 w-4 text-[#34D399]" />
              <span className="hidden sm:inline">السلة</span>
              <span className="tabular-nums text-xs font-bold text-[#34D399]">
                {cartCount}
              </span>
            </button>
          )}

          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              {isAdmin && onOpenInbox && (
                <button
                  type="button"
                  onClick={onOpenInbox}
                  className="relative flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#F5C953]/50 bg-[#072A1E]/75 px-3 py-2 text-xs font-bold text-[#F5C953] transition-colors hover:border-[#F5C953] hover:bg-[#0F5132]/70 whitespace-nowrap shrink-0"
                >
                  <Inbox className="h-3.5 w-3.5" />
                  <span>الطلبات والدعم</span>
                  {inboxBadgeCount > 0 && (
                    <span className="rounded-full bg-[#F5C953] px-1.5 py-0.5 text-[10px] font-bold text-[#040706] tabular-nums">
                      {inboxBadgeCount}
                    </span>
                  )}
                </button>
              )}
              {isAdmin && onOpenCustomizer && (
                <button
                  type="button"
                  onClick={onOpenCustomizer}
                  className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#34D399]/50 bg-[#072A1E]/75 px-3 py-2 text-xs font-bold text-[#34D399] transition-colors hover:border-[#34D399] hover:bg-[#0F5132]/70 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>تبديل النشاط التجاري</span>
                </button>
              )}
              {!isAdmin && onOpenSupport && (
                <button
                  type="button"
                  onClick={onOpenSupport}
                  className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#34D399]/40 bg-[#072A1E]/60 px-3 py-2 text-xs font-bold text-[#34D399] transition-colors hover:border-[#34D399] whitespace-nowrap shrink-0"
                >
                  <Headphones className="h-3.5 w-3.5" />
                  <span>الدعم المباشر</span>
                </button>
              )}
              <button
                type="button"
                onClick={onScrollToTree}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#34D399]/30 bg-[#040706]/60 px-3 py-2 text-xs font-medium text-[#34D399] transition-colors hover:border-[#34D399] whitespace-nowrap shrink-0"
              >
                <TreePine className="h-4 w-4" />
                <span>شجرة الزوار</span>
              </button>

              {/* قائمة الحساب عند الضغط على الاسم */}
              <div ref={accountMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  className="flex min-h-[42px] items-center gap-2 rounded-xl border border-[#34D399]/30 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:border-[#34D399] hover:bg-[#072A1E]/60"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={displayName}
                      className="h-6 w-6 rounded-full object-cover border border-[#34D399]/50"
                    />
                  ) : (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#072A1E] border border-[#34D399]/40">
                      <User className="h-3.5 w-3.5 text-[#34D399]" />
                    </span>
                  )}
                  <span className="max-w-[130px] truncate">{displayName}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-slate-300 transition-transform ${
                      accountMenuOpen ? 'rotate-180 text-[#34D399]' : ''
                    }`}
                  />
                </button>

                {accountMenuOpen && (
                  <div
                    role="menu"
                    className="glass-card absolute left-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-2xl p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.75)]"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onOpenProfile?.();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-xs font-medium text-slate-100 transition-colors hover:bg-[#072A1E]/80 hover:text-[#34D399]"
                    >
                      <Pencil className="h-4 w-4 text-[#34D399]" />
                      <span>تعديل الملف الشخصي</span>
                    </button>

                    <div className="my-1 h-px bg-[#34D399]/15" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onSignOut();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-xs font-medium text-red-300 transition-colors hover:bg-red-500/15 hover:text-red-200"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>تسجيل خروج</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <button
                type="button"
                onClick={() => onNavigateView('login')}
                className="min-h-[42px] rounded-xl border border-[#34D399]/35 bg-transparent px-4 py-2 text-sm font-medium text-white transition-colors hover:border-[#34D399] hover:bg-[#34D399]/10 whitespace-nowrap shrink-0"
              >
                تسجيل دخول
              </button>
              <button
                type="button"
                onClick={() => onNavigateView('signup')}
                className="btn-cyan-gradient min-h-[42px] rounded-xl px-4 py-2 text-sm whitespace-nowrap shrink-0"
              >
                إنشاء حساب
              </button>
            </div>
          )}

          {/* زر قائمة الموبايل */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-[#34D399]/25 bg-white/5 text-white md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* قائمة الموبايل */}
      {mobileMenuOpen && (
        <div className="border-t border-[#34D399]/15 bg-[#040706]/95 px-4 py-4 md:hidden">
          <div className="flex flex-col gap-2">
            {!hideStoreNav && (
              <>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleCategoryClick(cat.id)}
                    className="flex min-h-[44px] items-center justify-between rounded-xl px-3 text-sm font-medium text-slate-100 hover:bg-white/5"
                  >
                    <span>{cat.label}</span>
                  </button>
                ))}

                <div className="my-2 h-px bg-[#34D399]/15" />
              </>
            )}

            {user ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={displayName}
                      className="h-7 w-7 rounded-full object-cover border border-[#34D399]/50"
                    />
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#072A1E] border border-[#34D399]/40">
                      <User className="h-4 w-4 text-[#34D399]" />
                    </span>
                  )}
                  <span className="truncate text-sm font-bold text-white">{displayName}</span>
                </div>

                {isAdmin && onOpenInbox && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenInbox();
                    }}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#F5C953]/50 bg-[#072A1E]/75 px-4 text-sm font-bold text-[#F5C953]"
                  >
                    <Inbox className="h-4 w-4" />
                    <span>الطلبات والدعم</span>
                    {inboxBadgeCount > 0 && (
                      <span className="rounded-full bg-[#F5C953] px-2 py-0.5 text-xs font-bold text-[#040706] tabular-nums">
                        {inboxBadgeCount}
                      </span>
                    )}
                  </button>
                )}
                {isAdmin && onOpenCustomizer && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenCustomizer();
                    }}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#34D399]/50 bg-[#072A1E]/75 px-4 text-sm font-bold text-[#34D399]"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>تبديل النشاط التجاري</span>
                  </button>
                )}
                {!isAdmin && onOpenSupport && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenSupport();
                    }}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#34D399]/40 bg-[#072A1E]/60 px-4 text-sm font-bold text-[#34D399]"
                  >
                    <Headphones className="h-4 w-4" />
                    <span>الدعم المباشر</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onScrollToTree();
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#34D399]/40 bg-[#072A1E]/50 px-4 text-sm font-medium text-[#34D399]"
                >
                  <TreePine className="h-4 w-4" />
                  <span>شجرة الزوار</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenProfile?.();
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-medium text-slate-100"
                >
                  <Pencil className="h-4 w-4 text-[#34D399]" />
                  <span>تعديل الملف الشخصي</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onSignOut();
                  }}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-4 text-sm font-medium text-red-200"
                >
                  <LogOut className="h-4 w-4" />
                  <span>تسجيل خروج</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigateView('login');
                  }}
                  className="min-h-[44px] rounded-xl border border-[#34D399]/40 bg-transparent px-3 text-sm font-medium text-white"
                >
                  تسجيل دخول
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigateView('signup');
                  }}
                  className="btn-cyan-gradient min-h-[44px] rounded-xl px-3 text-sm"
                >
                  إنشاء حساب
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
