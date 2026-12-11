import type {
  AuthUser,
  OrderItem,
  OrderStatus,
  Product,
  ProductReview,
  PromoCoupon,
  StoreConfig,
  StoreOrder,
  SupportMessage,
  SupportThread,
  TreeVisitorBadge,
} from '../types';

export interface GovernorateShippingRate {
  id: string;
  label: string;
  cost: number;
  eta: string;
}

export const FREE_SHIPPING_THRESHOLD = 15000;

export const GOVERNORATE_SHIPPING_RATES: GovernorateShippingRate[] = [
  { id: 'cairo_giza', label: 'القاهرة والجيزة', cost: 100, eta: '1-2 يوم عمل' },
  { id: 'alexandria', label: 'الإسكندرية', cost: 130, eta: '2-3 أيام عمل' },
  { id: 'delta_canal', label: 'الدلتا ومدن القناة', cost: 150, eta: '2-4 أيام عمل' },
  { id: 'upper_egypt', label: 'محافظات الصعيد', cost: 190, eta: '3-5 أيام عمل' },
  { id: 'red_sea_sinai', label: 'البحر الأحمر وسيناء ومطروح', cost: 220, eta: '4-6 أيام عمل' },
];

export function resolveShippingByGovernorate(
  governorateId: string,
  netSubtotal: number
): { governorate: GovernorateShippingRate; cost: number } {
  const matched =
    GOVERNORATE_SHIPPING_RATES.find((g) => g.id === governorateId) ??
    GOVERNORATE_SHIPPING_RATES[0];
  const cost = netSubtotal <= 0 || netSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : matched.cost;
  return { governorate: matched, cost };
}

export function resolveProductVariants(product: Product): { sizes: string[]; colors: string[] } {
  const customSizes = Array.isArray(product.sizes)
    ? product.sizes.map((s) => s.trim()).filter(Boolean)
    : [];
  const customColors = Array.isArray(product.colors)
    ? product.colors.map((c) => c.trim()).filter(Boolean)
    : [];

  if (customSizes.length > 0 || customColors.length > 0) {
    return { sizes: customSizes, colors: customColors };
  }

  const lowerName = product.name.toLowerCase();
  const isBikeCat = product.category === 'trinx' || product.category === 'glaxy';
  const looksLikeBike =
    isBikeCat ||
    lowerName.includes('دراجة') ||
    lowerName.includes('عجلة') ||
    lowerName.includes('trinx') ||
    lowerName.includes('galaxy');

  if (looksLikeBike) {
    let sizes = ['26"', '27.5"', '29"'];
    if (lowerName.includes('20')) {
      sizes = ['20" (طي سريع)'];
    } else if (lowerName.includes('700c') || lowerName.includes('طريق') || lowerName.includes('سباق')) {
      sizes = ['50 سم (700C)', '54 سم (700C)'];
    } else if (lowerName.includes('29')) {
      sizes = ['29"', '27.5"', '26"'];
    }
    return {
      sizes,
      colors: ['أسود مطفي', 'أخضر زمردي', 'أزرق معدني', 'رمادي تيتانيوم'],
    };
  }

  if (product.category === 'accessories' || lowerName.includes('خوذة')) {
    return {
      sizes: ['مقاس موحد (قابل للضبط)'],
      colors: ['أسود', 'رمادي', 'أحمر رياضي'],
    };
  }

  return { sizes: [], colors: [] };
}

export const SUPPORT_PHONE = '01204488608';

export const DEFAULT_STORE_COUPONS: PromoCoupon[] = [
  {
    code: 'WELCOME10',
    type: 'percent',
    value: 10,
    minSubtotal: 1000,
    active: true,
    label: 'خصم ترحيبي 10%',
  },
];

export function resolveSupportPhone(config?: Pick<StoreConfig, 'supportPhone'> | null): string {
  if (!config || config.supportPhone === undefined) return SUPPORT_PHONE;
  return config.supportPhone.trim();
}

