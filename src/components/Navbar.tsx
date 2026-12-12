import React, { useEffect, useRef, useState } from 'react';
import {
  Bike,
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  Headphones,
  Heart,
  Inbox,
  LogOut,
  Menu,
  Moon,
  Package,
  Palette,
  Pencil,
  PlayCircle,
  RefreshCw,
  Settings,
  ShoppingBag,
  Snowflake,
  Sun,
  TreePine,
  User,
  X,
} from 'lucide-react';
import type { AppView, AuthUser, CategoryMeta, ProductCategory, ThemePalette } from '../types';

interface NavbarProps {
  storeName: string;
  categories: [CategoryMeta, CategoryMeta, CategoryMeta];
  user: AuthUser | null;
  isAdmin?: boolean;
  isGuest?: boolean;
  cartCount: number;
  wishlistCount?: number;
  activeOrderCount?: number;
  hideStoreNav?: boolean;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  snowEnabled?: boolean;
  onToggleSnow?: () => void;
  activePalette?: ThemePalette;
  onOpenPaletteModal?: () => void;
  onOpenExplainerVideo?: () => void;
  onDownloadExplainerVideo?: () => void;
  canToggleCustomerPreview?: boolean;
  previewAsCustomer?: boolean;
  onTogglePreviewAsCustomer?: () => void;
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
  isGuest = false,
  cartCount,
  wishlistCount = 0,
  activeOrderCount = 0,
  hideStoreNav = false,
  theme = 'dark',
  onToggleTheme,
  snowEnabled = true,
  onToggleSnow,
  activePalette,
  onOpenPaletteModal,
  onOpenExplainerVideo,
  onDownloadExplainerVideo,
  canToggleCustomerPreview = false,
  previewAsCustomer = false,
  onTogglePreviewAsCustomer,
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
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const settingsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!accountMenuOpen && !settingsMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (settingsMenuRef.current && !settingsMenuRef.current.contains(e.target as Node)) {
        setSettingsMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountMenuOpen(false);
        setSettingsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [accountMenuOpen, settingsMenuOpen]);

  const handleCategoryClick = (cat: ProductCategory) => {
    setMobileMenuOpen(false);
    onNavigateView('home');
    onSelectCategory(cat);
  };

  const displayName = user ? user.fullName || user.email.split('@')[0] : '';

