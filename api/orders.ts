import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';

type OrderStatus = 'new' | 'processing' | 'delivered' | 'cancelled';

interface OrderItemEntry {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}

interface StoreOrderEntry {
  id: string;
  orderNumber: string;
  userId?: string;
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

interface OrdersStoreState {
  whatsappNumber: string;
  orders: StoreOrderEntry[];
}

type VercelReq = IncomingMessage & { body?: unknown; url?: string };
type VercelRes = ServerResponse;

const TMP_FILE = '/tmp/store-orders.json';
const KV_KEY = 'badalpro:orders-state';
const MAX_ORDERS = 200;
const ADMIN_EMAIL = (process.env.VITE_ADMIN_EMAIL || 'beshoy786786@gmail.com').trim().toLowerCase();
const DEFAULT_WHATSAPP = '201204488608';

let memoryState: OrdersStoreState | null = null;

async function readState(): Promise<OrdersStoreState> {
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
          const parsed = JSON.parse(json.result) as Partial<OrdersStoreState>;
          return {
            whatsappNumber: parsed.whatsappNumber || DEFAULT_WHATSAPP,
            orders: Array.isArray(parsed.orders) ? parsed.orders : [],
          };
        }
      }
    } catch {
      // fallback
    }
  }

  if (memoryState) return { ...memoryState, orders: [...memoryState.orders] };

  try {
    if (fs.existsSync(TMP_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TMP_FILE, 'utf-8')) as Partial<OrdersStoreState>;
      memoryState = {
        whatsappNumber: parsed.whatsappNumber || DEFAULT_WHATSAPP,
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      };
      return { ...memoryState, orders: [...memoryState.orders] };
    }
  } catch {
    // ignore
  }

  memoryState = { whatsappNumber: DEFAULT_WHATSAPP, orders: [] };
  return { ...memoryState, orders: [] };
}

async function writeState(state: OrdersStoreState): Promise<void> {
  memoryState = { ...state, orders: [...state.orders] };
  try {
    fs.writeFileSync(TMP_FILE, JSON.stringify(state), 'utf-8');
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
        body: JSON.stringify(JSON.stringify(state)),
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
  const raw = req.headers['x-admin-email'];
  const email = (Array.isArray(raw) ? raw[0] : raw || '').trim().toLowerCase();
  return Boolean(email && email === ADMIN_EMAIL);
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  const url = new URL(req.url || '/api/orders', 'http://localhost');

  if (req.method === 'GET') {
    const state = await readState();
    if (url.searchParams.get('settings') === '1') {
      sendJson(res, 200, { whatsappNumber: state.whatsappNumber });
      return;
    }
    if (!isAuthorizedAdmin(req)) {
      sendJson(res, 403, { error: 'Admin access required' });
      return;
    }
    sendJson(res, 200, state);
    return;
  }

  if (req.method === 'POST') {
    const body = await parseJsonBody(req);
    const customerName = typeof body?.customerName === 'string' ? body.customerName.trim().slice(0, 80) : '';
    const phone = typeof body?.phone === 'string' ? body.phone.trim().slice(0, 30) : '';
    const address = typeof body?.address === 'string' ? body.address.trim().slice(0, 300) : '';
    const rawItems = Array.isArray(body?.items) ? body.items : [];

    if (!customerName || !phone || !address || rawItems.length === 0) {
      sendJson(res, 400, { error: 'Missing required order fields' });
      return;
    }

    const items: OrderItemEntry[] = rawItems.slice(0, 50).map((it) => {
      const item = it as Record<string, unknown>;
      return {
        productId: String(item.productId || '').slice(0, 64),
        name: String(item.name || '').slice(0, 120),
        price: Math.max(0, Number(item.price) || 0),
        quantity: Math.max(1, Math.min(99, Math.floor(Number(item.quantity) || 1))),
      };
    });

    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const shippingCost = subtotal === 0 || subtotal >= 15000 ? 0 : 150;
    const total = subtotal + shippingCost;

    const order: StoreOrderEntry = {
      id: typeof body?.id === 'string' && body.id.trim() ? body.id.trim().slice(0, 64) : `ord-${Date.now().toString(36)}`,
      orderNumber:
        typeof body?.orderNumber === 'string' && body.orderNumber.trim()
          ? body.orderNumber.trim().slice(0, 24)
          : `LQ-${Math.floor(100000 + Math.random() * 900000)}`,
      userId: typeof body?.userId === 'string' ? body.userId.slice(0, 128) : undefined,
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

    const state = await readState();
    state.orders = [order, ...state.orders].slice(0, MAX_ORDERS);
    await writeState(state);
    sendJson(res, 200, { order, whatsappNumber: state.whatsappNumber });
    return;
  }

  if (req.method === 'PATCH') {
    if (!isAuthorizedAdmin(req)) {
      sendJson(res, 403, { error: 'Admin access required' });
      return;
    }
    const body = await parseJsonBody(req);
    const state = await readState();

    if (typeof body?.whatsappNumber === 'string') {
      const cleaned = body.whatsappNumber.replace(/\D/g, '').slice(0, 20);
      if (cleaned.length >= 8) {
        state.whatsappNumber = cleaned;
        await writeState(state);
      }
      sendJson(res, 200, state);
      return;
    }

    const orderId = typeof body?.orderId === 'string' ? body.orderId : '';
    const status = body?.status as OrderStatus;
    const valid: OrderStatus[] = ['new', 'processing', 'delivered', 'cancelled'];
    if (!orderId || !valid.includes(status)) {
      sendJson(res, 400, { error: 'Invalid order update' });
      return;
    }

    state.orders = state.orders.map((o) => (o.id === orderId ? { ...o, status } : o));
    await writeState(state);
    sendJson(res, 200, state);
    return;
  }

  if (req.method === 'DELETE') {
    if (!isAuthorizedAdmin(req)) {
      sendJson(res, 403, { error: 'Admin access required' });
      return;
    }
    const id = url.searchParams.get('id') || '';
    const state = await readState();
    state.orders = state.orders.filter((o) => o.id !== id);
    await writeState(state);
    sendJson(res, 200, state);
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}