export function resolveStoreCoupons(config?: Pick<StoreConfig, 'coupons'> | null): PromoCoupon[] {
  if (!config || !Array.isArray(config.coupons)) return DEFAULT_STORE_COUPONS;
  return config.coupons;
}

export function evaluateCouponDiscount(
  subtotal: number,
  rawCode: string,
  coupons: PromoCoupon[]
): { coupon: PromoCoupon | null; discountAmount: number; error: string | null } {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { coupon: null, discountAmount: 0, error: 'أدخل كود الخصم أولاً.' };
  }
  const matched = coupons.find((c) => c.code.trim().toUpperCase() === code);
  if (!matched || !matched.active) {
    return { coupon: null, discountAmount: 0, error: 'كود الخصم غير صالح أو منتهي حالياً.' };
  }
  if (matched.minSubtotal && subtotal < matched.minSubtotal) {
    return {
      coupon: null,
      discountAmount: 0,
      error: `الحد الأدنى لتفعيل هذا الكوبون ${matched.minSubtotal.toLocaleString('en-US')} ج.م.`,
    };
  }
  const discountAmount =
    matched.type === 'percent'
      ? Math.min(subtotal, Math.round((subtotal * Math.min(90, Math.max(1, matched.value))) / 100))
      : Math.min(subtotal, Math.max(0, Math.round(matched.value)));
  return { coupon: matched, discountAmount, error: null };
}

const ORDERS_CACHE_KEY = 'laqta_orders_cache_v1';
const SUPPORT_CACHE_KEY = 'laqta_support_cache_v1';

function readCachedOrders(): StoreOrder[] {
  try {
    const raw = localStorage.getItem(ORDERS_CACHE_KEY);
    return raw ? (JSON.parse(raw) as StoreOrder[]) : [];
  } catch {
    return [];
  }
}

function writeCachedOrders(orders: StoreOrder[]): void {
  try {
    localStorage.setItem(ORDERS_CACHE_KEY, JSON.stringify(orders));
  } catch {
    // ignore storage errors
  }
}

function readCachedThreads(): SupportThread[] {
  try {
    const raw = localStorage.getItem(SUPPORT_CACHE_KEY);
    return raw ? (JSON.parse(raw) as SupportThread[]) : [];
  } catch {
    return [];
  }
}

function writeCachedThreads(threads: SupportThread[]): void {
  try {
    localStorage.setItem(SUPPORT_CACHE_KEY, JSON.stringify(threads));
  } catch {
    // ignore storage errors
  }
}

export async function submitStoreOrder(params: {
  user: AuthUser | null;
  customerName: string;
  phone: string;
  address: string;
  governorateId?: string;
  notes?: string;
  items: OrderItem[];
  couponCode?: string;
}): Promise<{ order: StoreOrder | null; error: string | null }> {
  const userId = params.user?.id || params.user?.email || 'guest';
  const userEmail = params.user?.email || '';

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(userEmail ? { 'x-user-email': userEmail } : {}),
        ...(userId ? { 'x-user-id': userId } : {}),
      },
      body: JSON.stringify({
        userId,
        userEmail,
        customerName: params.customerName,
        phone: params.phone,
        address: params.address,
        governorateId: params.governorateId || 'cairo_giza',
        ...(params.notes?.trim() ? { notes: params.notes.trim() } : {}),
        items: params.items,
        ...(params.couponCode ? { couponCode: params.couponCode } : {}),
      }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        order: null,
        error: 'الخادم لم يستجب بصيغة صحيحة. يرجى تحديث الصفحة والمحاولة مرة أخرى.',
      };
    }
    if (res.ok) {
      const data = (await res.json()) as { order?: StoreOrder };
      if (data.order) {
        const current = readCachedOrders();
        writeCachedOrders([data.order, ...current.filter((o) => o.id !== data.order!.id)]);
        return { order: data.order, error: null };
      }
    }
    const errData = (await res.json().catch(() => ({}))) as { error?: string };
    return { order: null, error: errData.error || 'تعذر إرسال الطلب، حاول مرة أخرى.' };
  } catch {
    return {
      order: null,
      error: 'تعذر الاتصال بخادم الطلبات، تأكد من اتصال الإنترنت وحاول مرة أخرى.',
    };
  }
}

