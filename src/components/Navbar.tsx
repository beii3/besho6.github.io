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
    <header className="sticky top-0 z-40 border-b border-[#C084FC]/20 bg-[#080312]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:gap-4">
        {/* شعار المتجر */}
        <button
          type="button"
          onClick={() => {
            onNavigateView('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex h-9 shrink-0 items-center gap-2.5 text-right whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C084FC]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C084FC]/40 bg-[#1B0936]/70 shadow-[0_0_16px_rgba(192,132,252,0.24)]">
            <Bike className="h-4 w-4 text-[#C084FC]" />
          </span>
          <span className="text-base font-extrabold tracking-tight text-white sm:text-lg">
            {storeName}
          </span>
        </button>

        {/* روابط الأقسام (ديسكتوب) */}
        {!hideStoreNav && (
          <nav
            aria-label="أقسام المتجر"
            className="hidden h-9 items-center gap-1 rounded-xl border border-[#C084FC]/20 bg-[#1B0936]/35 p-1 text-xs font-semibold text-slate-200 lg:flex"
          >
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryClick(cat.id)}
                className="inline-flex h-7 shrink-0 items-center justify-center rounded-lg px-3 whitespace-nowrap transition-colors hover:bg-[#1B0936]/90 hover:text-[#C084FC]"
              >
                {cat.label}
              </button>
            ))}
          </nav>
        )}

        {/* السلة وأزرار الحساب */}
        <div className="flex h-9 shrink-0 items-center gap-2">
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي'}
              title={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C084FC]/25 bg-[#1B0936]/40 text-slate-100 transition-colors hover:border-[#C084FC]/70 hover:bg-[#1B0936]/80"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#F5C953]" />
              ) : (
                <Moon className="h-4 w-4 text-[#6D28D9]" />
              )}
            </button>
          )}

          {!hideStoreNav && (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`فتح عربة التسوق (${cartCount})`}
              title="عربة التسوق"
              className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C084FC]/25 bg-[#1B0936]/40 text-white transition-colors hover:border-[#C084FC]/70 hover:bg-[#1B0936]/80"
            >
              <ShoppingBag className="h-4 w-4 text-[#C084FC]" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -left-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C084FC] px-1 text-[10px] font-bold text-[#080312] tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          )}

          {user ? (
            <div className="hidden h-9 items-center gap-2 md:flex">
              {isAdmin && onOpenInbox && (
                <button
                  type="button"
                  onClick={onOpenInbox}
                  title="الطلبات والدعم"
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#F5C953]/45 bg-[#1B0936]/55 px-3 text-xs font-bold text-[#F5C953] transition-colors hover:border-[#F5C953] hover:bg-[#1B0936]/90 whitespace-nowrap"
                >
                  <Inbox className="h-4 w-4 shrink-0" />
                  <span>الطلبات والدعم</span>
                  {inboxBadgeCount > 0 && (
                    <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F5C953] px-1 text-[10px] font-bold text-[#080312] tabular-nums">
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
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#C084FC]/30 bg-[#1B0936]/45 px-3 text-xs font-semibold text-[#C084FC] transition-colors hover:border-[#C084FC] hover:bg-[#1B0936]/85 whitespace-nowrap"
                >
                  <RefreshCw className="h-4 w-4 shrink-0" />
                  <span>تبديل النشاط</span>
                </button>
              )}
              {!isAdmin && onOpenSupport && (
                <button
                  type="button"
                  onClick={onOpenSupport}
                  title="الدعم المباشر"
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#C084FC]/30 bg-[#1B0936]/45 px-3 text-xs font-semibold text-[#C084FC] transition-colors hover:border-[#C084FC] hover:bg-[#1B0936]/85 whitespace-nowrap"
                >
                  <Headphones className="h-4 w-4 shrink-0" />
                  <span>الدعم</span>
                </button>
              )}
              <button
                type="button"
                onClick={onScrollToTree}
                title="شجرة الزوار"
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#C084FC]/25 bg-[#1B0936]/40 px-3 text-xs font-semibold text-[#C084FC] transition-colors hover:border-[#C084FC]/70 hover:bg-[#1B0936]/80 whitespace-nowrap"
              >
                <TreePine className="h-4 w-4 shrink-0" />
                <span>الشجرة</span>
              </button>

              {/* قائمة الحساب عند الضغط على الاسم */}
              <div ref={accountMenuRef} className="relative flex h-9 items-center">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((prev) => !prev)}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  title={displayName}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#C084FC]/25 bg-[#1B0936]/40 px-2.5 text-xs font-semibold text-slate-100 transition-colors hover:border-[#C084FC]/70 hover:bg-[#1B0936]/80"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={displayName}
                      className="h-5 w-5 shrink-0 rounded-full border border-[#C084FC]/50 object-cover"
                    />
                  ) : (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#C084FC]/40 bg-[#1B0936]">
                      <User className="h-3 w-3 text-[#C084FC]" />
                    </span>
                  )}
                  <span className="max-w-[84px] truncate">{displayName}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-slate-300 transition-transform ${
                      accountMenuOpen ? 'rotate-180 text-[#C084FC]' : ''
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
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-right text-xs font-medium text-slate-100 transition-colors hover:bg-[#1B0936]/80 hover:text-[#C084FC]"
                      >
                        <span className="flex items-center gap-2.5">
                          <Package className="h-4 w-4 text-[#C084FC]" />
                          <span>طلباتي</span>
                        </span>
                        {activeOrderCount > 0 && (
                          <span className="text-[11px] font-bold text-[#C084FC] tabular-nums">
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
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-right text-xs font-medium text-slate-100 transition-colors hover:bg-[#1B0936]/80 hover:text-[#C084FC]"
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
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-xs font-medium text-slate-100 transition-colors hover:bg-[#1B0936]/80 hover:text-[#C084FC]"
                    >
                      <Pencil className="h-4 w-4 text-[#C084FC]" />
                      <span>تعديل الملف الشخصي</span>
                    </button>

                    <div className="my-1 h-px bg-[#C084FC]/15" />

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
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl border border-[#C084FC]/35 bg-transparent px-3.5 text-xs font-semibold text-white transition-colors hover:border-[#C084FC] hover:bg-[#C084FC]/10 whitespace-nowrap"
              >
                تسجيل دخول
              </button>
              <button
                type="button"
                onClick={() => onNavigateView('signup')}
                className="btn-cyan-gradient inline-flex h-9 shrink-0 items-center justify-center rounded-xl px-3.5 text-xs whitespace-nowrap"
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
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C084FC]/25 bg-[#1B0936]/40 text-white ${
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
          className={`border-t border-[#C084FC]/15 bg-[#080312]/95 px-4 py-4 ${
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

                <div className="my-2 h-px bg-[#C084FC]/15 md:hidden" />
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
                      className="h-5 w-5 shrink-0 rounded-full border border-[#C084FC]/50 object-cover"
                    />
                  ) : (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#C084FC]/40 bg-[#1B0936]">
                      <User className="h-3 w-3 text-[#C084FC]" />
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
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#F5C953]/50 bg-[#1B0936]/75 px-4 text-sm font-bold text-[#F5C953]"
                  >
                    <Inbox className="h-4 w-4" />
                    <span>الطلبات والدعم</span>
                    {inboxBadgeCount > 0 && (
                      <span className="rounded-full bg-[#F5C953] px-2 py-0.5 text-xs font-bold text-[#080312] tabular-nums">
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
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#C084FC]/50 bg-[#1B0936]/75 px-4 text-sm font-bold text-[#C084FC]"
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
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#C084FC]/40 bg-[#1B0936]/60 px-4 text-sm font-bold text-[#C084FC]"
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
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#C084FC]/40 bg-[#1B0936]/50 px-4 text-sm font-medium text-[#C084FC]"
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
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#C084FC]/35 bg-[#1B0936]/50 px-4 text-sm font-medium text-[#C084FC]"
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
                  <Pencil className="h-4 w-4 text-[#C084FC]" />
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
                  className="min-h-[44px] rounded-xl border border-[#C084FC]/40 bg-transparent px-3 text-sm font-medium text-white"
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