  const renderSettingsButton = () => (
    <div ref={settingsMenuRef} className="relative flex h-9 shrink-0 items-center">
      <button
        type="button"
        onClick={() => {
          setAccountMenuOpen(false);
          setSettingsMenuOpen((prev) => !prev);
        }}
        aria-expanded={settingsMenuOpen}
        aria-haspopup="menu"
        aria-label="الإعدادات"
        title="إعدادات المظهر والثلج والألوان"
        className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
          settingsMenuOpen
            ? 'border-brand-accent bg-brand-surface text-brand-accent'
            : 'border-brand-accent/25 bg-brand-surface/40 text-slate-100 hover:border-brand-accent/70 hover:bg-brand-surface/80'
        }`}
      >
        <Settings className={`h-4 w-4 shrink-0 text-brand-accent transition-transform duration-300 ${settingsMenuOpen ? 'rotate-45' : ''}`} />
        <span className="hidden xl:inline">الإعدادات</span>
      </button>

      {settingsMenuOpen && (
        <div
          role="menu"
          className="glass-card absolute left-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl p-2 shadow-[0_16px_40px_rgba(0,0,0,0.75)]"
        >
          <p className="px-2.5 py-1.5 text-[11px] font-bold text-brand-accent">
            إعدادات العرض والمظهر
          </p>

          {onToggleTheme && (
            <button
              type="button"
              role="menuitem"
              onClick={onToggleTheme}
              className="flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-right text-xs font-medium text-slate-100 transition-colors hover:bg-brand-surface/80"
            >
              <span className="flex items-center gap-2.5">
                {theme === 'dark' ? (
                  <Moon className="h-4 w-4 text-brand-accent" />
                ) : (
                  <Sun className="h-4 w-4 text-brand-accent" />
                )}
                <span>وضع الإضاءة</span>
              </span>
              <span className="rounded-lg border border-brand-accent/35 bg-brand-bg/60 px-2 py-0.5 text-[11px] font-bold text-brand-accent">
                {theme === 'dark' ? 'ليلي' : 'نهاري'}
              </span>
            </button>
          )}

          {onToggleSnow && (
            <button
              type="button"
              role="menuitem"
              onClick={onToggleSnow}
              className="flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-right text-xs font-medium text-slate-100 transition-colors hover:bg-brand-surface/80"
            >
              <span className="flex items-center gap-2.5">
                <Snowflake className="h-4 w-4 text-brand-accent" />
                <span>تساقط الثلج</span>
              </span>
              <span
                className={`rounded-lg border px-2 py-0.5 text-[11px] font-bold ${
                  snowEnabled
                    ? 'border-brand-accent/50 bg-brand-accent text-brand-bg'
                    : 'border-white/15 bg-white/5 text-slate-300'
                }`}
              >
                {snowEnabled ? 'مفعّل' : 'متوقف'}
              </span>
            </button>
          )}

          {isAdmin &&
            (onOpenPaletteModal ||
              onOpenCustomizer ||
              onDownloadExplainerVideo ||
              (canToggleCustomerPreview && onTogglePreviewAsCustomer)) && (
            <>
              <div className="my-1.5 h-px bg-brand-accent/15" />
              <p className="px-2.5 py-1 text-[11px] font-bold text-brand-accent">
                إعدادات صاحب المتجر
              </p>

              {onOpenPaletteModal && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSettingsMenuOpen(false);
                    onOpenPaletteModal();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-right text-xs font-medium text-slate-100 transition-colors hover:bg-brand-surface/80"
                >
                  <span className="flex items-center gap-2.5">
                    <Palette className="h-4 w-4 text-brand-accent" />
                    <span>ألوان المتجر</span>
                  </span>
                  {activePalette && (
                    <span className="flex items-center gap-1" dir="ltr">
                      <span
                        className="h-3 w-3 rounded-full border border-white/30"
                        style={{ backgroundColor: activePalette.primary }}
                      />
                      <span
                        className="h-3 w-3 rounded-full border border-white/30"
                        style={{ backgroundColor: activePalette.accent }}
                      />
                    </span>
                  )}
                </button>
              )}

              {onOpenCustomizer && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSettingsMenuOpen(false);
                    onOpenCustomizer();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-right text-xs font-medium text-slate-100 transition-colors hover:bg-brand-surface/80"
                >
                  <span className="flex items-center gap-2.5">
                    <RefreshCw className="h-4 w-4 text-brand-accent" />
                    <span>تغيير النشاط التجاري</span>
                  </span>
                  <span className="rounded-lg border border-brand-accent/30 bg-brand-bg/60 px-2 py-0.5 text-[10px] font-bold text-brand-accent">
                    إدارة
                  </span>
                </button>
              )}

              {onDownloadExplainerVideo && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSettingsMenuOpen(false);
                    onDownloadExplainerVideo();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-right text-xs font-medium text-slate-100 transition-colors hover:bg-brand-surface/80"
                >
                  <span className="flex items-center gap-2.5">
                    <Download className="h-4 w-4 text-brand-accent" />
                    <span>تحميل فيديو الشرح (MP4)</span>
                  </span>
                  <span className="rounded-lg border border-brand-accent/30 bg-brand-bg/60 px-2 py-0.5 text-[10px] font-bold text-brand-accent">
                    1080p
                  </span>
                </button>
              )}

              {canToggleCustomerPreview && onTogglePreviewAsCustomer && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSettingsMenuOpen(false);
                    onTogglePreviewAsCustomer();
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-right text-xs font-medium text-slate-100 transition-colors hover:bg-brand-surface/80"
                >
                  <span className="flex items-center gap-2.5">
                    <Eye className="h-4 w-4 text-brand-accent" />
                    <span>معاينة الموقع كعميل عادي</span>
                  </span>
                  <span className="rounded-lg border border-brand-accent/30 bg-brand-bg/60 px-2 py-0.5 text-[10px] font-bold text-brand-accent">
                    تبديل
                  </span>
                </button>
              )}
            </>
          )}

          {!isAdmin && canToggleCustomerPreview && previewAsCustomer && onTogglePreviewAsCustomer && (
            <>
              <div className="my-1.5 h-px bg-brand-accent/15" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSettingsMenuOpen(false);
                  onTogglePreviewAsCustomer();
                }}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-2.5 text-right text-xs font-bold text-brand-accent transition-colors hover:bg-brand-surface/80"
              >
                <span className="flex items-center gap-2.5">
                  <EyeOff className="h-4 w-4" />
                  <span>العودة لوضع المالك</span>
                </span>
                <span className="rounded-lg bg-brand-accent px-2 py-0.5 text-[10px] font-bold text-brand-bg">
                  مفعّل
                </span>
              </button>
            </>
          )}

          {onOpenExplainerVideo && (
            <>
              <div className="my-1.5 h-px bg-brand-accent/15" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSettingsMenuOpen(false);
                  onOpenExplainerVideo();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-right text-xs font-bold text-brand-accent transition-colors hover:bg-brand-surface/80"
              >
                <PlayCircle className="h-4 w-4" />
                <span>فيديو شرح الموقع والمميزات</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-brand-accent/20 bg-brand-bg/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:gap-4">
        {/* شعار المتجر */}
        <button
          type="button"
          onClick={() => {
            onNavigateView('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="inline-flex h-9 shrink-0 items-center gap-2.5 text-right whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand-accent/40 bg-brand-surface/75 shadow-[0_0_20px_rgb(var(--brand-accent-rgb)/0.22)]">
            <Bike className="h-4 w-4 text-brand-accent" />
          </span>
          <span className="text-base font-extrabold tracking-tight text-white sm:text-lg">
            {storeName}
          </span>
        </button>

        {/* روابط الأقسام (ديسكتوب) */}
        {!hideStoreNav && (
          <nav
            aria-label="أقسام المتجر"
            className="hidden h-9 items-center gap-1 rounded-xl border border-brand-accent/20 bg-brand-surface/40 p-1 text-xs font-semibold text-slate-200 lg:flex"
          >
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryClick(cat.id)}
                className="inline-flex h-7 shrink-0 items-center justify-center rounded-lg px-3 whitespace-nowrap transition-colors hover:bg-brand-surface/90 hover:text-brand-accent"
              >
                {cat.label}
              </button>
            ))}
          </nav>
        )}

        {/* السلة وأزرار الحساب والإعدادات */}
        <div className="flex h-9 shrink-0 items-center gap-2">
          {!hideStoreNav && !isGuest && (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`فتح عربة التسوق (${cartCount})`}
              title="عربة التسوق"
              className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand-accent/25 bg-brand-surface/40 text-white transition-colors hover:border-brand-accent/70 hover:bg-brand-surface/80"
            >
              <ShoppingBag className="h-4 w-4 text-brand-accent" />
              {cartCount > 0 && (
                <span className="absolute -top-1.5 -left-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-accent px-1 text-[10px] font-bold text-brand-bg tabular-nums">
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
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#F5C953]/45 bg-brand-surface/55 px-3 text-xs font-bold text-[#F5C953] transition-colors hover:border-[#F5C953] hover:bg-brand-surface/90 whitespace-nowrap"
                >
                  <Inbox className="h-4 w-4 shrink-0" />
                  <span>الطلبات والدعم</span>
                  {inboxBadgeCount > 0 && (
                    <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F5C953] px-1 text-[10px] font-bold text-brand-bg tabular-nums">
                      {inboxBadgeCount}
                    </span>
                  )}
                </button>
              )}
              {!isAdmin && onOpenSupport && (
                <button
                  type="button"
                  onClick={onOpenSupport}
                  title="الدعم المباشر"
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-brand-accent/30 bg-brand-surface/45 px-3 text-xs font-semibold text-brand-accent transition-colors hover:border-brand-accent hover:bg-brand-surface/85 whitespace-nowrap"
                >
                  <Headphones className="h-4 w-4 shrink-0" />
                  <span>الدعم</span>
                </button>
              )}
              <button
                type="button"
                onClick={onScrollToTree}
                title="شجرة الزوار"
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-brand-accent/25 bg-brand-surface/40 px-3 text-xs font-semibold text-brand-accent transition-colors hover:border-brand-accent/70 hover:bg-brand-surface/80 whitespace-nowrap"
              >
                <TreePine className="h-4 w-4 shrink-0" />
                <span>الشجرة</span>
              </button>

              {/* قائمة الحساب (اسم الشخص وصورته) وبجانبه زر الإعدادات مباشرة */}
              <div ref={accountMenuRef} className="relative flex h-9 items-center">
                <button
                  type="button"
                  onClick={() => {
                    setSettingsMenuOpen(false);
                    setAccountMenuOpen((prev) => !prev);
                  }}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  title={displayName}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-xl border border-brand-accent/25 bg-brand-surface/40 px-2.5 text-xs font-semibold text-slate-100 transition-colors hover:border-brand-accent/70 hover:bg-brand-surface/80"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={displayName}
                      className="h-5 w-5 shrink-0 rounded-full border border-brand-accent/50 object-cover"
                    />
                  ) : (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-brand-accent/40 bg-brand-surface">
                      <User className="h-3 w-3 text-brand-accent" />
                    </span>
                  )}
                  <span className="max-w-[84px] truncate">{displayName}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 shrink-0 text-slate-300 transition-transform ${
                      accountMenuOpen ? 'rotate-180 text-brand-accent' : ''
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
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-right text-xs font-medium text-slate-100 transition-colors hover:bg-brand-surface/80 hover:text-brand-accent"
                      >
                        <span className="flex items-center gap-2.5">
                          <Package className="h-4 w-4 text-brand-accent" />
                          <span>طلباتي</span>
                        </span>
                        {activeOrderCount > 0 && (
                          <span className="text-[11px] font-bold text-brand-accent tabular-nums">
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
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-right text-xs font-medium text-slate-100 transition-colors hover:bg-brand-surface/80 hover:text-brand-accent"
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
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-right text-xs font-medium text-slate-100 transition-colors hover:bg-brand-surface/80 hover:text-brand-accent"
                    >
                      <Pencil className="h-4 w-4 text-brand-accent" />
                      <span>تعديل الملف الشخصي</span>
                    </button>

                    <div className="my-1 h-px bg-brand-accent/15" />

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

              {/* زر الإعدادات جنب اسم الشخص وصورته مباشرة */}
              {renderSettingsButton()}
            </div>
          ) : (
            <div className="hidden h-9 items-center gap-2 md:flex">
              {isGuest && (
                <>
                  <button
                    type="button"
                    onClick={onScrollToTree}
                    title="شجرة الزوار"
                    className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-brand-accent/25 bg-brand-surface/40 px-3 text-xs font-semibold text-brand-accent transition-colors hover:border-brand-accent/70 hover:bg-brand-surface/80 whitespace-nowrap"
                  >
                    <TreePine className="h-4 w-4 shrink-0" />
                    <span>الشجرة</span>
                  </button>
                  <span className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-brand-accent/35 bg-brand-surface/55 px-2.5 text-xs font-bold text-brand-accent whitespace-nowrap">
                    <Eye className="h-3.5 w-3.5 shrink-0" />
                    <span>وضع الضيف</span>
                  </span>
                </>
              )}
              <button
                type="button"
                onClick={() => onNavigateView('login')}
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl border border-brand-accent/35 bg-transparent px-3.5 text-xs font-semibold text-white transition-colors hover:border-brand-accent hover:bg-brand-accent/10 whitespace-nowrap"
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
              {renderSettingsButton()}
            </div>
          )}

          {/* زر الإعدادات على الموبايل إذا لم يكن في قائمة الديسكتوب */}
          <div className="flex items-center md:hidden">{renderSettingsButton()}</div>

          {/* زر قائمة الموبايل */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand-accent/25 bg-brand-surface/40 text-white ${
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
          className={`border-t border-brand-accent/15 bg-brand-bg/95 px-4 py-4 ${
            hideStoreNav ? 'md:hidden' : 'lg:hidden'
          }`}
        >
          <div className="flex flex-col gap-2">
            {onOpenExplainerVideo && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenExplainerVideo();
                }}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-brand-accent/40 bg-brand-surface/65 px-4 text-sm font-bold text-brand-accent"
              >
                <PlayCircle className="h-4 w-4" />
                <span>فيديو شرح الموقع والمميزات</span>
              </button>
            )}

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

                <div className="my-2 h-px bg-brand-accent/15 md:hidden" />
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
                        className="h-5 w-5 shrink-0 rounded-full border border-brand-accent/50 object-cover"
                      />
                    ) : (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-brand-accent/40 bg-brand-surface">
                        <User className="h-3 w-3 text-brand-accent" />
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
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#F5C953]/50 bg-brand-surface/75 px-4 text-sm font-bold text-[#F5C953]"
                    >
                      <Inbox className="h-4 w-4" />
                      <span>الطلبات والدعم</span>
                      {inboxBadgeCount > 0 && (
                        <span className="rounded-full bg-[#F5C953] px-2 py-0.5 text-xs font-bold text-brand-bg tabular-nums">
                          {inboxBadgeCount}
                        </span>
                      )}
                    </button>
                  )}
                  {!isAdmin && onOpenSupport && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenSupport();
                      }}
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-brand-accent/40 bg-brand-surface/60 px-4 text-sm font-bold text-brand-accent"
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
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-brand-accent/40 bg-brand-surface/50 px-4 text-sm font-medium text-brand-accent"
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
                      className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-brand-accent/35 bg-brand-surface/50 px-4 text-sm font-medium text-brand-accent"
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
                    <Pencil className="h-4 w-4 text-brand-accent" />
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
                <div className="flex flex-col gap-2.5">
                  {isGuest && (
                    <>
                      <div className="flex items-center justify-center gap-2 rounded-xl border border-brand-accent/35 bg-brand-surface/55 px-3 py-2 text-xs font-bold text-brand-accent">
                        <Eye className="h-3.5 w-3.5 shrink-0" />
                        <span>وضع الضيف · للتصفح فقط (الشراء غير متاح)</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          onScrollToTree();
                        }}
                        className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-brand-accent/40 bg-brand-surface/50 px-4 text-sm font-medium text-brand-accent"
                      >
                        <TreePine className="h-4 w-4" />
                        <span>شجرة الزوار</span>
                      </button>
                    </>
                  )}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onNavigateView('login');
                      }}
                      className="min-h-[44px] rounded-xl border border-brand-accent/40 bg-transparent px-3 text-sm font-medium text-white"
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
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