export async function fetchMyOrders(user: AuthUser): Promise<StoreOrder[]> {
  const userId = user.id || user.email.trim().toLowerCase();
  const userEmail = user.email.trim().toLowerCase();
  try {
    const res = await fetch(`/api/orders?userId=${encodeURIComponent(userId)}`, {
      cache: 'no-store',
      headers: {
        ...(userEmail ? { 'x-user-email': userEmail } : {}),
        ...(userId ? { 'x-user-id': userId } : {}),
      },
    });
    if (res.ok) {
      const data = (await res.json()) as { orders?: StoreOrder[] };
      if (Array.isArray(data.orders)) {
        return data.orders;
      }
    }
  } catch {
    // fallback
  }
  return readCachedOrders().filter(
    (o) =>
      (userEmail && o.userEmail?.toLowerCase() === userEmail) ||
      (userId && o.userId === userId)
  );
}

export async function cancelMyOrder(
  user: AuthUser,
  orderId: string
): Promise<{ order: StoreOrder | null; error: string | null }> {
  const userId = user.id || user.email.trim().toLowerCase();
  const userEmail = user.email.trim().toLowerCase();
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(userEmail ? { 'x-user-email': userEmail } : {}),
        ...(userId ? { 'x-user-id': userId } : {}),
      },
      body: JSON.stringify({ status: 'cancelled' }),
    });
    const data = (await res.json().catch(() => ({}))) as { order?: StoreOrder; error?: string };
    if (res.ok && data.order) {
      return { order: data.order, error: null };
    }
    return { order: null, error: data.error || 'تعذر إلغاء الطلب.' };
  } catch {
    return { order: null, error: 'تعذر الاتصال بالخادم لإلغاء الطلب.' };
  }
}

export async function fetchProductReviews(productId?: string): Promise<ProductReview[]> {
  const query = productId ? `?productId=${encodeURIComponent(productId)}` : '';
  try {
    const res = await fetch(`/api/reviews${query}`, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { reviews?: ProductReview[] };
      if (Array.isArray(data.reviews)) return data.reviews;
    }
  } catch {
    // fallback
  }
  return [];
}

export async function submitProductReview(params: {
  user: AuthUser;
  productId: string;
  rating: number;
  comment: string;
}): Promise<{ review: ProductReview | null; error: string | null }> {
  try {
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-email': params.user.email,
      },
      body: JSON.stringify({
        productId: params.productId,
        userId: params.user.id || params.user.email,
        userEmail: params.user.email,
        authorName: params.user.fullName || params.user.email.split('@')[0],
        rating: params.rating,
        comment: params.comment,
      }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      review?: ProductReview;
      error?: string;
    };
    if (res.ok && data.review) {
      return { review: data.review, error: null };
    }
    return { review: null, error: data.error || 'تعذر حفظ التقييم.' };
  } catch {
    return { review: null, error: 'تعذر الاتصال بالخادم لحفظ التقييم.' };
  }
}

export async function fetchAdminOrders(user: AuthUser): Promise<StoreOrder[]> {
  try {
    const res = await fetch('/api/orders', {
      cache: 'no-store',
      headers: { 'x-user-email': user.email },
    });
    if (res.ok) {
      const data = (await res.json()) as { orders?: StoreOrder[] };
      if (Array.isArray(data.orders)) {
        writeCachedOrders(data.orders);
        return data.orders;
      }
    }
  } catch {
    // fallback
  }
  return readCachedOrders();
}

