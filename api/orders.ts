import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';

type OrderStatus = 'new' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

interface OrderItemEntry {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
}

interface PromoCouponEntry {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minSubtotal?: number;
  active: boolean;
}

interface StoreOrderEntry {
  id: string;
  orderNumber: string;
  userId: string;
  userEmail: string;
  customerName: string;
  phone: string;
  address: string;
  governorate?: string;
  governorateId?: string;
  estimatedDelivery?: string;
  notes?: string;
  items: OrderItemEntry[];
  subtotal: number;
  couponCode?: string;
  discountAmount?: number;
  shippingCost: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
}

const FREE_SHIPPING_THRESHOLD = 15000;

const GOVERNORATE_RATES: Record<string, { id: string; label: string; cost: number; eta: string }> = {
  cairo_giza: { id: 'cairo_giza', label: 'القاهرة والجيزة', cost: 100, eta: '1-2 يوم عمل' },
  alexandria: { id: 'alexandria', label: 'الإسكندرية', cost: 130, eta: '2-3 أيام عمل' },
  delta_canal: { id: 'delta_canal', label: 'الدلتا ومدن القناة', cost: 150, eta: '2-4 أيام عمل' },
  upper_egypt: { id: 'upper_egypt', label: 'محافظات الصعيد', cost: 190, eta: '3-5 أيام عمل' },
  red_sea_sinai: { id: 'red_sea_sinai', label: 'البحر الأحمر وسيناء ومطروح', cost: 220, eta: '4-6 أيام عمل' },
};

const DEFAULT_COUPONS: PromoCouponEntry[] = [
  {
    code: 'WELCOME10',
    type: 'percent',
    value: 10,
    minSubtotal: 1000,
    active: true,
  },
];

type VercelReq = IncomingMessage & { body?: unknown; url?: string };
type VercelRes = ServerResponse;

const TMP_FILE = '/tmp/store-orders-v2.json';
const KV_KEY = 'badalpro:orders-v2';
const MAX_ORDERS = 200;
const ADMIN_EMAIL = (process.env.VITE_ADMIN_EMAIL || 'beshoy786786@gmail.com').trim().toLowerCase();
const ALLOWED_STATUSES: OrderStatus[] = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'];

let memoryOrders: StoreOrderEntry[] | null = null;

async function readOrders(): Promise<StoreOrderEntry[]> {
  const kvUrl = process.env.KV_REST_API_URL;
  const kvToken = process.env.KV_REST_API_TOKEN;
  if (kvUrl && kvToken) {
    try {
      const res = await fetch(`${kvUrl}/get/${encodeURIComponent(KV_KEY)}`, {
        headers: { Authorization: `Bearer ${kvToken}` },
      });
      if (res.ok) {
        const json = (await res.json()) as { result?: string | null };
        if (json.result) {
          const parsed = JSON.parse(json.result);
          if (Array.isArray(parsed)) return parsed as StoreOrderEntry[];
        }
      }
    } catch {
      // fallback
    }
  }

  if (memoryOrders) return [...memoryOrders];

  try {
    if (fs.existsSync(TMP_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TMP_FILE, 'utf-8'));
      if (Array.isArray(parsed)) {
        memoryOrders = parsed as StoreOrderEntry[];
        return [...memoryOrders];
      }
    }
  } catch {
    // ignore
  }

  memoryOrders = [];
  return [];
}

