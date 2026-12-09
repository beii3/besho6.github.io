import { FORMAT_PRICE } from '../data/products';
import type { AuthUser, OrderItem, OrderStatus, StoreOrder } from '../types';
import { isAdminUser } from './authService';

const LOCAL_ORDERS_KEY = 'laqta_store_orders_v1';
const LOCAL_WHATSAPP_KEY = 'laqta_owner_whatsapp_v1';
const DEFAULT_OWNER_WHATSAPP = '201204488608';

function readLocalOrders(): StoreOrder[] {
  try {
    const raw = localStorage.getItem(LOCAL_ORDERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StoreOrder[]) : [];
    }
  } catch {
    // ignore
  }
  return [];
}

function saveLocalOrders(orders: StoreOrder[]): void {
  try {
    localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(orders));
  } catch {
    // ignore
  }
}

export function normalizeWhatsappNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return DEFAULT_OWNER_WHATSAPP;
  if (digits.startsWith('01') && digits.length === 11) {
    return `2${digits}`;
  }
  if (digits.startsWith('00')) {
    return digits.slice(2);
  }
  return digits;
}

export function getSavedStoreWhatsapp(): string {
  try {
    const raw = localStorage.getItem(LOCAL_WHATSAPP_KEY);
    if (raw && raw.trim()) return normalizeWhatsappNumber(raw);
  } catch {
    // ignore
  }
  return DEFAULT_OWNER_WHATSAPP;
}

export function setSavedStoreWhatsapp(rawNumber: string): string {
  const normalized = normalizeWhatsappNumber(rawNumber);
  try {
    localStorage.setItem(LOCAL_WHATSAPP_KEY, normalized);
  } catch {
    // ignore
  }
  return normalized;
}

export async function fetchStoreWhatsapp(): Promise<string> {
  try {
    const res = await fetch('/api/orders?settings=1', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { whatsappNumber?: string };
      if (data.whatsappNumber) {
        return setSavedStoreWhatsapp(data.whatsappNumber);
      }
    }
  } catch {
    // fallback
  }
  return getSavedStoreWhatsapp();
}

export async function saveStoreWhatsappRemote(
  user: AuthUser | null,
  rawNumber: string
): Promise<string> {
  const normalized = setSavedStoreWhatsapp(rawNumber);
  if (!isAdminUser(user)) return normalized;
  try {
    await fetch('/api/orders', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-email': user?.email || '',
      },
      body: JSON.stringify({ whatsappNumber: normalized }),
    });
  } catch {
    // keep local override
  }
  return normalized;
}

export function buildOrderWhatsAppUrl(order: StoreOrder, whatsappNumber?: string): string {
  const phone = normalizeWhatsappNumber(whatsappNumber || getSavedStoreWhatsapp());
  const itemsText = order.items
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.name} × ${item.quantity} = ${FORMAT_PRICE(item.price * item.quantity)}`
    )
    .join('\n');

  const lines = [
    `طلب جديد رقم: ${order.orderNumber}`,
    `الاسم: ${order.customerName}`,
    `الموبايل: ${order.phone}`,
    `العنوان: ${order.address}`,
    '',
    'المنتجات:',
    itemsText,
    '',
    `الشحن: ${order.shippingCost === 0 ? 'مجاني' : FORMAT_PRICE(order.shippingCost)}`,
    `الإجمالي الكلي: ${FORMAT_PRICE(order.total)}`,
  ];

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export async function submitStoreOrder(params: {
  user: AuthUser | null;
  customerName: string;
  phone: string;
  address: string;
  items: OrderItem[];
  subtotal: number;
  shippingCost: number;
  total: number;
}): Promise<StoreOrder> {
  const generatedNumber = `LQ-${Math.floor(100000 + Math.random() * 900000)}`;
  const fallbackOrder: StoreOrder = {
    id: `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    orderNumber: generatedNumber,
    userId: params.user?.id,
    customerName: params.customerName.trim(),
    phone: params.phone.trim(),
    address: params.address.trim(),
    items: params.items,
    subtotal: params.subtotal,
    shippingCost: params.shippingCost,
    total: params.total,
    status: 'new',
    createdAt: new Date().toISOString(),
  };

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fallbackOrder),
    });
    if (res.ok) {
      const data = (await res.json()) as { order?: StoreOrder };
      if (data.order) {
        const local = readLocalOrders();
        saveLocalOrders([data.order, ...local.filter((o) => o.id !== data.order!.id)]);
        return data.order;
      }
    }
  } catch {
    // fallback to localStorage
  }

  const local = readLocalOrders();
  saveLocalOrders([fallbackOrder, ...local]);
  return fallbackOrder;
}

export async function fetchAdminOrders(user: AuthUser | null): Promise<StoreOrder[]> {
  if (!isAdminUser(user)) return [];

  try {
    const res = await fetch('/api/orders', {
      headers: { 'x-admin-email': user?.email || '' },
      cache: 'no-store',
    });
    if (res.ok) {
      const data = (await res.json()) as { orders?: StoreOrder[]; whatsappNumber?: string };
      if (data.whatsappNumber) {
        setSavedStoreWhatsapp(data.whatsappNumber);
      }
      if (Array.isArray(data.orders)) {
        saveLocalOrders(data.orders);
        return data.orders;
      }
    }
  } catch {
    // fallback to localStorage
  }
  return readLocalOrders();
}

export async function updateAdminOrderStatus(
  user: AuthUser | null,
  orderId: string,
  status: OrderStatus
): Promise<StoreOrder[]> {
  if (!isAdminUser(user)) return [];

  try {
    const res = await fetch('/api/orders', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-email': user?.email || '',
      },
      body: JSON.stringify({ orderId, status }),
    });
    if (res.ok) {
      const data = (await res.json()) as { orders?: StoreOrder[] };
      if (Array.isArray(data.orders)) {
        saveLocalOrders(data.orders);
        return data.orders;
      }
    }
  } catch {
    // fallback
  }

  const next = readLocalOrders().map((o) => (o.id === orderId ? { ...o, status } : o));
  saveLocalOrders(next);
  return next;
}

export async function deleteAdminOrder(
  user: AuthUser | null,
  orderId: string
): Promise<StoreOrder[]> {
  if (!isAdminUser(user)) return [];

  try {
    const res = await fetch(`/api/orders?id=${encodeURIComponent(orderId)}`, {
      method: 'DELETE',
      headers: { 'x-admin-email': user?.email || '' },
    });
    if (res.ok) {
      const data = (await res.json()) as { orders?: StoreOrder[] };
      if (Array.isArray(data.orders)) {
        saveLocalOrders(data.orders);
        return data.orders;
      }
    }
  } catch {
    // fallback
  }

  const next = readLocalOrders().filter((o) => o.id !== orderId);
  saveLocalOrders(next);
  return next;
}