export async function updateAdminOrderStatus(
  user: AuthUser,
  orderId: string,
  status: OrderStatus
): Promise<StoreOrder | null> {
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-user-email': user.email,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      const data = (await res.json()) as { order?: StoreOrder };
      if (data.order) {
        const updated = readCachedOrders().map((o) => (o.id === orderId ? data.order! : o));
        writeCachedOrders(updated);
        return data.order;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export async function fetchMySupportThread(user: AuthUser): Promise<SupportThread | null> {
  const threadId = user.id || user.email.trim().toLowerCase();
  try {
    const res = await fetch(`/api/support/threads?userId=${encodeURIComponent(threadId)}`, {
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { thread?: SupportThread | null };
      if (data.thread) {
        const existing = readCachedThreads().filter((t) => t.threadId !== threadId);
        writeCachedThreads([data.thread, ...existing]);
        return data.thread;
      }
      return null;
    }
  } catch {
    // fallback
  }
  return readCachedThreads().find((t) => t.threadId === threadId) ?? null;
}

export async function fetchAdminSupportThreads(user: AuthUser): Promise<SupportThread[]> {
  try {
    const res = await fetch('/api/support/threads', {
      cache: 'no-store',
      headers: { 'x-user-email': user.email },
    });
    if (res.ok) {
      const data = (await res.json()) as { threads?: SupportThread[] };
      if (Array.isArray(data.threads)) {
        writeCachedThreads(data.threads);
        return data.threads;
      }
    }
  } catch {
    // fallback
  }
  return readCachedThreads();
}

export async function markSupportThreadRead(user: AuthUser, threadId: string): Promise<void> {
  try {
    await fetch(`/api/support/threads/${encodeURIComponent(threadId)}/read`, {
      method: 'POST',
      headers: { 'x-user-email': user.email },
    });
  } catch {
    // ignore
  }
}

export async function compressChatImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('حجم الصورة كبير جداً، يرجى اختيار صورة أصغر من 15 ميجابايت.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر قراءة الصورة المختارة.'));
      el.src = objectUrl;
    });

    const maxDim = 1080;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('تعذر معالجة الصورة.');

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    let dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    if (dataUrl.length > 750_000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.65);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function sendSupportMessage(params: {
  user: AuthUser;
  threadId: string;
  senderRole: 'customer' | 'owner';
  text: string;
  imageUrl?: string;
  id?: string;
}): Promise<{ message: SupportMessage | null; thread: SupportThread | null; error: string | null }> {
  const senderName =
    params.senderRole === 'owner'
      ? 'الدعم الفني'
      : params.user.fullName || params.user.email.split('@')[0] || 'عميل';

  try {
    const res = await fetch('/api/support/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-email': params.user.email,
      },
      body: JSON.stringify({
        id: params.id,
        threadId: params.threadId,
        senderRole: params.senderRole,
        senderName,
        text: params.text,
        ...(params.imageUrl ? { imageUrl: params.imageUrl } : {}),
        customerEmail: params.senderRole === 'customer' ? params.user.email : undefined,
        customerAvatar: params.senderRole === 'customer' ? params.user.avatarUrl : undefined,
      }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { message: null, thread: null, error: 'تعذر الوصول لخادم الدعم، حاول تحديث الصفحة.' };
    }
    if (res.ok) {
      const data = (await res.json()) as { message?: SupportMessage; thread?: SupportThread };
      if (data.thread) {
        const others = readCachedThreads().filter((t) => t.threadId !== data.thread!.threadId);
        writeCachedThreads([data.thread, ...others]);
      }
      return { message: data.message ?? null, thread: data.thread ?? null, error: null };
    }
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    return { message: null, thread: null, error: err.error || 'تعذر إرسال الرسالة.' };
  } catch {
    return { message: null, thread: null, error: 'تعذر الاتصال بخادم الدردشة حالياً.' };
  }
}