async function writeOrders(orders: StoreOrderEntry[]): Promise<void> {
  memoryOrders = [...orders];
  try {
    fs.writeFileSync(TMP_FILE, JSON.stringify(orders), 'utf-8');
  } catch {
    // ignore
  }

  const kvUrl = process.env.KV_REST_API_URL;
  const kvToken = process.env.KV_REST_API_TOKEN;
  if (kvUrl && kvToken) {
    try {
      await fetch(`${kvUrl}/set/${encodeURIComponent(KV_KEY)}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${kvToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(JSON.stringify(orders)),
      });
    } catch {
      // ignore
    }
  }
}

async function parseJsonBody(req: VercelReq): Promise<Record<string, unknown> | null> {
  if (req.body && typeof req.body === 'object') return req.body as Record<string, unknown>;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  const chunks: Uint8Array[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : (chunk as Uint8Array));
  }
  if (chunks.length === 0) return null;
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf-8')) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function sendJson(res: VercelRes, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function isAuthorizedAdmin(req: VercelReq): boolean {
  const raw = req.headers['x-user-email'] || req.headers['x-admin-email'];
  const email = (Array.isArray(raw) ? raw[0] : raw || '').trim().toLowerCase();
  return Boolean(email && email === ADMIN_EMAIL);
}

async function readStoreCoupons(): Promise<PromoCouponEntry[]> {
  const kvUrl = process.env.KV_REST_API_URL;
  const kvToken = process.env.KV_REST_API_TOKEN;
  if (kvUrl && kvToken) {
    try {
      const res = await fetch(`${kvUrl}/get/${encodeURIComponent('badalpro:store-config')}`, {
        headers: { Authorization: `Bearer ${kvToken}` },
      });
      if (res.ok) {
        const json = (await res.json()) as { result?: string | null };
        if (json.result) {
          const parsed = JSON.parse(json.result) as { coupons?: PromoCouponEntry[] };
          if (Array.isArray(parsed?.coupons)) return parsed.coupons;
        }
      }
    } catch {
      // fallback
    }
  }
  try {
    if (fs.existsSync('/tmp/store-config.json')) {
      const parsed = JSON.parse(fs.readFileSync('/tmp/store-config.json', 'utf-8')) as {
        coupons?: PromoCouponEntry[];
      };
      if (Array.isArray(parsed?.coupons)) return parsed.coupons;
    }
  } catch {
    // fallback
  }
  return DEFAULT_COUPONS;
}

function getHeaderValue(req: VercelReq, key: string): string {
  const raw = req.headers[key];
  return (Array.isArray(raw) ? raw[0] : raw || '').trim();
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  const url = new URL(req.url || '/api/orders', 'http://localhost');

  if (req.method === 'GET') {
    const orders = await readOrders();
    if (isAuthorizedAdmin(req)) {
      sendJson(res, 200, { orders });
      return;
    }
    const reqEmail = getHeaderValue(req, 'x-user-email').toLowerCase();
    const reqUserId = getHeaderValue(req, 'x-user-id') || url.searchParams.get('userId')?.trim() || '';
    if (!reqEmail && !reqUserId) {
      sendJson(res, 403, { error: 'Forbidden' });
      return;
    }
    const customerOrders = orders.filter((o) => {
      const orderEmail = (o.userEmail || '').trim().toLowerCase();
      return (reqEmail && orderEmail === reqEmail) || (reqUserId && o.userId === reqUserId);
    });
    sendJson(res, 200, { orders: customerOrders });
    return;
  }

  if (req.method === 'POST') {
    const body = await parseJsonBody(req);
    const customerName = typeof body?.customerName === 'string' ? body.customerName.trim() : '';
    const phone = typeof body?.phone === 'string' ? body.phone.trim() : '';
    const address = typeof body?.address === 'string' ? body.address.trim() : '';
    const userId = typeof body?.userId === 'string' ? body.userId.trim().slice(0, 128) : 'guest';
    const userEmail = typeof body?.userEmail === 'string' ? body.userEmail.trim().slice(0, 128) : '';
    const governorateIdRaw =
      typeof body?.governorateId === 'string' ? body.governorateId.trim() : 'cairo_giza';
    const governorateMeta = GOVERNORATE_RATES[governorateIdRaw] ?? GOVERNORATE_RATES.cairo_giza;
    const notes = typeof body?.notes === 'string' ? body.notes.trim().slice(0, 250) : '';
    const rawCouponCode =
      typeof body?.couponCode === 'string' ? body.couponCode.trim().toUpperCase().slice(0, 32) : '';
    const rawItems = Array.isArray(body?.items) ? body.items : [];

    if (!customerName || customerName.length > 80) {
      sendJson(res, 400, { error: 'الاسم مطلوب.' });
      return;
    }
    if (!phone || phone.length < 7 || phone.length > 30) {
      sendJson(res, 400, { error: 'رقم الموبايل غير صحيح.' });
      return;
    }
    if (!address || address.length > 300) {
      sendJson(res, 400, { error: 'العنوان مطلوب.' });
      return;
    }

    const items: OrderItemEntry[] = rawItems
      .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object'))
      .slice(0, 50)
      .map((i) => {
        const selectedSize =
          typeof i.selectedSize === 'string' ? i.selectedSize.trim().slice(0, 40) : '';
        const selectedColor =
          typeof i.selectedColor === 'string' ? i.selectedColor.trim().slice(0, 40) : '';
        return {
          productId: String(i.productId || '').slice(0, 80),
          name: String(i.name || '').slice(0, 120),
          price: Math.max(0, Number(i.price) || 0),
          quantity: Math.max(1, Math.min(99, Math.floor(Number(i.quantity) || 1))),
          ...(selectedSize ? { selectedSize } : {}),
          ...(selectedColor ? { selectedColor } : {}),
        };
      })
      .filter((i) => i.productId && i.name && i.price > 0);

    if (items.length === 0) {
      sendJson(res, 400, { error: 'السلة فارغة.' });
      return;
    }

    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    let appliedCouponCode: string | undefined;
    let discountAmount = 0;
    if (rawCouponCode) {
      const couponsList = await readStoreCoupons();
      const matched = couponsList.find(
        (c) => c && c.active && String(c.code || '').trim().toUpperCase() === rawCouponCode
      );
      if (matched && (!matched.minSubtotal || subtotal >= matched.minSubtotal)) {
        appliedCouponCode = matched.code.trim().toUpperCase();
        if (matched.type === 'percent') {
          discountAmount = Math.min(
            subtotal,
            Math.round((subtotal * Math.min(90, Math.max(1, matched.value))) / 100)
          );
        } else {
          discountAmount = Math.min(subtotal, Math.max(0, Math.round(matched.value)));
        }
      }
    }

    const netSubtotal = Math.max(0, subtotal - discountAmount);
    const shippingCost = netSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : governorateMeta.cost;
    const total = netSubtotal + shippingCost;
    const newOrder: StoreOrderEntry = {
      id: `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      orderNumber: `LQ-${Math.floor(100000 + Math.random() * 900000)}`,
      userId,
      userEmail,
      customerName,
      phone,
      address,
      governorate: governorateMeta.label,
      governorateId: governorateMeta.id,
      estimatedDelivery: governorateMeta.eta,
      ...(notes ? { notes } : {}),
      items,
      subtotal,
      ...(appliedCouponCode && discountAmount > 0
        ? { couponCode: appliedCouponCode, discountAmount }
        : {}),
      shippingCost,
      total,
      status: 'new',
      createdAt: new Date().toISOString(),
    };

    const orders = await readOrders();
    await writeOrders([newOrder, ...orders].slice(0, MAX_ORDERS));
    sendJson(res, 201, { order: newOrder });
    return;
  }

  if (req.method === 'PATCH') {
    const body = await parseJsonBody(req);
    const pathMatch = url.pathname.match(/\/api\/orders\/([^/?#]+)/);
    const orderId = decodeURIComponent(pathMatch?.[1] || String(body?.orderId || '')).trim();
    const status = String(body?.status || '') as OrderStatus;
    if (!orderId || !ALLOWED_STATUSES.includes(status)) {
      sendJson(res, 400, { error: 'Invalid status' });
      return;
    }

    const orders = await readOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx < 0) {
      sendJson(res, 404, { error: 'Order not found' });
      return;
    }

    const targetOrder = orders[idx];
    if (!isAuthorizedAdmin(req)) {
      const reqEmail = getHeaderValue(req, 'x-user-email').toLowerCase();
      const reqUserId = getHeaderValue(req, 'x-user-id');
      const orderEmail = (targetOrder.userEmail || '').trim().toLowerCase();
      const ownsOrder =
        (reqEmail && orderEmail === reqEmail) || (reqUserId && targetOrder.userId === reqUserId);
      if (!ownsOrder || status !== 'cancelled') {
        sendJson(res, 403, { error: 'غير مصرح لك بتعديل هذا الطلب.' });
        return;
      }
      if (targetOrder.status !== 'new' && targetOrder.status !== 'confirmed') {
        sendJson(res, 400, { error: 'لا يمكن إلغاء الطلب بعد بدء الشحن أو التسليم.' });
        return;
      }
    }

    orders[idx] = { ...targetOrder, status };
    await writeOrders(orders);
    sendJson(res, 200, { order: orders[idx] });
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}
