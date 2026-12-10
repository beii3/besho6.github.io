import { getStore } from '@netlify/blobs';

const STORE_KEY = 'orders-list';
const MAX_ORDERS = 200;
const ADMIN_EMAIL = (process.env.VITE_ADMIN_EMAIL || 'beshoy786786@gmail.com').trim().toLowerCase();
const ALLOWED_STATUSES = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'];

let memoryOrders = [];

function isAdminHeader(req) {
  const raw = req.headers.get('x-user-email') || req.headers.get('x-admin-email') || '';
  return raw.trim().toLowerCase() === ADMIN_EMAIL;
}

async function readOrders() {
  try {
    const store = getStore('store-orders-v2');
    const data = await store.get(STORE_KEY, { type: 'json' });
    if (Array.isArray(data)) {
      memoryOrders = data;
      return { orders: data, useBlobs: true };
    }
    return { orders: [...memoryOrders], useBlobs: true };
  } catch {
    return { orders: [...memoryOrders], useBlobs: false };
  }
}

async function writeOrders(orders, useBlobs) {
  memoryOrders = orders;
  if (!useBlobs) return;
  try {
    const store = getStore('store-orders-v2');
    await store.setJSON(STORE_KEY, orders);
  } catch {
    // ignore blob errors
  }
}

export default async (req) => {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };
  const url = new URL(req.url);

  if (req.method === 'GET') {
    if (!isAdminHeader(req)) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers });
    }
    const { orders } = await readOrders();
    return new Response(JSON.stringify({ orders }), { status: 200, headers });
  }

  if (req.method === 'POST') {
    let body;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers });
    }

    const customerName = typeof body?.customerName === 'string' ? body.customerName.trim() : '';
    const phone = typeof body?.phone === 'string' ? body.phone.trim() : '';
    const address = typeof body?.address === 'string' ? body.address.trim() : '';
    const userId = typeof body?.userId === 'string' ? body.userId.trim().slice(0, 128) : 'guest';
    const userEmail = typeof body?.userEmail === 'string' ? body.userEmail.trim().slice(0, 128) : '';
    const rawItems = Array.isArray(body?.items) ? body.items : [];

    if (!customerName || customerName.length > 80) {
      return new Response(JSON.stringify({ error: 'الاسم مطلوب.' }), { status: 400, headers });
    }
    if (!phone || phone.length < 7 || phone.length > 30) {
      return new Response(JSON.stringify({ error: 'رقم الموبايل غير صحيح.' }), { status: 400, headers });
    }
    if (!address || address.length > 300) {
      return new Response(JSON.stringify({ error: 'العنوان مطلوب.' }), { status: 400, headers });
    }

    const items = rawItems
      .filter((i) => Boolean(i && typeof i === 'object'))
      .slice(0, 50)
      .map((i) => ({
        productId: String(i.productId || '').slice(0, 80),
        name: String(i.name || '').slice(0, 120),
        price: Math.max(0, Number(i.price) || 0),
        quantity: Math.max(1, Math.min(99, Math.floor(Number(i.quantity) || 1))),
      }))
      .filter((i) => i.productId && i.name && i.price > 0);

    if (items.length === 0) {
      return new Response(JSON.stringify({ error: 'السلة فارغة.' }), { status: 400, headers });
    }

    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const shippingCost = subtotal >= 15000 ? 0 : 150;
    const total = subtotal + shippingCost;
    const newOrder = {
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

    const { orders, useBlobs } = await readOrders();
    const nextOrders = [newOrder, ...orders].slice(0, MAX_ORDERS);
    await writeOrders(nextOrders, useBlobs);
    return new Response(JSON.stringify({ order: newOrder }), { status: 201, headers });
  }

  if (req.method === 'PATCH') {
    if (!isAdminHeader(req)) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers });
    }
    let body;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers });
    }

    const pathMatch = url.pathname.match(/\/(?:api\/orders|\.netlify\/functions\/orders)\/([^/?#]+)/);
    const orderId = decodeURIComponent(pathMatch?.[1] || String(body?.orderId || '')).trim();
    const status = String(body?.status || '').trim();
    if (!orderId || !ALLOWED_STATUSES.includes(status)) {
      return new Response(JSON.stringify({ error: 'Invalid status' }), { status: 400, headers });
    }

    const { orders, useBlobs } = await readOrders();
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx < 0) {
      return new Response(JSON.stringify({ error: 'Order not found' }), { status: 404, headers });
    }
    orders[idx] = { ...orders[idx], status };
    await writeOrders(orders, useBlobs);
    return new Response(JSON.stringify({ order: orders[idx] }), { status: 200, headers });
  }

  return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers });
};