export interface SupportSocketHandlers {
  onOrderCreated?: (order: StoreOrder) => void;
  onOrderUpdated?: (order: StoreOrder) => void;
  onSupportMessage?: (payload: {
    threadId: string;
    message: SupportMessage;
    thread?: SupportThread;
  }) => void;
  onThreadUpdated?: (thread: SupportThread) => void;
  onStoreConfigUpdated?: (config: StoreConfig) => void;
  onReviewCreated?: (review: ProductReview) => void;
  onTreeVisitorsUpdated?: (visitors: TreeVisitorBadge[]) => void;
  onReconnect?: () => void;
}

export function connectSupportSocket(user: AuthUser, handlers: SupportSocketHandlers): () => void {
  let closed = false;
  let ws: WebSocket | null = null;
  let wsOpen = false;
  let reconnectTimer: number | null = null;
  let fallbackPollTimer: number | null = null;
  let attempt = 0;

  const userId = user.id || user.email.trim().toLowerCase();

  const stopFallbackPolling = () => {
    if (fallbackPollTimer !== null) {
      window.clearInterval(fallbackPollTimer);
      fallbackPollTimer = null;
    }
  };

  const startFallbackPolling = () => {
    if (closed || fallbackPollTimer !== null) return;
    fallbackPollTimer = window.setInterval(() => {
      if (!closed && !wsOpen && document.visibilityState !== 'hidden') {
        handlers.onReconnect?.();
      }
    }, 4500);
  };

  const connect = () => {
    if (closed) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/support`;

    try {
      ws = new WebSocket(wsUrl);
    } catch {
      wsOpen = false;
      startFallbackPolling();
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      const wasReconnect = attempt > 0;
      attempt = 0;
      wsOpen = true;
      stopFallbackPolling();
      ws?.send(
        JSON.stringify({
          type: 'auth:hello',
          userId,
          email: user.email,
        })
      );
      if (wasReconnect) {
        handlers.onReconnect?.();
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(String(event.data)) as Record<string, unknown>;
        if (data.type === 'order:created' && data.order) {
          handlers.onOrderCreated?.(data.order as StoreOrder);
        } else if (data.type === 'order:updated' && data.order) {
          handlers.onOrderUpdated?.(data.order as StoreOrder);
        } else if (data.type === 'support:message' && data.message && typeof data.threadId === 'string') {
          handlers.onSupportMessage?.({
            threadId: data.threadId,
            message: data.message as SupportMessage,
            thread: data.thread as SupportThread | undefined,
          });
        } else if (data.type === 'support:thread_updated' && data.thread) {
          handlers.onThreadUpdated?.(data.thread as SupportThread);
        } else if (data.type === 'store:config_updated' && data.config) {
          handlers.onStoreConfigUpdated?.(data.config as StoreConfig);
        } else if (data.type === 'review:created' && data.review) {
          handlers.onReviewCreated?.(data.review as ProductReview);
        } else if (data.type === 'tree:visitors_updated' && Array.isArray(data.visitors)) {
          handlers.onTreeVisitorsUpdated?.(data.visitors as TreeVisitorBadge[]);
        }
      } catch {
        // ignore invalid json
      }
    };

    ws.onclose = () => {
      wsOpen = false;
      if (!closed) {
        startFallbackPolling();
        scheduleReconnect();
      }
    };

    ws.onerror = () => {
      wsOpen = false;
      ws?.close();
    };
  };

  const scheduleReconnect = () => {
    if (closed) return;
    const delay = Math.min(10000, 1500 * Math.pow(1.6, attempt));
    attempt += 1;
    reconnectTimer = window.setTimeout(connect, delay);
  };

  const handleVisibilityOrFocus = () => {
    if (!closed && document.visibilityState !== 'hidden') {
      handlers.onReconnect?.();
    }
  };

  window.addEventListener('focus', handleVisibilityOrFocus);
  document.addEventListener('visibilitychange', handleVisibilityOrFocus);
  connect();

  return () => {
    closed = true;
    wsOpen = false;
    stopFallbackPolling();
    window.removeEventListener('focus', handleVisibilityOrFocus);
    document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
    ws?.close();
  };
}
