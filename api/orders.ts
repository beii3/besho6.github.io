import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';

type OrderStatus = 'new' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

interface OrderItemEntry {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}

interface StoreOrderEntry {
  id: string;
  orderNumber: string;
  userId: string;
  userEmail: string;
  customerName: string;
  phone: string;
  address: string;
  items: OrderItemEntry[];
  subtotal: number;
  shippingCost: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
}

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

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  const url = new URL(req.url || '/api/orders', 'http://localhost');

  if (req.method === 'GET') {
    if (!isAuthorizedAdmin(req)) {
      sendJson(res, 403, { error: 'Forbidden' });
      return;
    }
    const orders = await readOrders();
    sendJson(res, 200, { orders });
    return;
  }

  if (req.method === 'POST') {
    const body = await parseJsonBody(req);
    const customerName = typeof body?.customerName === 'string' ? body.customerName.trim() : '';
    const phone = typeof body?.phone === 'string' ? body.phone.trim() : '';
    const address = typeof body?.address === 'string' ? body.address.trim() : '';
    const userId = typeof body?.userId === 'string' ? body.userId.trim().slice(0, 128) : 'guest';
    const userEmail = typeof body?.userEmail === 'string' ? body.userEmail.trim().slice(0, 128) : '';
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
      .map((i) => ({
        productId: String(i.productId || '').slice(0, 80),
        name: String(i.name || '').slice(0, 120),
        price: Math.max(0, Number(i.price) || 0),
        quantity: Math.max(1, Math.min(99, Math.floor(Number(i.quantity) || 1))),
      }))
      .filter((i) => i.productId && i.name && i.price > 0);

    if (items.length === 0) {
      sendJson(res, 400, { error: 'السلة فارغة.' });
      return;
    }

    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const shippingCost = subtotal >= 15000 ? 0 : 150;
    const total = subtotal + shippingCost;
    const newOrder: StoreOrderEntry = {
      id: `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      orderNumber: `LQ-${Math.floor(100000 + Math.random() * 900000)}`,
      userId,
      userEmail,
      customerName,
      phone,
      address,
      items,
      subtotal,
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
    if (!isAuthorizedAdmin(req)) {
      sendJson(res, 403, { error: 'Forbidden' });
      return;
    }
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
    orders[idx] = { ...orders[idx], status };
    await writeOrders(orders);
    sendJson(res, 200, { order: orders[idx] });
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}
