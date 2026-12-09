import { getStore } from '@netlify/blobs';

const STORE_KEY = 'orders-state';
const MAX_ORDERS = 200;
const ADMIN_EMAIL = (process.env.VITE_ADMIN_EMAIL || 'beshoy786786@gmail.com').trim().toLowerCase();
const DEFAULT_WHATSAPP = '201204488608';

let memoryState = { whatsappNumber: DEFAULT_WHATSAPP, orders: [] };

async function readState() {
  try {
    const store = getStore('store-orders');
    const data = await store.get(STORE_KEY, { type: 'json' });
    if (data && typeof data === 'object') {
      return {
        state: {
          whatsappNumber: data.whatsappNumber || DEFAULT_WHATSAPP,
          orders: Array.isArray(data.orders) ? data.orders : [],
        },
        useBlobs: true,
      };
    }
    return { state: { whatsappNumber: DEFAULT_WHATSAPP, orders: [] }, useBlobs: true };
  } catch {
    return { state: memoryState, useBlobs: false };
  }
}

async function writeState(state, useBlobs) {
  memoryState = state;
  if (!useBlobs) return;
  try {
    const store = getStore('store-orders');
    await store.setJSON(STORE_KEY, state);
  } catch {
    // ignore blob errors
  }
}

function isAdminReq(req) {
  const email = (req.headers.get('x-admin-email') || '').trim().toLowerCase();
  return Boolean(email && email === ADMIN_EMAIL);
}

export default async (req) => {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };
  const url = new URL(req.url);

  if (req.method === 'GET') {
    const { state } = await readState();
    if (url.searchParams.get('settings') === '1') {
      return new Response(JSON.stringify({ whatsappNumber: state.whatsappNumber }), { status: 200, headers });
    }
    if (!isAdminReq(req)) {
      return new Response(JSON.stringify({ error: 'Admin access required' }), { status: 403, headers });
    }
    return new Response(JSON.stringify(state), { status: 200, headers });
  }

  if (req.method === 'POST') {
    let body;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers });
    }

    const customerName = typeof body?.customerName === 'string' ? body.customerName.trim().slice(0, 80) : '';
    const phone = typeof body?.phone === 'string' ? body.phone.trim().slice(0, 30) : '';
    const address = typeof body?.address === 'string' ? body.address.trim().slice(0, 300) : '';
    const rawItems = Array.isArray(body?.items) ? body.items : [];

    if (!customerName || !phone || !address || rawItems.length === 0) {
      return new Response(JSON.stringify({ error: 'Missing required order fields' }), { status: 400, headers });
    }

    const items = rawItems.slice(0, 50).map((it) => ({
      productId: String(it.productId || '').slice(0, 64),
      name: String(it.name || '').slice(0, 120),
      price: Math.max(0, Number(it.price) || 0),
      quantity: Math.max(1, Math.min(99, Math.floor(Number(it.quantity) || 1))),
    }));

    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const shippingCost = subtotal === 0 || subtotal >= 15000 ? 0 : 150;
    const total = subtotal + shippingCost;

    const order = {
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

    const { state, useBlobs } = await readState();
    const nextState = {
      ...state,
      orders: [order, ...state.orders].slice(0, MAX_ORDERS),
    };
    await writeState(nextState, useBlobs);
    return new Response(JSON.stringify({ order, whatsappNumber: nextState.whatsappNumber }), { status: 200, headers });
  }

  if (req.method === 'PATCH') {
    if (!isAdminReq(req)) {
      return new Response(JSON.stringify({ error: 'Admin access required' }), { status: 403, headers });
    }
    let body;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers });
    }

    const { state, useBlobs } = await readState();
    if (typeof body?.whatsappNumber === 'string') {
      const cleaned = body.whatsappNumber.replace(/\D/g, '').slice(0, 20);
      if (cleaned.length >= 8) {
        state.whatsappNumber = cleaned;
        await writeState(state, useBlobs);
      }
      return new Response(JSON.stringify(state), { status: 200, headers });
    }

    const valid = ['new', 'processing', 'delivered', 'cancelled'];
    if (!body?.orderId || !valid.includes(body?.status)) {
      return new Response(JSON.stringify({ error: 'Invalid update' }), { status: 400, headers });
    }
    state.orders = state.orders.map((o) => (o.id === body.orderId ? { ...o, status: body.status } : o));
    await writeState(state, useBlobs);
    return new Response(JSON.stringify(state), { status: 200, headers });
  }

  if (req.method === 'DELETE') {
    if (!isAdminReq(req)) {
      return new Response(JSON.stringify({ error: 'Admin access required' }), { status: 403, headers });
    }
    const id = url.searchParams.get('id') || '';
    const { state, useBlobs } = await readState();
    state.orders = state.orders.filter((o) => o.id !== id);
    await writeState(state, useBlobs);
    return new Response(JSON.stringify(state), { status: 200, headers });
  }

  return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers });
};
