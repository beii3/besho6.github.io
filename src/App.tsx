import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Bike,
  Check,
  Compass,
  Eye,
  Headphones,
  Headset,
  Heart,
  Inbox,
  Lock,
  Phone,
  PlayCircle,
  RefreshCw,
  Ruler,
  Scale,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AppView,
  AuthUser,
  CartItem,
  Product,
  ProductCategory,
  ProductReview,
  StoreConfig,
  StoreOrder,
  SupportMessage,
  SupportThread,
  ThemePalette,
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
  fetchMyOrders,
  fetchMySupportThread,
  fetchProductReviews,
  resolveProductVariants,
  resolveStoreCoupons,
  resolveSupportPhone,
} from './lib/orderSupportService';
import {
  fetchTreeVisitors,
  saveTreeVisitorsSnapshot,
  syncVisitorToTree,
} from './lib/treeVisitorService';
import { Navbar } from './components/Navbar';
import { AuthPage } from './components/AuthPage';
import { CartDrawer } from './components/CartDrawer';
import { ProductModal } from './components/ProductModal';
import { DecorateTreeSection } from './components/DecorateTreeSection';
import { StoreCustomizerModal } from './components/StoreCustomizerModal';
import { ProfileModal } from './components/ProfileModal';
import { OwnerInboxModal } from './components/OwnerInboxModal';
import { SupportChatDrawer } from './components/SupportChatDrawer';
import { CustomerOrdersModal } from './components/CustomerOrdersModal';
import { CompareModal } from './components/CompareModal';
import { OrderInvoiceModal } from './components/OrderInvoiceModal';
import { SnowfallOverlay } from './components/SnowfallOverlay';
import { SiteExplainerVideoModal } from './components/SiteExplainerVideoModal';
import { ThemePaletteModal } from './components/ThemePaletteModal';
import {
  DEFAULT_THEME_PALETTE,
  applyThemePaletteToDom,
  clearLocalThemePalette,
  loadLocalThemePalette,
  sanitizePalette,
  saveLocalThemePalette,
} from './lib/themePalette';

type RidingStyle = 'mtb' | 'road' | 'folding';
type WheelSizeToken = '26"' | '27.5"' | '29"' | '700C' | '20"';

function recommendBikeSize(
  heightCm: number,
  style: RidingStyle
): {
  token: WheelSizeToken;
  frameSize: string;
  wheelLabel: string;
  tip: string;
} {
  if (style === 'folding') {
    return {
      token: '20"',
      frameSize: 'فريم قياسي قابل للضبط (145–190 سم)',
      wheelLabel: 'عجلات 20 بوصة (طي سريع)',
      tip: 'مناسبة للتنقل اليومي والمواصلات مع سهولة طيها داخل شنطة السيارة أو المصعد.',
    };
  }
  if (style === 'road') {
    const frameSize =
      heightCm < 168
        ? 'فريم 48 - 50 سم (S)'
        : heightCm < 178
          ? 'فريم 50 - 52 سم (M)'
          : heightCm < 186
            ? 'فريم 54 سم (L)'
            : 'فريم 56 سم (XL)';
    return {
      token: '700C',
      frameSize,
      wheelLabel: 'جنط 700C سريع للطريق والمدينة',
      tip: 'إطارات 700C الرفيعة تمنحك أقصى سرعة وانسيابية على الأسفلت والمسافات الطويلة.',
    };
  }
  if (heightCm < 168) {
    return {
      token: '26"',
      frameSize: 'فريم S (15 - 16 بوصة)',
      wheelLabel: 'عجلات 26 بوصة',
      tip: 'تحكم رشيق ومناورة ممتازة في الشوارع والمنحنيات مع وقفة مريحة للقدمين.',
    };
  }
  if (heightCm < 180) {
    return {
      token: '27.5"',
      frameSize: 'فريم M (17 - 18 بوصة)',
      wheelLabel: 'عجلات 27.5 بوصة',
      tip: 'التوازن المثالي بين سرعة الانطلاق والثبات في المطبات والطرق المتنوعة.',
    };
  }
  return {
    token: '29"',
    frameSize: 'فريم L / XL (19 - 21 بوصة)',
    wheelLabel: 'عجلات 29 بوصة',
    tip: 'ثبات فائق وتخطي أسهل للمطبات مع وضعية قيادة مريحة للركبتين والظهر.',
  };
}

