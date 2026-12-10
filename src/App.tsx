import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Bike,
  Check,
  Compass,
  Headphones,
  Headset,
  Inbox,
  Phone,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  Wrench,
} from 'lucide-react';
import type {
  AppView,
  AuthUser,
  CartItem,
  Product,
  ProductCategory,
  StoreConfig,
  StoreOrder,
  SupportMessage,
  SupportThread,
  TreeVisitorBadge,
} from './types';
import { FORMAT_PRICE } from './data/products';
import {
  fetchRemoteStoreConfig,
  loadSavedStoreConfig,
  persistStoreConfig,
  saveStoreConfig,
} from './data/storeTemplates';
import { getCurrentUser, isAdminUser, signOutUser, subscribeToAuth } from './lib/authService';
import { clearCartItems, loadCartItems, upsertCartItem } from './lib/cartService';
import {
  connectSupportSocket,
  fetchAdminOrders,
  fetchAdminSupportThreads,
  fetchMySupportThread,
  SUPPORT_PHONE,
} from './lib/orderSupportService';
import { fetchTreeVisitors, syncVisitorToTree } from './lib/treeVisitorService';
import { Navbar } from './components/Navbar';
import { AuthPage } from './components/AuthPage';
import { CartDrawer } from './components/CartDrawer';
import { ProductModal } from './components/ProductModal';
import { DecorateTreeSection } from './components/DecorateTreeSection';
import { StoreCustomizerModal } from './components/StoreCustomizerModal';
import { ProfileModal } from './components/ProfileModal';
import { OwnerInboxModal } from './components/OwnerInboxModal';
import { SupportChatDrawer } from './components/SupportChatDrawer';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(() => loadSavedStoreConfig());
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'all'>('all');
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [addedToastId, setAddedToastId] = useState<string | null>(null);
  const [activeProductModal, setActiveProductModal] = useState<Product | null>(null);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [supportChatOpen, setSupportChatOpen] = useState(false);
  const [adminOrders, setAdminOrders] = useState<StoreOrder[]>([]);
  const [adminThreads, setAdminThreads] = useState<SupportThread[]>([]);
  const [customerMessages, setCustomerMessages] = useState<SupportMessage[]>([]);
  const [treeVisitors, setTreeVisitors] = useState<TreeVisitorBadge[]>([]);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('laqta_theme_v1') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('laqta_theme_v1', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const productsSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 360);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const isAdmin = isAdminUser(user);

  useEffect(() => {
    let mounted = true;
    getCurrentUser()
      .then((u) => {
        if (mounted) setUser(u);
      })
      .finally(() => {
        if (mounted) setAuthLoading(false);
      });
    fetchRemoteStoreConfig().then((remote) => {
      if (mounted && remote) {
        setStoreConfig(remote);
        setSelectedCategory((curr) =>
          curr === 'all' || remote.categories.some((c) => c.id === curr) ? curr : 'all'
        );
      }
    });
    const refreshSharedStoreConfig = () => {
      if (document.visibilityState === 'hidden') return;
      fetchRemoteStoreConfig().then((remote) => {
        if (mounted && remote) {
          setStoreConfig(remote);
          setSelectedCategory((curr) =>
            curr === 'all' || remote.categories.some((c) => c.id === curr) ? curr : 'all'
          );
        }
      });
    };
    window.addEventListener('focus', refreshSharedStoreConfig);
    document.addEventListener('visibilitychange', refreshSharedStoreConfig);

    const unsubscribe = subscribeToAuth((nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
      if (!isAdminUser(nextUser)) {
        setCustomizerOpen(false);
      }
    });
    return () => {
      mounted = false;
      window.removeEventListener('focus', refreshSharedStoreConfig);
      document.removeEventListener('visibilitychange', refreshSharedStoreConfig);
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;
    loadCartItems(user).then((items) => {
      if (active) setCartItems(items);
    });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    let active = true;
    if (!user) {
      fetchTreeVisitors().then((list) => {
        if (active) setTreeVisitors(list);
      });
    } else {
      syncVisitorToTree(user).then((list) => {
        if (active) setTreeVisitors(list);
      });
    }
    return () => {
      active = false;
    };
  }, [user?.id, user?.email, user?.fullName, user?.avatarUrl]);

  useEffect(() => {
    document.title = `${storeConfig.storeName} | التسوق الإلكتروني`;
  }, [storeConfig.storeName]);

  useEffect(() => {
    if (!user) {
      setAdminOrders([]);
      setAdminThreads([]);
      setCustomerMessages([]);
      setInboxOpen(false);
      setSupportChatOpen(false);
      return;
    }

    let active = true;
    const myThreadId = user.id || user.email.trim().toLowerCase();

    const loadInitialSupportAndOrders = () => {
      if (isAdmin) {
        fetchAdminOrders(user).then((orders) => {
          if (active) setAdminOrders(orders);
        });
        fetchAdminSupportThreads(user).then((threads) => {
          if (active) setAdminThreads(threads);
        });
      } else {
        fetchMySupportThread(user).then((thread) => {
          if (active) setCustomerMessages(thread?.messages ?? []);
        });
      }
    };

    loadInitialSupportAndOrders();

    const disconnect = connectSupportSocket(user, {
      onOrderCreated: (order) => {
        if (!isAdmin) return;
        setAdminOrders((prev) =>
          prev.some((o) => o.id === order.id) ? prev : [order, ...prev]
        );
      },
      onOrderUpdated: (order) => {
        if (!isAdmin) return;
        setAdminOrders((prev) => prev.map((o) => (o.id === order.id ? order : o)));
      },
      onSupportMessage: (payload) => {
        if (isAdmin && payload.thread) {
          const incoming = payload.thread;
          setAdminThreads((prev) => {
            const others = prev.filter((t) => t.threadId !== incoming.threadId);
            return [incoming, ...others].sort(
              (a, b) =>
                new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
            );
          });
        } else if (!isAdmin && payload.threadId === myThreadId) {
          setCustomerMessages((prev) =>
            prev.some((m) => m.id === payload.message.id) ? prev : [...prev, payload.message]
          );
        }
      },
      onThreadUpdated: (thread) => {
        if (!isAdmin) return;
        setAdminThreads((prev) =>
          prev.map((t) => (t.threadId === thread.threadId ? thread : t))
        );
      },
      onStoreConfigUpdated: (nextConfig) => {
        saveStoreConfig(nextConfig);
        setStoreConfig(nextConfig);
        setSelectedCategory('all');
        setActiveProductModal((curr) =>
          curr && nextConfig.products.some((p) => p.id === curr.id) ? curr : null
        );
      },
      onReconnect: () => {
        loadInitialSupportAndOrders();
        fetchRemoteStoreConfig().then((remote) => {
          if (active && remote) setStoreConfig(remote);
        });
      },
    });

    return () => {
      active = false;
      disconnect();
    };
  }, [user?.id, user?.email, isAdmin]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    if (inboxOpen && isAdmin) {
      fetchAdminOrders(user).then((orders) => {
        if (active) setAdminOrders(orders);
      });
      fetchAdminSupportThreads(user).then((threads) => {
        if (active) setAdminThreads(threads);
      });
    } else if (supportChatOpen && !isAdmin) {
      fetchMySupportThread(user).then((thread) => {
        if (active && thread) setCustomerMessages(thread.messages);
      });
    }
    return () => {
      active = false;
    };
  }, [inboxOpen, supportChatOpen, user?.id, user?.email, isAdmin]);

  const handleScrollToProducts = (category?: ProductCategory | 'all') => {
    if (category) setSelectedCategory(category);
    setView('home');
    window.setTimeout(() => {
      productsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const handleScrollToTree = () => {
    setView('home');
    window.setTimeout(() => {
      document.getElementById('decorate-tree')?.scrollIntoView({ behavior: 'smooth' });
    }, 50);
  };

  const handleAddToCart = async (productId: string) => {
    const existing = cartItems.find((i) => i.productId === productId);
    const nextQty = (existing?.quantity ?? 0) + 1;
    const updated = await upsertCartItem(user, productId, nextQty);
    setCartItems(updated);
    setAddedToastId(productId);
    window.setTimeout(() => {
      setAddedToastId((curr) => (curr === productId ? null : curr));
    }, 1400);
  };

  const handleUpdateCartQuantity = async (productId: string, quantity: number) => {
    const updated = await upsertCartItem(user, productId, quantity);
    setCartItems(updated);
  };

  const handleClearCart = async () => {
    await clearCartItems(user);
    setCartItems([]);
  };

  const handleApplyStoreConfig = async (nextConfig: StoreConfig): Promise<string | null> => {
    if (!isAdmin) return 'غير مصرح لك بتعديل نشاط المتجر.';
    setStoreConfig(nextConfig);
    setSelectedCategory('all');
    const res = await persistStoreConfig(nextConfig, user);
    return res.error;
  };

  const totalCartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const inboxBadgeCount =
    adminOrders.filter((o) => o.status === 'new').length +
    adminThreads.reduce((sum, t) => sum + (t.unreadByOwner || 0), 0);

  const visibleProducts =
    selectedCategory === 'all'
      ? storeConfig.products
      : storeConfig.products.filter((p) => p.category === selectedCategory);

  const categoryIcons = [
    <Bike key="c0" className="h-6 w-6 text-[#34D399]" />,
    <Compass key="c1" className="h-6 w-6 text-[#34D399]" />,
    <Wrench key="c2" className="h-6 w-6 text-[#34D399]" />,
  ];

  const renderWhyIcon = (icon: 'shield' | 'truck' | 'headset') => {
    if (icon === 'shield') return <ShieldCheck className="h-6 w-6 text-[#34D399]" />;
    if (icon === 'truck') return <Truck className="h-6 w-6 text-[#34D399]" />;
    return <Headset className="h-6 w-6 text-[#34D399]" />;
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* 1. الشريط العلوي */}
      <Navbar
        storeName={storeConfig.storeName}
        categories={storeConfig.categories}
        user={user}
        isAdmin={isAdmin}
        cartCount={totalCartCount}
        hideStoreNav={!user}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onNavigateView={setView}
        onSelectCategory={(cat) => handleScrollToProducts(cat)}
        onOpenCart={() => setCartOpen(true)}
        onOpenCustomizer={() => setCustomizerOpen(true)}
        onOpenInbox={() => setInboxOpen(true)}
        inboxBadgeCount={inboxBadgeCount}
        onOpenSupport={() => setSupportChatOpen(true)}
        onOpenProfile={() => setProfileModalOpen(true)}
        onScrollToTree={handleScrollToTree}
        onSignOut={async () => {
          await signOutUser();
          setUser(null);
          setCartOpen(false);
          setActiveProductModal(null);
          setCustomizerOpen(false);
          setProfileModalOpen(false);
          setInboxOpen(false);
          setSupportChatOpen(false);
          setView('login');
        }}
      />

      <main className="flex-1">
        {authLoading ? (
          <div className="flex min-h-[calc(100vh-140px)] flex-col items-center justify-center gap-3 px-4">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#34D399]/25 border-t-[#34D399]" />
            <p className="text-sm text-slate-300">جاري التحقق من الحساب...</p>
          </div>
        ) : !user || view === 'login' || view === 'signup' ? (
          <AuthPage
            mode={view === 'signup' ? 'signup' : 'login'}
            requireAuthGate={!user}
            storeName={storeConfig.storeName}
            onSwitchMode={(next) => setView(next)}
            onSuccess={(loggedUser) => {
              setUser(loggedUser);
              setView('home');
            }}
            onBackHome={() => setView('home')}
          />
        ) : (
          <>
            {/* 2. Hero Section */}
            <section className="mx-auto max-w-7xl px-4 pt-10 pb-14 sm:px-6 lg:pt-16 lg:pb-20">
              <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
                <div className="space-y-6 lg:col-span-6">
                  <p className="text-sm font-medium text-[#34D399]">
                    {storeConfig.storeName} · جودة أصلية وضمان معتمد
                  </p>
                  <h1 className="font-display text-4xl font-bold leading-[1.2] text-white sm:text-5xl lg:text-6xl cyan-glow-text">
                    {storeConfig.heroTitle}
                  </h1>
                  <p className="max-w-xl text-base leading-relaxed text-slate-200 sm:text-lg">
                    {storeConfig.heroDescription}
                  </p>
                  <div className="flex flex-wrap items-center gap-3.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleScrollToProducts('all')}
                      className="btn-cyan-gradient min-h-[50px] rounded-2xl px-8 py-3.5 text-base whitespace-nowrap shrink-0"
                    >
                      {storeConfig.heroCta}
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="glass-card relative overflow-hidden rounded-3xl p-2.5 sm:p-3">
                    <div className="overflow-hidden rounded-2xl bg-[#040706]">
                      <img
                        src={storeConfig.heroImage}
                        alt={storeConfig.heroTitle}
                        referrerPolicy="no-referrer"
                        className="aspect-[4/3] w-full object-cover"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 3. التصنيفات */}
            <section id="categories" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14">
              <div className="mb-8 flex items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                    التصنيفات الرئيسية
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-300">
                    اختر القسم المناسب للوصول السريع إلى المنتجات
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                {storeConfig.categories.map((cat, idx) => {
                  const count = storeConfig.products.filter((p) => p.category === cat.id).length;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleScrollToProducts(cat.id)}
                      className="glass-card glass-card-hover flex flex-col items-start justify-between rounded-3xl p-6 text-right"
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#34D399]/35 bg-[#072A1E]/50">
                          {categoryIcons[idx]}
                        </span>
                        <span className="text-xs font-medium text-[#34D399] tabular-nums">
                          {count} منتجات
                        </span>
                      </div>
                      <div className="mt-5">
                        <h3 className="font-display text-xl font-bold text-white">
                          {cat.label}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
                          {cat.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 4. منتجات مميزة */}
            <section
              id="featured-products"
              ref={productsSectionRef}
              className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16"
            >
              <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                    منتجات مميزة
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-300">
                    أفضل الاختيارات بأعلى جودة وأداء موثوق
                  </p>
                </div>

                {/* أزرار تصفية التصنيفات */}
                <div className="flex flex-wrap items-center gap-2">
                  {selectedCategory !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('all')}
                      className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#34D399]/35 bg-[#072A1E]/55 px-3.5 py-1.5 text-xs font-bold text-[#34D399] hover:border-[#34D399]"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                      <span>رجوع لكل المنتجات</span>
                    </button>
                  )}
                  <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#34D399]/20 bg-[#040706]/55 p-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('all')}
                      className={`min-h-[38px] rounded-xl px-4 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                        selectedCategory === 'all'
                          ? 'bg-[#34D399] text-[#040706]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      الكل
                    </button>
                    {storeConfig.categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`min-h-[38px] rounded-xl px-4 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                          selectedCategory === cat.id
                            ? 'bg-[#34D399] text-[#040706]'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {visibleProducts.map((product) => {
                  const isAdded = addedToastId === product.id;
                  return (
                    <article
                      key={product.id}
                      className="glass-card glass-card-hover flex flex-col overflow-hidden rounded-3xl"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveProductModal(product)}
                        className="block w-full overflow-hidden bg-[#040706] text-right"
                      >
                        <img
                          src={product.image}
                          alt={product.name}
                          referrerPolicy="no-referrer"
                          className="aspect-[4/3] w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                        />
                      </button>

                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-slate-300">
                            <span className="text-[#34D399]">{product.categoryLabel}</span>
                            {product.badge && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{product.badge}</span>
                              </>
                            )}
                          </div>

                          <h3 className="mt-2 font-display text-lg font-bold text-white">
                            <button
                              type="button"
                              onClick={() => setActiveProductModal(product)}
                              className="text-right hover:text-[#34D399] transition-colors"
                            >
                              {product.name}
                            </button>
                          </h3>

                          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                            {product.shortSpec}
                          </p>
                        </div>

                        <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#34D399]/15 pt-4">
                          <span className="text-lg font-bold text-[#34D399] tabular-nums">
                            {FORMAT_PRICE(product.price)}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleAddToCart(product.id)}
                            className="btn-cyan-gradient flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs whitespace-nowrap shrink-0"
                          >
                            {isAdded ? (
                              <>
                                <Check className="h-4 w-4" />
                                <span>تمت الإضافة</span>
                              </>
                            ) : (
                              <>
                                <ShoppingBag className="h-4 w-4" />
                                <span>أضف للسلة</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* 5. ليه تشتري منا */}
            <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
              <div className="mb-8 text-center">
                <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                  ليه تشتري منا؟
                </h2>
                <p className="mt-2 text-sm text-slate-300">
                  التزام كامل بالجودة والأمان قبل وبعد الشراء
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {storeConfig.whyUs.map((item) => (
                  <div key={item.id} className="glass-card rounded-3xl p-6">
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#34D399]/35 bg-[#072A1E]/55">
                      {renderWhyIcon(item.icon)}
                    </div>
                    <h3 className="font-display text-xl font-bold text-white">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">
                      {item.description}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* 6. آراء العملاء */}
            <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
              <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                    آراء العملاء
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-300">
                    تجارب حقيقية من عملائنا وشركائنا
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {storeConfig.testimonials.map((t) => (
                  <blockquote key={t.id} className="glass-card flex flex-col justify-between rounded-3xl p-6">
                    <div>
                      <p className="text-xs font-medium text-[#34D399]">{t.metric}</p>
                      <p className="mt-3 text-sm leading-relaxed text-slate-100">
                        “{t.quote}”
                      </p>
                    </div>
                    <footer className="mt-5 border-t border-[#34D399]/15 pt-4">
                      <p className="text-sm font-bold text-white">{t.name}</p>
                      <p className="mt-0.5 text-xs text-slate-400">{t.role}</p>
                    </footer>
                  </blockquote>
                ))}
              </div>
            </section>

            {/* 7. القسم الأخير (قبل الفوتر المختصر): شجرة الزوار التفاعلية */}
            <DecorateTreeSection
              visitors={treeVisitors}
              currentUserId={user.id || user.email.trim().toLowerCase()}
              onEditMyProfile={() => setProfileModalOpen(true)}
            />

            {/* شريط عائم للدعم المباشر / الطلبات وزر رجوع للأعلى فوق الفوتر */}
            {view === 'home' && (
              <div className="pointer-events-none sticky bottom-5 z-30 mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 pb-5 sm:px-6">
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setInboxOpen(true)}
                    className="pointer-events-auto flex h-11 items-center gap-2 rounded-2xl border border-[#F5C953]/55 bg-[#040706]/95 px-4 text-xs font-bold text-[#F5C953] shadow-[0_8px_24px_rgba(0,0,0,0.65)] transition-all hover:border-[#F5C953] hover:bg-[#072A1E]"
                  >
                    <Inbox className="h-4 w-4" />
                    <span>الطلبات والدعم</span>
                    {inboxBadgeCount > 0 && (
                      <span className="rounded-full bg-[#F5C953] px-1.5 py-0.5 text-[10px] font-bold text-[#040706] tabular-nums">
                        {inboxBadgeCount}
                      </span>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSupportChatOpen(true)}
                    className="pointer-events-auto flex h-11 items-center gap-2 rounded-2xl border border-[#34D399]/55 bg-[#072A1E]/95 px-4 text-xs font-bold text-[#34D399] shadow-[0_8px_24px_rgba(0,0,0,0.65)] transition-all hover:border-[#34D399] hover:bg-[#0F5132]"
                  >
                    <Headphones className="h-4 w-4" />
                    <span>الدعم المباشر</span>
                    <span dir="ltr" className="hidden text-[11px] text-slate-200 sm:inline">
                      · {SUPPORT_PHONE}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  aria-label="رجوع للأعلى"
                  aria-hidden={!showScrollTop}
                  tabIndex={showScrollTop ? 0 : -1}
                  className={`flex h-11 items-center gap-1.5 rounded-2xl border border-[#34D399]/45 bg-[#040706]/95 px-4 text-xs font-bold text-[#34D399] shadow-[0_8px_24px_rgba(0,0,0,0.65)] transition-all duration-200 hover:border-[#34D399] hover:bg-[#072A1E] ${
                    showScrollTop
                      ? 'pointer-events-auto translate-y-0 opacity-100'
                      : 'pointer-events-none translate-y-2 opacity-0'
                  }`}
                >
                  <ArrowUp className="h-4 w-4" />
                  <span>رجوع للأعلى</span>
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* فوتر مختصر */}
      <footer className="border-t border-[#34D399]/20 bg-[#040706]/90">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-4 px-4 py-6 text-xs text-slate-400 md:grid-cols-3 md:px-6">
          <div className="flex items-center justify-center gap-3 md:justify-start">
            <span className="font-display text-base font-bold text-white">
              {storeConfig.storeName}
            </span>
            <span aria-hidden="true">·</span>
            <span>جميع الحقوق محفوظة © {new Date().getFullYear()}</span>
          </div>

          <p dir="ltr" className="text-center text-xs font-medium tracking-wide text-slate-300">
            By Beshoy Walied
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 md:justify-end">
            <a
              href={`tel:${SUPPORT_PHONE}`}
              className="flex items-center gap-1.5 text-[#34D399] hover:underline"
            >
              <Phone className="h-3.5 w-3.5" />
              <span>الدعم:</span>
              <span dir="ltr" className="font-bold tabular-nums">
                {SUPPORT_PHONE}
              </span>
            </a>
            {user && (
              <>
                <button
                  type="button"
                  onClick={() => handleScrollToProducts('all')}
                  className="hover:text-[#34D399] transition-colors"
                >
                  المنتجات
                </button>
                <button
                  type="button"
                  onClick={handleScrollToTree}
                  className="flex items-center gap-1 hover:text-[#34D399] transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#34D399]" />
                  <span>شجرة الزوار</span>
                </button>
                {!isAdmin && (
                  <button
                    type="button"
                    onClick={() => setSupportChatOpen(true)}
                    className="flex items-center gap-1 text-[#34D399] hover:underline"
                  >
                    <Headphones className="h-3.5 w-3.5" />
                    <span>شات الدعم</span>
                  </button>
                )}
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => setInboxOpen(true)}
                      className="flex items-center gap-1.5 rounded-lg border border-[#F5C953]/40 bg-[#072A1E]/40 px-3 py-1.5 text-[#F5C953] hover:border-[#F5C953]"
                    >
                      <Inbox className="h-3.5 w-3.5" />
                      <span>الطلبات والدعم</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomizerOpen(true)}
                      className="flex items-center gap-1.5 rounded-lg border border-[#34D399]/40 bg-[#072A1E]/40 px-3 py-1.5 text-[#34D399] hover:border-[#34D399]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>تبديل النشاط التجاري</span>
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </footer>

      {/* عربة التسوق التفاعلية (بعد تسجيل الدخول فقط) */}
      {user && (
        <CartDrawer
          open={cartOpen}
          user={user}
          items={cartItems}
          products={storeConfig.products}
          isSyncedToAccount={Boolean(user)}
          onClose={() => setCartOpen(false)}
          onUpdateQuantity={handleUpdateCartQuantity}
          onClearCart={handleClearCart}
        />
      )}

      {/* نافذة تفاصيل المنتج (بعد تسجيل الدخول فقط) */}
      {user && (
        <ProductModal
          product={activeProductModal}
          onClose={() => setActiveProductModal(null)}
          onAddToCart={handleAddToCart}
        />
      )}

      {/* نافذة تبديل نشاط المتجر وإدارة المنتجات (للأدمن فقط) */}
      {user && isAdmin && (
        <StoreCustomizerModal
          open={customizerOpen}
          isAdmin={isAdmin}
          currentConfig={storeConfig}
          onClose={() => setCustomizerOpen(false)}
          onApplyConfig={handleApplyStoreConfig}
        />
      )}

      {/* لوحة الطلبات الواردة وشات الدعم (للمالك فقط) */}
      {user && isAdmin && (
        <OwnerInboxModal
          open={inboxOpen}
          isAdmin={isAdmin}
          user={user}
          orders={adminOrders}
          threads={adminThreads}
          onClose={() => setInboxOpen(false)}
          onOrdersChange={setAdminOrders}
          onThreadsChange={setAdminThreads}
        />
      )}

      {/* شات الدعم المباشر للعملاء */}
      {user && !isAdmin && (
        <SupportChatDrawer
          open={supportChatOpen}
          user={user}
          messages={customerMessages}
          onClose={() => setSupportChatOpen(false)}
          onMessagesChange={setCustomerMessages}
        />
      )}

      {/* نافذة تعديل الملف الشخصي */}
      {user && (
        <ProfileModal
          open={profileModalOpen}
          user={user}
          onClose={() => setProfileModalOpen(false)}
          onUpdated={(updatedUser) => setUser(updatedUser)}
        />
      )}
    </div>
  );
}
