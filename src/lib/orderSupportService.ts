import type {
  AuthUser,
  OrderItem,
  OrderStatus,
  StoreConfig,
  StoreOrder,
  SupportMessage,
  SupportThread,
} from '../types';

export const SUPPORT_PHONE = '01204488608';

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
  items: OrderItem[];
}): Promise<{ order: StoreOrder | null; error: string | null }> {
  const userId = params.user?.id || params.user?.email || 'guest';
  const userEmail = params.user?.email || '';

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        userEmail,
        customerName: params.customerName,
        phone: params.phone,
        address: params.address,
        items: params.items,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { order?: StoreOrder };
      if (data.order) {
        const current = readCachedOrders();
        writeCachedOrders([data.order, ...current.filter((o) => o.id !== data.order!.id)]);
        return { order: data.order, error: null };
      }
    } else if (res.status >= 400 && res.status < 500) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      return { order: null, error: errData.error || 'تعذر إرسال الطلب.' };
    }
  } catch {
    // fall back to local cache if serverless route is unavailable
  }

  const subtotal = params.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const shippingCost = subtotal >= 15000 ? 0 : 150;
  const fallbackOrder: StoreOrder = {
    id: `ord-${Date.now().toString(36)}`,
    orderNumber: `LQ-${Math.floor(100000 + Math.random() * 900000)}`,
    userId,
    userEmail,
    customerName: params.customerName.trim(),
    phone: params.phone.trim(),
    address: params.address.trim(),
    items: params.items,
    subtotal,
    shippingCost,
    total: subtotal + shippingCost,
    status: 'new',
    createdAt: new Date().toISOString(),
  };
  writeCachedOrders([fallbackOrder, ...readCachedOrders()]);
  return { order: fallbackOrder, error: null };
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

export async function sendSupportMessage(params: {
  user: AuthUser;
  threadId: string;
  senderRole: 'customer' | 'owner';
  text: string;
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
        customerEmail: params.senderRole === 'customer' ? params.user.email : undefined,
        customerAvatar: params.senderRole === 'customer' ? params.user.avatarUrl : undefined,
      }),
    });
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
  onReconnect?: () => void;
}

export function connectSupportSocket(user: AuthUser, handlers: SupportSocketHandlers): () => void {
  let closed = false;
  let ws: WebSocket | null = null;
  let reconnectTimer: number | null = null;
  let attempt = 0;

  const userId = user.id || user.email.trim().toLowerCase();

  const connect = () => {
    if (closed) return;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/support`;

    try {
      ws = new WebSocket(wsUrl);
    } catch {
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      const wasReconnect = attempt > 0;
      attempt = 0;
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
        }
      } catch {
        // ignore invalid json
      }
    };

    ws.onclose = () => {
      if (!closed) scheduleReconnect();
    };

    ws.onerror = () => {
      ws?.close();
    };
  };

  const scheduleReconnect = () => {
    if (closed) return;
    const delay = Math.min(10000, 1200 * Math.pow(1.6, attempt));
    attempt += 1;
    reconnectTimer = window.setTimeout(connect, delay);
  };

  connect();

  return () => {
    closed = true;
    if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
    ws?.close();
  };
}