function matchesWheelSizeToken(product: Product, token: string): boolean {
  const haystack = [product.name, product.shortSpec, product.description, ...(product.specs || [])]
    .join(' ')
    .toLowerCase();
  const isBike =
    product.category === 'trinx' ||
    product.category === 'glaxy' ||
    haystack.includes('دراجة') ||
    haystack.includes('عجلة');
  if (!isBike) return false;

  const customSizes = Array.isArray(product.sizes) ? product.sizes : [];
  const resolvedSizes = resolveProductVariants(product).sizes;

  if (token === '20"') {
    return (
      haystack.includes('20 بوصة') ||
      haystack.includes('للطي') ||
      resolvedSizes.some((s) => s.includes('20'))
    );
  }
  if (token === '700C') {
    return (
      haystack.includes('700') ||
      haystack.includes('طريق') ||
      haystack.includes('سباق') ||
      haystack.includes('هايبرد') ||
      resolvedSizes.some((s) => s.toLowerCase().includes('700c'))
    );
  }
  if (token === '26"') {
    return haystack.includes('26') || customSizes.some((s) => s.includes('26'));
  }
  if (token === '29"') {
    return haystack.includes('29') || customSizes.some((s) => s.includes('29'));
  }
  if (token === '27.5"') {
    return haystack.includes('27.5') || resolvedSizes.some((s) => s.includes('27.5'));
  }
  return true;
}

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(() => loadSavedStoreConfig());
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'all'>('all');
  const [productSearch, setProductSearch] = useState('');
  const [priceFilter, setPriceFilter] = useState<[number, number] | null>(null);
  const [priceSort, setPriceSort] = useState<'default' | 'price-asc' | 'price-desc'>('default');
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [addedToastId, setAddedToastId] = useState<string | null>(null);
  const [activeProductModal, setActiveProductModal] = useState<Product | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<StoreOrder | null>(null);
  const [sizeCalcOpen, setSizeCalcOpen] = useState(false);
  const [riderHeightCm, setRiderHeightCm] = useState(174);
  const [riderStyle, setRiderStyle] = useState<RidingStyle>('mtb');
  const [activeWheelSizeFilter, setActiveWheelSizeFilter] = useState<WheelSizeToken | null>(null);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [supportChatOpen, setSupportChatOpen] = useState(false);
  const [myOrdersOpen, setMyOrdersOpen] = useState(false);
  const [myOrdersLoading, setMyOrdersLoading] = useState(false);
  const [myOrders, setMyOrders] = useState<StoreOrder[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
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
  const [snowEnabled, setSnowEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('laqta_snow_v1') !== 'false';
    } catch {
      return true;
    }
  });
  const [explainerVideoOpen, setExplainerVideoOpen] = useState(false);
  const [explainerAutoDownload, setExplainerAutoDownload] = useState(false);
  const [paletteModalOpen, setPaletteModalOpen] = useState(false);
  const [previewAsCustomer, setPreviewAsCustomer] = useState(false);
  const [isGuestMode, setIsGuestMode] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('badalpro_guest_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [guestAuthPromptOpen, setGuestAuthPromptOpen] = useState(false);
  const [customPalette, setCustomPalette] = useState<ThemePalette | null>(() =>
    loadLocalThemePalette()
  );

  useEffect(() => {
    try {
      if (isGuestMode && !user) {
        sessionStorage.setItem('badalpro_guest_v1', 'true');
      } else {
        sessionStorage.removeItem('badalpro_guest_v1');
      }
    } catch {
      // ignore storage errors
    }
  }, [isGuestMode, user]);

  const isRealAdmin = isAdminUser(user);
  const isAdmin = isRealAdmin && !previewAsCustomer;
  const isGuestBrowsing = !user && isGuestMode;

  const handleTogglePreviewAsCustomer = () => {
    if (!isRealAdmin) return;
    setPreviewAsCustomer((prev) => {
      const next = !prev;
      if (next) {
        setCustomizerOpen(false);
        setPaletteModalOpen(false);
        setInboxOpen(false);
      }
      return next;
    });
  };

  const activePalette = useMemo(
    () =>
      sanitizePalette(
        (isAdmin ? customPalette : null) ?? storeConfig.themePalette ?? DEFAULT_THEME_PALETTE
      ),
    [isAdmin, customPalette, storeConfig.themePalette]
  );

  useEffect(() => {
    applyThemePaletteToDom(activePalette);
  }, [activePalette]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('laqta_theme_v1', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('laqta_snow_v1', String(snowEnabled));
    } catch {
      // ignore
    }
  }, [snowEnabled]);

  const productsSectionRef = useRef<HTMLElement>(null);
  const handledDeepLinkRef = useRef<string | null>(null);

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 360);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
        setPaletteModalOpen(false);
        setPreviewAsCustomer(false);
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
    let active = true;
    fetchProductReviews().then((list) => {
      if (active) setReviews(list);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const key = `badalpro_wishlist_v1_${user?.id || user?.email?.toLowerCase() || 'guest'}`;
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      setWishlistIds(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []);
    } catch {
      setWishlistIds([]);
    }
  }, [user?.id, user?.email]);

  const toggleWishlist = (productId: string) => {
    setWishlistIds((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [productId, ...prev];
      const key = `badalpro_wishlist_v1_${user?.id || user?.email?.toLowerCase() || 'guest'}`;
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleCompare = (productId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(productId)) {
        return prev.filter((id) => id !== productId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), productId];
      }
      return [...prev, productId];
    });
  };

  const refreshMyOrders = async (currentUser: AuthUser | null) => {
    if (!currentUser) return;
    setMyOrdersLoading(true);
    try {
      const list = await fetchMyOrders(currentUser);
      setMyOrders(list);
    } finally {
      setMyOrdersLoading(false);
    }
  };

  useEffect(() => {
    if (!user) {
      setAdminOrders([]);
      setAdminThreads([]);
      setCustomerMessages([]);
      setMyOrders([]);
      setInboxOpen(false);
      setSupportChatOpen(false);
      setMyOrdersOpen(false);
      return;
    }

    let active = true;
    const myThreadId = user.id || user.email.trim().toLowerCase();

    const loadInitialSupportAndOrders = () => {
      fetchMyOrders(user).then((orders) => {
        if (active) setMyOrders(orders);
      });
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
        if (isAdmin) {
          setAdminOrders((prev) =>
            prev.some((o) => o.id === order.id) ? prev : [order, ...prev]
          );
        }
        const myEmail = user.email.trim().toLowerCase();
        if (order.userId === user.id || order.userEmail.trim().toLowerCase() === myEmail) {
          setMyOrders((prev) => (prev.some((o) => o.id === order.id) ? prev : [order, ...prev]));
        }
      },
      onOrderUpdated: (order) => {
        if (isAdmin) {
          setAdminOrders((prev) => prev.map((o) => (o.id === order.id ? order : o)));
        }
        setMyOrders((prev) => prev.map((o) => (o.id === order.id ? order : o)));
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
      onReviewCreated: (review) => {
        setReviews((prev) => (prev.some((r) => r.id === review.id) ? prev : [review, ...prev]));
      },
      onTreeVisitorsUpdated: (visitors) => {
        saveTreeVisitorsSnapshot(visitors);
        setTreeVisitors(visitors);
      },
      onReconnect: () => {
        loadInitialSupportAndOrders();
        fetchProductReviews().then((list) => {
          if (active) setReviews(list);
        });
        fetchTreeVisitors().then((list) => {
          if (active) setTreeVisitors(list);
        });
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
    } else if (myOrdersOpen) {
      void refreshMyOrders(user);
    }
    return () => {
      active = false;
    };
  }, [inboxOpen, supportChatOpen, myOrdersOpen, user?.id, user?.email, isAdmin]);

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

  const handleAddToCart = async (
    productId: string,
    variant?: { selectedSize?: string; selectedColor?: string }
  ) => {
    if (!user) {
      setGuestAuthPromptOpen(true);
      return;
    }
    const product = storeConfig.products.find((p) => p.id === productId);
    const resolved = product ? resolveProductVariants(product) : { sizes: [], colors: [] };
    const effectiveVariant = variant ?? {
      ...(resolved.sizes[0] ? { selectedSize: resolved.sizes[0] } : {}),
      ...(resolved.colors[0] ? { selectedColor: resolved.colors[0] } : {}),
    };
    const existing = cartItems.find((i) => i.productId === productId);
    const nextQty = (existing?.quantity ?? 0) + 1;
    const updated = await upsertCartItem(user, productId, nextQty, effectiveVariant);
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

  const handleReorder = async (order: StoreOrder): Promise<string | null> => {
    const availableItems = order.items.filter((item) => {
      const product = storeConfig.products.find((p) => p.id === item.productId);
      return Boolean(product && product.inStock !== false);
    });
    if (availableItems.length === 0) {
      return 'المنتجات في هذا الطلب غير متوفرة حالياً في المخزون.';
    }

    const qtyMap = new Map<string, number>(
      cartItems.map((ci) => [ci.productId, ci.quantity])
    );
    let latestCart = cartItems;
    for (const item of availableItems) {
      const nextQty = Math.min(99, (qtyMap.get(item.productId) ?? 0) + item.quantity);
      qtyMap.set(item.productId, nextQty);
      latestCart = await upsertCartItem(user, item.productId, nextQty, {
        ...(item.selectedSize ? { selectedSize: item.selectedSize } : {}),
        ...(item.selectedColor ? { selectedColor: item.selectedColor } : {}),
      });
    }
    setCartItems(latestCart);
    setMyOrdersOpen(false);
    setCartOpen(true);
    return null;
  };

  const handleApplyStoreConfig = async (nextConfig: StoreConfig): Promise<string | null> => {
    if (!isAdmin) return 'غير مصرح لك بتعديل نشاط المتجر.';
    const presetChanged = nextConfig.presetId !== storeConfig.presetId;
    setStoreConfig(nextConfig);
    setSelectedCategory('all');
    setActiveWheelSizeFilter(null);
    if (presetChanged) {
      setProductSearch('');
    }
    const res = await persistStoreConfig(nextConfig, user);
    return res.error;
  };

  useEffect(() => {
    if (!user) return;
    const params = new URLSearchParams(window.location.search);
    const deepProductId = params.get('product')?.trim();
    if (!deepProductId || handledDeepLinkRef.current === deepProductId) return;
    const matched = storeConfig.products.find((p) => p.id === deepProductId);
    if (!matched) return;
    handledDeepLinkRef.current = deepProductId;
    setActiveProductModal(matched);
    params.delete('product');
    const nextSearch = params.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
  }, [user, storeConfig.products]);

  const totalCartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const activeSupportPhone = resolveSupportPhone(storeConfig);
  const activeCoupons = resolveStoreCoupons(storeConfig);
  const inboxBadgeCount =
    adminOrders.filter((o) => o.status === 'new').length +
    adminThreads.reduce((sum, t) => sum + (t.unreadByOwner || 0), 0);
  const activeMyOrdersCount = myOrders.filter(
    (o) => o.status !== 'delivered' && o.status !== 'cancelled'
  ).length;
  const activeWishlistCount = storeConfig.products.filter((p) =>
    wishlistIds.includes(p.id)
  ).length;
  const compareProducts = storeConfig.products.filter((p) => compareIds.includes(p.id));

  const storePriceBounds = useMemo(() => {
    const prices = storeConfig.products
      .map((p) => Number(p.price))
      .filter((p) => Number.isFinite(p) && p >= 0);
    if (prices.length === 0) {
      return { min: 0, max: 15000, step: 50 };
    }
    const rawMin = Math.min(...prices);
    const rawMax = Math.max(...prices);
    const step = rawMax - rawMin > 15000 ? 100 : 50;
    const min = Math.floor(rawMin / step) * step;
    const max = Math.max(min + step, Math.ceil(rawMax / step) * step);
    return { min, max, step };
  }, [storeConfig.products]);

  useEffect(() => {
    setPriceFilter(null);
  }, [storeConfig.presetId, storePriceBounds.min, storePriceBounds.max]);

  const effectiveMinPrice = priceFilter
    ? Math.max(storePriceBounds.min, Math.min(priceFilter[0], storePriceBounds.max - storePriceBounds.step))
    : storePriceBounds.min;
  const effectiveMaxPrice = priceFilter
    ? Math.min(storePriceBounds.max, Math.max(priceFilter[1], effectiveMinPrice + storePriceBounds.step))
    : storePriceBounds.max;

  const isBudgetFiltered =
    effectiveMinPrice > storePriceBounds.min || effectiveMaxPrice < storePriceBounds.max;

  const categoryProducts =
    selectedCategory === 'all'
      ? storeConfig.products
      : storeConfig.products.filter((p) => p.category === selectedCategory);

  const isBikeCatalog =
    storeConfig.presetId === 'bikes' ||
    storeConfig.products.some((p) => p.category === 'trinx' || p.category === 'glaxy');
  const bikeRecommendation = useMemo(
    () => recommendBikeSize(riderHeightCm, riderStyle),
    [riderHeightCm, riderStyle]
  );
  const matchingRecommendedBikesCount = useMemo(
    () =>
      storeConfig.products.filter((p) => matchesWheelSizeToken(p, bikeRecommendation.token))
        .length,
    [storeConfig.products, bikeRecommendation.token]
  );

  const searchTerms = productSearch.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filteredProducts = categoryProducts.filter((p) => {
    if (wishlistOnly && !wishlistIds.includes(p.id)) {
      return false;
    }
    if (activeWheelSizeFilter && !matchesWheelSizeToken(p, activeWheelSizeFilter)) {
      return false;
    }
    if (p.price < effectiveMinPrice || p.price > effectiveMaxPrice) {
      return false;
    }
    if (searchTerms.length === 0) {
      return true;
    }
    const haystack = [
      p.name,
      p.categoryLabel,
      p.shortSpec,
      p.description,
      p.badge || '',
      ...(p.specs || []),
    ]
      .join(' ')
      .toLowerCase();
    return searchTerms.every((term) => haystack.includes(term));
  });

  const visibleProducts = useMemo(() => {
    if (priceSort === 'price-asc') {
      return [...filteredProducts].sort((a, b) => a.price - b.price);
    }
    if (priceSort === 'price-desc') {
      return [...filteredProducts].sort((a, b) => b.price - a.price);
    }
    return filteredProducts;
  }, [filteredProducts, priceSort]);

  const hasAnyActiveFilter =
    selectedCategory !== 'all' ||
    wishlistOnly ||
    Boolean(activeWheelSizeFilter) ||
    searchTerms.length > 0 ||
    isBudgetFiltered ||
    priceSort !== 'default';

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setWishlistOnly(false);
    setActiveWheelSizeFilter(null);
    setProductSearch('');
    setPriceFilter(null);
    setPriceSort('default');
  };

  const priceSpan = Math.max(1, storePriceBounds.max - storePriceBounds.min);
  const minSliderPercent = ((effectiveMinPrice - storePriceBounds.min) / priceSpan) * 100;
  const maxSliderPercent = ((effectiveMaxPrice - storePriceBounds.min) / priceSpan) * 100;

  const categoryIcons = [
    <Bike key="c0" className="h-6 w-6 text-brand-accent" />,
    <Compass key="c1" className="h-6 w-6 text-brand-accent" />,
    <Wrench key="c2" className="h-6 w-6 text-brand-accent" />,
  ];

  const renderWhyIcon = (icon: 'shield' | 'truck' | 'headset') => {
    if (icon === 'shield') return <ShieldCheck className="h-6 w-6 text-brand-accent" />;
    if (icon === 'truck') return <Truck className="h-6 w-6 text-brand-accent" />;
    return <Headset className="h-6 w-6 text-brand-accent" />;
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SnowfallOverlay enabled={snowEnabled} theme={theme} palette={activePalette} />

      {/* 1. الشريط العلوي */}
      <Navbar
        storeName={storeConfig.storeName}
        categories={storeConfig.categories}
        user={user}
        isAdmin={isAdmin}
        isGuest={isGuestBrowsing}
        cartCount={totalCartCount}
        wishlistCount={activeWishlistCount}
        activeOrderCount={activeMyOrdersCount}
        hideStoreNav={!user && !isGuestMode}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        snowEnabled={snowEnabled}
        onToggleSnow={() => setSnowEnabled((prev) => !prev)}
        activePalette={activePalette}
        onOpenPaletteModal={isAdmin ? () => setPaletteModalOpen(true) : undefined}
        onOpenExplainerVideo={() => {
          setExplainerAutoDownload(false);
          setExplainerVideoOpen(true);
        }}
        onDownloadExplainerVideo={
          isAdmin
            ? () => {
                setExplainerAutoDownload(true);
                setExplainerVideoOpen(true);
              }
            : undefined
        }
        canToggleCustomerPreview={isRealAdmin}
        previewAsCustomer={previewAsCustomer}
        onTogglePreviewAsCustomer={isRealAdmin ? handleTogglePreviewAsCustomer : undefined}
        onNavigateView={setView}
        onSelectCategory={(cat) => handleScrollToProducts(cat)}
        onOpenCart={() => {
          if (!user) {
            setGuestAuthPromptOpen(true);
            return;
          }
          setCartOpen(true);
        }}
        onOpenMyOrders={() => setMyOrdersOpen(true)}
        onOpenWishlist={() => {
          setWishlistOnly(true);
          handleScrollToProducts('all');
        }}
        onOpenCustomizer={isAdmin ? () => setCustomizerOpen(true) : undefined}
        onOpenInbox={() => setInboxOpen(true)}
        inboxBadgeCount={inboxBadgeCount}
        onOpenSupport={() => setSupportChatOpen(true)}
        onOpenProfile={() => setProfileModalOpen(true)}
        onScrollToTree={handleScrollToTree}
        onSignOut={async () => {
          await signOutUser();
          setUser(null);
          setIsGuestMode(false);
          setPreviewAsCustomer(false);
          setExplainerAutoDownload(false);
          setGuestAuthPromptOpen(false);
          setCartOpen(false);
          setActiveProductModal(null);
          setCustomizerOpen(false);
          setPaletteModalOpen(false);
          setProfileModalOpen(false);
          setInboxOpen(false);
          setSupportChatOpen(false);
          setView('login');
        }}
      />

      {user && isRealAdmin && previewAsCustomer && (
        <div className="border-b border-brand-accent/35 bg-brand-surface/85 px-4 py-2.5 sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-brand-text">
              <Eye className="h-4 w-4 shrink-0 text-brand-accent" />
              <span>
                أنت تشاهد الموقع الآن <strong className="text-brand-accent">كعميل عادي</strong> (أدوات المالك مخفية مؤقتاً للمعاينة).
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPreviewAsCustomer(false)}
              className="rounded-xl border border-brand-accent bg-brand-accent px-3.5 py-1.5 font-bold text-brand-bg transition-colors hover:brightness-110"
            >
              العودة لوضع المالك
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {authLoading ? (
          <div className="flex min-h-[calc(100vh-140px)] flex-col items-center justify-center gap-3 px-4">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-brand-accent/25 border-t-brand-accent" />
            <p className="text-sm text-slate-300">جاري التحقق من الحساب...</p>
          </div>
        ) : (!user && !isGuestMode) || view === 'login' || view === 'signup' ? (
          <AuthPage
            mode={view === 'signup' ? 'signup' : 'login'}
            requireAuthGate={!user && !isGuestMode}
            storeName={storeConfig.storeName}
            onSwitchMode={(next) => setView(next)}
            onSuccess={(loggedUser) => {
              setUser(loggedUser);
              setIsGuestMode(false);
              setGuestAuthPromptOpen(false);
              setView('home');
            }}
            onEnterGuestMode={() => {
              setIsGuestMode(true);
              setView('home');
            }}
            onBackHome={() => setView('home')}
            onOpenExplainerVideo={() => setExplainerVideoOpen(true)}
          />
        ) : (
          <>
            {isGuestBrowsing && (
              <div className="border-b border-brand-accent/25 bg-brand-surface/70 px-4 py-2.5 sm:px-6">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-slate-100">
                    <Eye className="h-4 w-4 shrink-0 text-brand-accent" />
                    <span>
                      أنت تتصفح في <strong className="text-brand-accent">وضع الضيف</strong> (تصفح المنتجات والأسعار فقط — الشراء غير متاح بدون تسجيل الدخول).
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setView('login')}
                      className="rounded-xl border border-brand-accent/45 bg-brand-bg/70 px-3 py-1.5 font-bold text-brand-accent transition-colors hover:border-brand-accent"
                    >
                      تسجيل الدخول
                    </button>
                    <button
                      type="button"
                      onClick={() => setView('signup')}
                      className="btn-cyan-gradient rounded-xl px-3 py-1.5 font-bold"
                    >
                      إنشاء حساب
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 2. Hero Section */}
            <section className="mx-auto max-w-7xl px-4 pt-10 pb-14 sm:px-6 lg:pt-16 lg:pb-20">
              <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
                <div className="space-y-6 lg:col-span-6">
                  <p className="text-sm font-medium text-brand-accent">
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
                    <button
                      type="button"
                      onClick={() => setExplainerVideoOpen(true)}
                      className="flex min-h-[50px] items-center gap-2 rounded-2xl border border-brand-accent/45 bg-brand-surface/75 px-5 py-3.5 text-sm font-bold text-brand-accent transition-colors hover:border-brand-accent hover:bg-brand-primary/40 whitespace-nowrap shrink-0"
                    >
                      <PlayCircle className="h-4.5 w-4.5" />
                      <span>فيديو شرح الموقع ومميزاته</span>
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="glass-card relative overflow-hidden rounded-3xl p-2.5 sm:p-3">
                    <div className="product-media-stage relative overflow-hidden rounded-2xl">
                      <img
                        src={storeConfig.heroImage}
                        alt={storeConfig.heroTitle}
                        referrerPolicy="no-referrer"
                        className="product-media-img aspect-[4/3] w-full object-cover"
                      />
                      <div aria-hidden="true" className="product-media-vignette pointer-events-none absolute inset-0" />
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
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-brand-accent/35 bg-brand-surface/50">
                          {categoryIcons[idx]}
                        </span>
                        <span className="text-xs font-medium text-brand-accent tabular-nums">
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
                      className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-brand-accent/35 bg-brand-surface/55 px-3.5 py-1.5 text-xs font-bold text-brand-accent hover:border-brand-accent"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                      <span>رجوع لكل المنتجات</span>
                    </button>
                  )}
                  <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-brand-accent/20 bg-brand-bg/55 p-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('all');
                        setWishlistOnly(false);
                      }}
                      className={`min-h-[38px] rounded-xl px-4 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                        selectedCategory === 'all' && !wishlistOnly
                          ? 'bg-brand-accent text-brand-bg'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      الكل
                    </button>
                    {storeConfig.categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setSelectedCategory(cat.id);
                          setWishlistOnly(false);
                        }}
                        className={`min-h-[38px] rounded-xl px-4 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                          selectedCategory === cat.id && !wishlistOnly
                            ? 'bg-brand-accent text-brand-bg'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setWishlistOnly((prev) => !prev)}
                      className={`flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                        wishlistOnly
                          ? 'bg-rose-500 text-white'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${wishlistOnly ? 'fill-current' : 'text-rose-400'}`} />
                      <span>المفضلة ({activeWishlistCount})</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* شريط البحث الفوري + الترتيب ونطاق الميزانية */}
              <div className="glass-card mb-7 space-y-4 rounded-3xl p-4 sm:p-5">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-accent" />
                    <input
                      type="search"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      aria-label="ابحث في المنتجات بالاسم أو المواصفات"
                      placeholder={
                        storeConfig.presetId === 'bikes'
                          ? 'ابحث بالاسم أو المواصفات (مثل: M007، ديسك، شيمانو، 29 بوصة)...'
                          : storeConfig.presetId === 'cctv'
                            ? 'ابحث بالاسم أو المواصفات (مثل: Hikvision، 5MP، رؤية ليلية، NVR)...'
                            : storeConfig.presetId === 'supermarket'
                              ? 'ابحث بالاسم أو المواصفات (مثل: حليب، شيدر، زيت زيتون، قهوة)...'
                              : storeConfig.presetId === 'electronics'
                                ? 'ابحث بالاسم أو المواصفات (مثل: iPhone، Lenovo، رام 16GB، سماعة)...'
                                : `ابحث بالاسم أو المواصفات (${storeConfig.categories
                                    .map((c) => c.label)
                                    .slice(0, 3)
                                    .join('، ')})...`
                      }
                      className="min-h-[46px] w-full rounded-2xl border border-brand-accent/25 bg-brand-bg/60 pr-10 pl-10 text-sm text-white placeholder-slate-400 transition-colors focus:border-brand-accent focus:outline-none"
                    />
                    {productSearch && (
                      <button
                        type="button"
                        onClick={() => setProductSearch('')}
                        aria-label="مسح البحث"
                        className="absolute left-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {/* الترتيب حسب السعر */}
                  <div className="flex items-center gap-2 sm:w-auto">
                    <label
                      htmlFor="price-sort-select"
                      className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-300"
                    >
                      <ArrowUpDown className="h-3.5 w-3.5 text-brand-accent" />
                      <span>الترتيب:</span>
                    </label>
                    <select
                      id="price-sort-select"
                      value={priceSort}
                      onChange={(e) =>
                        setPriceSort(e.target.value as 'default' | 'price-asc' | 'price-desc')
                      }
                      aria-label="ترتيب المنتجات حسب السعر"
                      className="min-h-[46px] flex-1 rounded-2xl border border-brand-accent/25 bg-brand-bg/60 px-3.5 text-xs font-medium text-white transition-colors focus:border-brand-accent focus:outline-none sm:min-w-[195px]"
                    >
                      <option value="default">الترتيب الافتراضي</option>
                      <option value="price-asc">السعر: من الأقل للأعلى</option>
                      <option value="price-desc">السعر: من الأعلى للأقل</option>
                    </select>
                  </div>
                </div>

                {/* شريط تصفية الميزانية (أقل سعر - أعلى سعر) */}
                <div className="border-t border-brand-accent/15 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="flex items-center gap-1.5 font-bold text-white">
                        <SlidersHorizontal className="h-3.5 w-3.5 text-brand-accent" />
                        <span>تصفية حسب الميزانية:</span>
                      </span>
                      <span className="rounded-lg border border-brand-accent/30 bg-brand-surface/60 px-2.5 py-1 font-bold text-brand-accent tabular-nums">
                        من {FORMAT_PRICE(effectiveMinPrice)} إلى {FORMAT_PRICE(effectiveMaxPrice)}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      {hasAnyActiveFilter && (
                        <>
                          <p className="text-xs text-slate-300 tabular-nums">
                            عرض{' '}
                            <span className="font-bold text-brand-accent">
                              {visibleProducts.length}
                            </span>{' '}
                            من أصل {storeConfig.products.length} منتج
                          </p>
                          <button
                            type="button"
                            onClick={handleResetFilters}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-xl border border-brand-accent/30 px-2.5 py-1 text-[11px] font-bold text-brand-accent transition-colors hover:border-brand-accent hover:bg-brand-accent/10"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>إعادة ضبط</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="relative flex h-7 items-center" dir="ltr">
                      <div className="budget-range-rail h-1.5 w-full rounded-full" />
                      <div
                        className="budget-range-fill absolute h-1.5 rounded-full"
                        style={{
                          left: `${minSliderPercent}%`,
                          width: `${Math.max(0, maxSliderPercent - minSliderPercent)}%`,
                        }}
                      />
                      <input
                        type="range"
                        min={storePriceBounds.min}
                        max={storePriceBounds.max}
                        step={storePriceBounds.step}
                        value={effectiveMinPrice}
                        aria-label="الحد الأدنى للميزانية"
                        onChange={(e) => {
                          const nextMin = Math.min(
                            Number(e.target.value),
                            effectiveMaxPrice - storePriceBounds.step
                          );
                          setPriceFilter([nextMin, effectiveMaxPrice]);
                        }}
                        style={{
                          zIndex:
                            effectiveMinPrice > storePriceBounds.min + priceSpan * 0.5 ? 4 : 3,
                        }}
                        className="budget-range-input absolute inset-0 h-7 w-full"
                      />
                      <input
                        type="range"
                        min={storePriceBounds.min}
                        max={storePriceBounds.max}
                        step={storePriceBounds.step}
                        value={effectiveMaxPrice}
                        aria-label="الحد الأقصى للميزانية"
                        onChange={(e) => {
                          const nextMax = Math.max(
                            Number(e.target.value),
                            effectiveMinPrice + storePriceBounds.step
                          );
                          setPriceFilter([effectiveMinPrice, nextMax]);
                        }}
                        style={{ zIndex: 3 }}
                        className="budget-range-input absolute inset-0 h-7 w-full"
                      />
                    </div>
                    <div
                      className="mt-0.5 flex items-center justify-between text-[11px] text-slate-400 tabular-nums"
                      dir="ltr"
                    >
                      <span>{FORMAT_PRICE(storePriceBounds.min)}</span>
                      <span>{FORMAT_PRICE(storePriceBounds.max)}</span>
                    </div>
                  </div>
                </div>

                {/* حاسبة مقاس العجلة المناسب لطول العميل */}
                {isBikeCatalog && (
                  <div className="border-t border-brand-accent/15 pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSizeCalcOpen((prev) => !prev)}
                        className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3.5 text-xs font-bold transition-colors ${
                          sizeCalcOpen || activeWheelSizeFilter
                            ? 'border-brand-accent bg-brand-surface/75 text-brand-accent'
                            : 'border-brand-accent/30 bg-brand-bg/50 text-slate-200 hover:border-brand-accent'
                        }`}
                      >
                        <Ruler className="h-4 w-4 text-brand-accent" />
                        <span>حاسبة مقاس العجلة المناسب لطولك</span>
                      </button>

                      {activeWheelSizeFilter && (
                        <button
                          type="button"
                          onClick={() => setActiveWheelSizeFilter(null)}
                          className="inline-flex min-h-[32px] items-center gap-1.5 rounded-xl border border-brand-accent/40 bg-brand-surface/70 px-3 text-[11px] font-bold text-brand-accent hover:border-brand-accent"
                        >
                          <span>مقاس مفعّل: {activeWheelSizeFilter}</span>
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {sizeCalcOpen && (
                      <div className="mt-3 grid grid-cols-1 gap-4 rounded-2xl border border-brand-accent/25 bg-brand-bg/55 p-4 lg:grid-cols-12 lg:items-center">
                        <div className="space-y-3 lg:col-span-7">
                          <div className="flex items-center justify-between text-xs">
                            <label htmlFor="rider-height-range" className="font-bold text-white">
                              طولك بالسنتيمتر:
                            </label>
                            <span className="rounded-lg border border-brand-accent/30 bg-brand-surface/70 px-2.5 py-0.5 font-bold text-brand-accent tabular-nums">
                              {riderHeightCm} سم
                            </span>
                          </div>
                          <input
                            id="rider-height-range"
                            type="range"
                            min={140}
                            max={205}
                            step={1}
                            value={riderHeightCm}
                            onChange={(e) => setRiderHeightCm(Number(e.target.value))}
                            className="h-2 w-full cursor-pointer accent-brand-accent"
                          />
                          <div className="flex flex-wrap gap-2">
                            {(
                              [
                                { id: 'mtb', label: 'جبلية وطرق متنوعة' },
                                { id: 'road', label: 'سباق وسرعة ومدينة' },
                                { id: 'folding', label: 'قابلة للطي والتنقل' },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setRiderStyle(opt.id)}
                                className={`min-h-[34px] rounded-xl border px-3 text-[11px] font-bold transition-colors ${
                                  riderStyle === opt.id
                                    ? 'border-brand-accent bg-brand-accent/15 text-brand-accent'
                                    : 'border-white/15 bg-white/5 text-slate-300 hover:border-brand-accent/50'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-brand-accent/25 bg-brand-surface/45 p-3.5 lg:col-span-5">
                          <div>
                            <p className="text-[11px] text-slate-300">المقاس الأنسب لك:</p>
                            <p className="mt-0.5 font-display text-base font-bold text-brand-accent">
                              {bikeRecommendation.wheelLabel} · {bikeRecommendation.frameSize}
                            </p>
                            <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                              {bikeRecommendation.tip}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCategory('all');
                                setWishlistOnly(false);
                                setActiveWheelSizeFilter(bikeRecommendation.token);
                              }}
                              className="btn-cyan-gradient min-h-[38px] flex-1 rounded-xl px-4 text-xs"
                            >
                              عرض الدراجات المناسبة ({matchingRecommendedBikesCount})
                            </button>
                            {activeWheelSizeFilter && (
                              <button
                                type="button"
                                onClick={() => setActiveWheelSizeFilter(null)}
                                className="min-h-[38px] rounded-xl border border-white/15 px-3 text-xs text-slate-300 hover:border-white/30"
                              >
                                الكل
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {visibleProducts.length === 0 ? (
                <div className="glass-card flex flex-col items-center justify-center rounded-3xl px-6 py-14 text-center">
                  <Search className="mb-3 h-10 w-10 text-brand-accent/75" />
                  <h3 className="font-display text-xl font-bold text-white">
                    لا توجد منتجات مطابقة للتصفية الحالية
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-300">
                    جرّب توسيع نطاق الميزانية أو البحث بكلمة أخرى مثل اسم الموديل أو المواصفات.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="btn-cyan-gradient mt-5 min-h-[42px] rounded-xl px-5 text-xs"
                  >
                    عرض جميع المنتجات
                  </button>
                </div>
              ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {visibleProducts.map((product) => {
                  const isAdded = addedToastId === product.id;
                  const isWishlisted = wishlistIds.includes(product.id);
                  const isCompared = compareIds.includes(product.id);
                  const isOut = product.inStock === false;
                  const productReviews = reviews.filter((r) => r.productId === product.id);
                  const avgRating =
                    productReviews.length > 0
                      ? (
                          productReviews.reduce((sum, r) => sum + r.rating, 0) /
                          productReviews.length
                        ).toFixed(1)
                      : null;

                  return (
                    <article
                      key={product.id}
                      className="glass-card glass-card-hover flex flex-col overflow-hidden rounded-3xl"
                    >
                      <div className="product-media-stage relative overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setActiveProductModal(product)}
                          className="relative block w-full text-right"
                        >
                          <img
                            src={product.image}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            className={`product-media-img aspect-[4/3] w-full object-cover transition-transform duration-300 hover:scale-[1.03] ${
                              isOut ? 'opacity-60 grayscale-[35%]' : ''
                            }`}
                          />
                          <div aria-hidden="true" className="product-media-vignette pointer-events-none absolute inset-0" />
                        </button>

                        <div className="absolute left-3 top-3 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleWishlist(product.id)}
                            aria-label={isWishlisted ? 'إزالة من المفضلة' : 'أضف للمفضلة'}
                            title={isWishlisted ? 'إزالة من المفضلة' : 'أضف للمفضلة'}
                            className={`flex h-9 w-9 items-center justify-center rounded-xl border backdrop-blur-md transition-colors ${
                              isWishlisted
                                ? 'border-rose-400/70 bg-rose-500/85 text-white'
                                : 'border-white/20 bg-brand-bg/70 text-slate-200 hover:border-brand-accent'
                            }`}
                          >
                            <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCompare(product.id)}
                            aria-label={isCompared ? 'إزالة من المقارنة' : 'أضف للمقارنة'}
                            title={isCompared ? 'محدد للمقارنة' : 'مقارنة المنتج'}
                            className={`flex h-9 w-9 items-center justify-center rounded-xl border backdrop-blur-md transition-colors ${
                              isCompared
                                ? 'border-brand-accent bg-brand-accent text-brand-bg'
                                : 'border-white/20 bg-brand-bg/70 text-slate-200 hover:border-brand-accent'
                            }`}
                          >
                            <Scale className="h-4 w-4" />
                          </button>
                        </div>

                        {isOut && (
                          <div className="pointer-events-none absolute bottom-3 right-3 rounded-lg bg-brand-bg/85 px-2.5 py-1 text-[11px] font-bold text-red-300">
                            نفد من المخزون
                          </div>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                            <span className="text-brand-accent">{product.categoryLabel}</span>
                            {avgRating && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 font-bold text-[#F5C953] tabular-nums">
                                  <Star className="h-3.5 w-3.5 fill-current" />
                                  {avgRating} ({productReviews.length})
                                </span>
                              </>
                            )}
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
                              className="text-right hover:text-brand-accent transition-colors"
                            >
                              {product.name}
                            </button>
                          </h3>

                          <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                            {product.shortSpec}
                          </p>
                        </div>

                        <div className="mt-5 flex items-center justify-between gap-3 border-t border-brand-accent/15 pt-4">
                          <span className="text-lg font-bold text-brand-accent tabular-nums">
                            {FORMAT_PRICE(product.price)}
                          </span>

                          <button
                            type="button"
                            disabled={isOut}
                            onClick={() => handleAddToCart(product.id)}
                            className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs whitespace-nowrap shrink-0 ${
                              isOut
                                ? 'cursor-not-allowed border border-white/15 bg-white/5 font-bold text-slate-400'
                                : isGuestBrowsing
                                  ? 'border border-brand-accent/45 bg-brand-surface/75 font-bold text-brand-accent transition-colors hover:border-brand-accent hover:bg-brand-primary/35'
                                  : 'btn-cyan-gradient'
                            }`}
                          >
                            {isOut ? (
                              <span>نفد من المخزون</span>
                            ) : isGuestBrowsing ? (
                              <>
                                <Lock className="h-3.5 w-3.5" />
                                <span>سجّل للشراء</span>
                              </>
                            ) : isAdded ? (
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
              )}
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
                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-brand-accent/35 bg-brand-surface/55">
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
                      <p className="text-xs font-medium text-brand-accent">{t.metric}</p>
                      <p className="mt-3 text-sm leading-relaxed text-slate-100">
                        “{t.quote}”
                      </p>
                    </div>
                    <footer className="mt-5 border-t border-brand-accent/15 pt-4">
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
              currentUserId={user ? user.id || user.email.trim().toLowerCase() : undefined}
              onEditMyProfile={() => {
                if (!user) {
                  setGuestAuthPromptOpen(true);
                  return;
                }
                setProfileModalOpen(true);
              }}
            />

            {/* شريط عائم للدعم المباشر / الطلبات والمقارنة وزر رجوع للأعلى فوق الفوتر */}
            {view === 'home' && (
              <div className="pointer-events-none sticky bottom-5 z-30 mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 pb-5 sm:px-6">
                <div className="flex items-center gap-2">
                  {!user ? (
                    <button
                      type="button"
                      onClick={() => setView('login')}
                      className="pointer-events-auto flex h-11 items-center gap-2 rounded-2xl border border-brand-accent/55 bg-brand-surface/95 px-4 text-xs font-bold text-brand-accent shadow-[0_8px_24px_rgba(0,0,0,0.65)] transition-all hover:border-brand-accent hover:bg-brand-primary/90"
                    >
                      <Lock className="h-4 w-4" />
                      <span>سجّل دخولك للشراء والدعم</span>
                    </button>
                  ) : isAdmin ? (
                    <button
                      type="button"
                      onClick={() => setInboxOpen(true)}
                      className="pointer-events-auto flex h-11 items-center gap-2 rounded-2xl border border-[#F5C953]/55 bg-brand-bg/95 px-4 text-xs font-bold text-[#F5C953] shadow-[0_8px_24px_rgba(0,0,0,0.65)] transition-all hover:border-[#F5C953] hover:bg-brand-surface"
                    >
                      <Inbox className="h-4 w-4" />
                      <span>الطلبات والدعم</span>
                      {inboxBadgeCount > 0 && (
                        <span className="rounded-full bg-[#F5C953] px-1.5 py-0.5 text-[10px] font-bold text-brand-bg tabular-nums">
                          {inboxBadgeCount}
                        </span>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSupportChatOpen(true)}
                      className="pointer-events-auto flex h-11 items-center gap-2 rounded-2xl border border-brand-accent/55 bg-brand-surface/95 px-4 text-xs font-bold text-brand-accent shadow-[0_8px_24px_rgba(0,0,0,0.65)] transition-all hover:border-brand-accent hover:bg-brand-primary/90"
                    >
                      <Headphones className="h-4 w-4" />
                      <span>الدعم المباشر</span>
                      {activeSupportPhone && (
                        <span dir="ltr" className="hidden text-[11px] text-slate-200 sm:inline">
                          · {activeSupportPhone}
                        </span>
                      )}
                    </button>
                  )}

                  {compareProducts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCompareOpen(true)}
                      className="btn-cyan-gradient pointer-events-auto flex h-11 items-center gap-1.5 rounded-2xl px-4 text-xs shadow-[0_8px_24px_rgba(0,0,0,0.65)]"
                    >
                      <Scale className="h-4 w-4" />
                      <span>مقارنة ({compareProducts.length})</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  aria-label="رجوع للأعلى"
                  aria-hidden={!showScrollTop}
                  tabIndex={showScrollTop ? 0 : -1}
                  className={`flex h-11 items-center gap-1.5 rounded-2xl border border-brand-accent/45 bg-brand-bg/95 px-4 text-xs font-bold text-brand-accent shadow-[0_8px_24px_rgba(0,0,0,0.65)] transition-all duration-200 hover:border-brand-accent hover:bg-brand-surface ${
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
      <footer className="border-t border-brand-accent/20 bg-brand-bg/90">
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
            <button
              type="button"
              onClick={() => setExplainerVideoOpen(true)}
              className="flex items-center gap-1.5 text-brand-accent hover:underline"
            >
              <PlayCircle className="h-3.5 w-3.5" />
              <span>فيديو شرح الموقع</span>
            </button>
            {activeSupportPhone && (
              <a
                href={`tel:${activeSupportPhone}`}
                className="flex items-center gap-1.5 text-brand-accent hover:underline"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>الدعم:</span>
                <span dir="ltr" className="font-bold tabular-nums">
                  {activeSupportPhone}
                </span>
              </a>
            )}
            {user && (
              <>
                <button
                  type="button"
                  onClick={() => handleScrollToProducts('all')}
                  className="hover:text-brand-accent transition-colors"
                >
                  المنتجات
                </button>
                <button
                  type="button"
                  onClick={handleScrollToTree}
                  className="flex items-center gap-1 hover:text-brand-accent transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5 text-brand-accent" />
                  <span>شجرة الزوار</span>
                </button>
                {!isAdmin && (
                  <button
                    type="button"
                    onClick={() => setSupportChatOpen(true)}
                    className="flex items-center gap-1 text-brand-accent hover:underline"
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
                      className="flex items-center gap-1.5 rounded-lg border border-[#F5C953]/40 bg-brand-surface/40 px-3 py-1.5 text-[#F5C953] hover:border-[#F5C953]"
                    >
                      <Inbox className="h-3.5 w-3.5" />
                      <span>الطلبات والدعم</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomizerOpen(true)}
                      className="flex items-center gap-1.5 rounded-lg border border-brand-accent/40 bg-brand-surface/40 px-3 py-1.5 text-brand-accent hover:border-brand-accent"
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
          supportPhone={activeSupportPhone}
          items={cartItems}
          products={storeConfig.products}
          coupons={activeCoupons}
          isSyncedToAccount={Boolean(user)}
          onClose={() => setCartOpen(false)}
          onOpenMyOrders={() => setMyOrdersOpen(true)}
          onOrderCreated={(order) =>
            setMyOrders((prev) => (prev.some((o) => o.id === order.id) ? prev : [order, ...prev]))
          }
          onUpdateQuantity={handleUpdateCartQuantity}
          onClearCart={handleClearCart}
        />
      )}

      {/* نافذة تفاصيل المنتج (متاحة للتصفح للضيف أيضاً مع قفل الشراء) */}
      {(user || isGuestMode) && (
        <ProductModal
          product={activeProductModal}
          user={user}
          isGuest={!user}
          supportPhone={activeSupportPhone}
          reviews={reviews}
          isWishlisted={activeProductModal ? wishlistIds.includes(activeProductModal.id) : false}
          isCompared={activeProductModal ? compareIds.includes(activeProductModal.id) : false}
          onToggleWishlist={toggleWishlist}
          onToggleCompare={toggleCompare}
          onReviewAdded={(review) =>
            setReviews((prev) => (prev.some((r) => r.id === review.id) ? prev : [review, ...prev]))
          }
          onRequireLogin={() => {
            setActiveProductModal(null);
            setView('login');
          }}
          onClose={() => setActiveProductModal(null)}
          onAddToCart={handleAddToCart}
        />
      )}

      {/* نافذة متابعة طلبات العميل */}
      {user && (
        <CustomerOrdersModal
          open={myOrdersOpen}
          user={user}
          orders={myOrders}
          loading={myOrdersLoading}
          onClose={() => setMyOrdersOpen(false)}
          onRefresh={() => void refreshMyOrders(user)}
          onReorder={handleReorder}
          onPrintInvoice={(order) => setInvoiceOrder(order)}
          onOrderUpdated={(updatedOrder) => {
            setMyOrders((prev) =>
              prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o))
            );
            if (isAdmin) {
              setAdminOrders((prev) =>
                prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o))
              );
            }
          }}
        />
      )}

      {/* نافذة مقارنة المنتجات */}
      {(user || isGuestMode) && (
        <CompareModal
          open={compareOpen}
          isGuest={!user}
          products={compareProducts}
          reviews={reviews}
          onClose={() => setCompareOpen(false)}
          onRemoveProduct={(productId) =>
            setCompareIds((prev) => prev.filter((id) => id !== productId))
          }
          onClearAll={() => setCompareIds([])}
          onRequireLogin={() => {
            setCompareOpen(false);
            setView('login');
          }}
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

      {/* لوحة الطلبات الواردة وشات الدعم وإحصائيات المبيعات (للمالك فقط) */}
      {user && isAdmin && (
        <OwnerInboxModal
          open={inboxOpen}
          isAdmin={isAdmin}
          user={user}
          supportPhone={activeSupportPhone}
          orders={adminOrders}
          threads={adminThreads}
          products={storeConfig.products}
          reviews={reviews}
          onClose={() => setInboxOpen(false)}
          onOrdersChange={setAdminOrders}
          onThreadsChange={setAdminThreads}
          onPrintInvoice={(order) => setInvoiceOrder(order)}
          onUpdateSupportPhone={(nextPhone) =>
            handleApplyStoreConfig({ ...storeConfig, supportPhone: nextPhone })
          }
        />
      )}

      {/* فاتورة الطلب القابلة للطباعة */}
      {user && (
        <OrderInvoiceModal
          order={invoiceOrder}
          storeName={storeConfig.storeName}
          supportPhone={activeSupportPhone}
          onClose={() => setInvoiceOrder(null)}
        />
      )}

      {/* شات الدعم المباشر للعملاء */}
      {user && !isAdmin && (
        <SupportChatDrawer
          open={supportChatOpen}
          user={user}
          supportPhone={activeSupportPhone}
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

      {/* فيديو شرح الموقع والمميزات */}
      <SiteExplainerVideoModal
        open={explainerVideoOpen}
        storeName={storeConfig.storeName}
        categories={storeConfig.categories}
        palette={activePalette}
        isOwner={Boolean(user && isAdmin)}
        userEmail={user?.email}
        autoDownload={explainerAutoDownload}
        onAutoDownloadHandled={() => setExplainerAutoDownload(false)}
        onClose={() => {
          setExplainerVideoOpen(false);
          setExplainerAutoDownload(false);
        }}
      />

      {/* نافذة تنبيه وضع الضيف عند محاولة الشراء */}
      {guestAuthPromptOpen && !user && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setGuestAuthPromptOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="الشراء متاح بعد تسجيل الدخول"
            onClick={(e) => e.stopPropagation()}
            className="glass-card w-full max-w-md rounded-3xl p-6 text-center"
          >
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-brand-accent/40 bg-brand-surface/75">
              <Lock className="h-6 w-6 text-brand-accent" />
            </div>
            <h3 className="font-display text-xl font-bold text-white">
              أنت تتصفح في وضع الضيف
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              الشراء وإضافة المنتجات للعربة أو تعديل ملف الشجرة متاح بعد تسجيل الدخول. يمكنك الاستمرار في تصفح كل المنتجات والأسعار كضيف أو تسجيل الدخول الآن.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  setGuestAuthPromptOpen(false);
                  setView('login');
                }}
                className="btn-cyan-gradient min-h-[44px] flex-1 rounded-xl px-4 text-sm font-bold"
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setGuestAuthPromptOpen(false);
                  setView('signup');
                }}
                className="min-h-[44px] flex-1 rounded-xl border border-brand-accent/45 bg-brand-surface/70 px-4 text-sm font-bold text-brand-accent hover:border-brand-accent"
              >
                إنشاء حساب
              </button>
            </div>
            <button
              type="button"
              onClick={() => setGuestAuthPromptOpen(false)}
              className="mt-3 text-xs font-medium text-slate-400 hover:text-white"
            >
              متابعة التصفح كضيف
            </button>
          </div>
        </div>
      )}

      {/* مخصص ألوان الموقع بالكامل (للمالك فقط) */}
      {user && isAdmin && (
        <ThemePaletteModal
          open={paletteModalOpen}
          isAdmin={isAdmin}
          activePalette={activePalette}
          onClose={() => setPaletteModalOpen(false)}
          onPreviewPalette={(next) => setCustomPalette(next)}
          onSavePersonalPalette={(next) => {
            setCustomPalette(next);
            saveLocalThemePalette(next);
          }}
          onResetToStoreDefault={() => {
            clearLocalThemePalette();
            setCustomPalette(null);
          }}
          onSaveStoreWidePalette={async (next) => {
            clearLocalThemePalette();
            setCustomPalette(null);
            return handleApplyStoreConfig({ ...storeConfig, themePalette: next });
          }}
        />
      )}
    </div>
  );
}
