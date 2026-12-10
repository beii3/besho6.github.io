import React, { useEffect, useRef, useState } from 'react';
import {
  Bike,
  ChevronDown,
  Headphones,
  Heart,
  Inbox,
  LogOut,
  Menu,
  Moon,
  Package,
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
  wishlistCount?: number;
  activeOrderCount?: number;
  hideStoreNav?: boolean;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  onNavigateView: (view: AppView) => void;
  onSelectCategory: (category: ProductCategory) => void;
  onOpenCart: () => void;
  onOpenMyOrders?: () => void;
  onOpenWishlist?: () => void;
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
  wishlistCount = 0,
  activeOrderCount = 0,
  hideStoreNav = false,
  theme = 'dark',
  onToggleTheme,
  onNavigateView,
  onSelectCategory,
  onOpenCart,
  onOpenMyOrders,
  onOpenWishlist,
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
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:gap-4">
        {/* شعار المتجر */}
        <button
          type="button"
          onClick={() => {
            onNavigateView('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex h-9 shrink-0 items-center gap-2 text-right whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#34D399]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#34D399]/40 bg-[#072A1E]/60 shadow-[0_0_16px_rgba(52,211,153,0.28)]">
            <Bike className="h-4 w-4 text-[#34D399]" />
          </span>
          <span className="font-display pt-0.5 text-base leading-none font-bold tracking-tight text-white sm:text-lg">
            {storeName}
          </span>
        </button>

        {/* روابط الأقسام (ديسكتوب) */}
        {!hideStoreNav && (
          <nav className="hidden h-9 items-center gap-4 text-[13px] font-medium text-slate-200 lg:flex xl:gap-5">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryClick(cat.id)}
                className="inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-lg px-2 leading-none transition-colors hover:text-[#34D399]"
              >
                <span className="pt-[1px]">{cat.label}</span>
              </button>
            ))}
          </nav>
        )}

        {/* السلة وأزرار الحساب */}
        <div className="flex h-9 shrink-0 items-center gap-1.5 sm:gap-2">
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
              title={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#34D399]/30 bg-white/5 text-slate-100 transition-colors hover:border-[#34D399]"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#F5C953]" />
              ) : (
                <Moon className="h-4 w-4 text-[#047857]" />
              )}
            </button>
          )}

          {!hideStoreNav && (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`فتح عربة التسوق (${cartCount})`}
              title="عربة التسوق"
              className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#34D399]/30 bg-[#072A1E]/40 text-white transition-colors hover:border-[#34D399]/70 hover:bg-[#072A1E]/70"
            >
              <ShoppingBag className="h-4 w-4 text-[#34D399]" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -left-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#34D399] px-1 text-[10px] font-bold leading-none text-[#040706] tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          )}

          {user ? (
            <div className="hidden h-9 items-center gap-1.5 md:flex">
              {isAdmin && onOpenInbox && (
                <button
                  type="button"
                  onClick={onOpenInbox}
                  title="الطلبات والدعم"
                  className="relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#F5C953]/50 bg-[#072A1E]/75 px-2.5 text-[11px] font-bold leading-none text-[#F5C953] transition-colors hover:border-[#F5C953] hover:bg-[#0F5132]/70 whitespace-nowrap"
                >
                  <Inbox className="h-3.5 w-3.5 shrink-0" />
                  <span className="pt-[1px]">الطلبات والدعم</span>
                  {inboxBadgeCount > 0 && (
                    <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F5C953] px-1 text-[10px] font-bold leading-none text-[#040706] tabular-nums">
                      {inboxBadgeCount}
                    </span>
                  )}
                </button>
              )}
              {isAdmin && onOpenCustomizer && (
                <button
                  type="button"
                  onClick={onOpenCustomizer}
                  title="تبديل النشاط التجاري"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#34D399]/50 bg-[#072A1E]/75 px-2.5 text-[11px] font-bold leading-none text-[#34D399] transition-colors hover:border-[#34D399] hover:bg-[#0F5132]/70 whitespace-nowrap"
                >
                  <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                  <span className="pt-[1px]">تبديل النشاط</span>
                </button>
              )}
              {!isAdmin && onOpenSupport && (
                <button
                  type="button"
                  onClick={onOpenSupport}
                  title="الدعم المباشر"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#34D399]/40 bg-[#072A1E]/60 px-2.5 text-[11px] font-bold leading-none text-[#34D399] transition-colors hover:border-[#34D399] whitespace-nowrap"
                >
                  <Headphones className="h-3.5 w-3.5 shrink-0" />
                  <span className="pt-[1px]">الدعم</span>
                </button>
              )}
              <button
                type="button"
                onClick={onScrollToTree}
                title="شجرة الزوار"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-[#34D399]/30 bg-[#040706]/60 px-2.5 text-[11px] font-medium leading-none text-[#34D399] transition-colors hover:border-[#34D399] whitespace-nowrap"
              >
                <TreePine className="h-3.5 w-3.5 shrink-0" />
                <span className="pt-[1px]">الشجرة</span>
              </button>

              {/* قائمة الحساب عند الضغط على الاسم */}
              <div ref={accountMenuRef} className="relative flex h-9 items-center">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  title={displayName}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#34D399]/30 bg-white/5 px-2 text-[11px] font-medium leading-none text-slate-100 transition-colors hover:border-[#34D399] hover:bg-[#072A1E]/60"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={displayName}
                      className="h-5 w-5 shrink-0 rounded-full border border-[#34D399]/50 object-cover"
                    />
                  ) : (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#34D399]/40 bg-[#072A1E]">
                      <User className="h-3 w-3 text-[#34D399]" />
                    </span>
                  )}
                  <span className="max-w-[78px] truncate pt-[1px]">{displayName}</span>
                  <ChevronDown
                    className={`h-3 w-3 shrink-0 text-slate-300 transition-transform ${
                      accountMenuOpen ? 'rotate-180 text-[#34D399]' : ''
                    }`}
                  />
                </button>

                {accountMenuOpen && (
                  <div
                    role="menu"
                    className="glass-card absolute left-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-2xl p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.75)]"
                  >
                    {onOpenMyOrders && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onOpenMyOrders();
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-right text-xs font-medium text-slate-100 transition-colors hover:bg-[#072A1E]/80 hover:text-[#34D399]"
                      >
                        <span className="flex items-center gap-2.5">
                          <Package className="h-4 w-4 text-[#34D399]" />
                          <span>طلباتي</span>
                        </span>
                        {activeOrderCount > 0 && (
                          <span className="text-[11px] font-bold text-[#34D399] tabular-nums">
                            {activeOrderCount}
                          </span>
                        )}
                      </button>
                    )}

                    {onOpenWishlist && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onOpenWishlist();
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-right text-xs font-medium text-slate-100 transition-colors hover:bg-[#072A1E]/80 hover:text-[#34D399]"
                      >
                        <span className="flex items-center gap-2.5">
                          <Heart className="h-4 w-4 text-rose-400" />
                          <span>المفضلة</span>
                        </span>
                        {wishlistCount > 0 && (
                          <span className="text-[11px] font-bold text-rose-300 tabular-nums">
                            {wishlistCount}
                          </span>
                        )}
                      </button>
                    )}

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
            <div className="hidden h-9 items-center gap-2 md:flex">
              <button
                type="button"
                onClick={() => onNavigateView('login')}
                className="inline-flex h-9 shrink-0 items-center rounded-xl border border-[#34D399]/35 bg-transparent px-3.5 text-xs font-medium leading-none text-white transition-colors hover:border-[#34D399] hover:bg-[#34D399]/10 whitespace-nowrap"
              >
                <span className="pt-[1px]">تسجيل دخول</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateView('signup')}
                className="btn-cyan-gradient inline-flex h-9 shrink-0 items-center rounded-xl px-3.5 text-xs leading-none whitespace-nowrap"
              >
                <span className="pt-[1px]">إنشاء حساب</span>
              </button>
            </div>
          )}

          {/* زر قائمة الموبايل */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#34D399]/25 bg-white/5 text-white ${
              hideStoreNav ? 'md:hidden' : 'lg:hidden'
            }`}
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* قائمة الموبايل والتابلت */}
      {mobileMenuOpen && (
        <div
          className={`border-t border-[#34D399]/15 bg-[#040706]/95 px-4 py-4 ${
            hideStoreNav ? 'md:hidden' : 'lg:hidden'
          }`}
        >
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

                <div className="my-2 h-px bg-[#34D399]/15 md:hidden" />
              </>
            )}

            <div className="md:hidden">
            {user ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={displayName}
                      className="h-5 w-5 shrink-0 rounded-full border border-[#34D399]/50 object-cover"
                    />
                  ) : (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#34D399]/40 bg-[#072A1E]">
                      <User className="h-3 w-3 text-[#34D399]" />
                    </span>
                  )}
                  <span className="truncate text-xs font-bold text-white">{displayName}</span>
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
                {onOpenMyOrders && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenMyOrders();
                    }}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#34D399]/35 bg-[#072A1E]/50 px-4 text-sm font-medium text-[#34D399]"
                  >
                    <Package className="h-4 w-4" />
                    <span>طلباتي {activeOrderCount > 0 ? `(${activeOrderCount})` : ''}</span>
                  </button>
                )}
                {onOpenWishlist && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenWishlist();
                    }}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-medium text-slate-100"
                  >
                    <Heart className="h-4 w-4 text-rose-400" />
                    <span>المفضلة {wishlistCount > 0 ? `(${wishlistCount})` : ''}</span>
                  </button>
                )}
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
        </div>
      )}
    </header>
  );
};
