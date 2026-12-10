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

const FREE_SHIPPING_THRESHOLD = 15000;

const GOVERNORATE_RATES = {
  cairo_giza: { id: 'cairo_giza', label: 'القاهرة والجيزة', cost: 100, eta: '1-2 يوم عمل' },
  alexandria: { id: 'alexandria', label: 'الإسكندرية', cost: 130, eta: '2-3 أيام عمل' },
  delta_canal: { id: 'delta_canal', label: 'الدلتا ومدن القناة', cost: 150, eta: '2-4 أيام عمل' },
  upper_egypt: { id: 'upper_egypt', label: 'محافظات الصعيد', cost: 190, eta: '3-5 أيام عمل' },
  red_sea_sinai: { id: 'red_sea_sinai', label: 'البحر الأحمر وسيناء ومطروح', cost: 220, eta: '4-6 أيام عمل' },
};

const DEFAULT_COUPONS = [
  {
    code: 'WELCOME10',
    type: 'percent',
    value: 10,
    minSubtotal: 1000,
    active: true,
    label: 'خصم ترحيبي 10%',
  },
];

async function readStoreCoupons() {
  try {
    const store = getStore('store-config');
    const cfg = await store.get('active-store-config', { type: 'json' });
    if (cfg && Array.isArray(cfg.coupons)) return cfg.coupons;
  } catch {
    // fallback
  }
  return DEFAULT_COUPONS;
}

export default async (req) => {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };
  const url = new URL(req.url);

  if (req.method === 'GET') {
    const { orders } = await readOrders();
    if (isAdminHeader(req)) {
      return new Response(JSON.stringify({ orders }), { status: 200, headers });
    }
    const reqEmail = String(req.headers.get('x-user-email') || '').trim().toLowerCase();
    const reqUserId = String(req.headers.get('x-user-id') || url.searchParams.get('userId') || '').trim();
    if (!reqEmail && !reqUserId) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers });
    }
    const customerOrders = orders.filter((o) => {
      const orderEmail = String(o.userEmail || '').trim().toLowerCase();
      return (reqEmail && orderEmail === reqEmail) || (reqUserId && o.userId === reqUserId);
    });
    return new Response(JSON.stringify({ orders: customerOrders }), { status: 200, headers });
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
    const governorateIdRaw =
      typeof body?.governorateId === 'string' ? body.governorateId.trim() : 'cairo_giza';
    const governorateMeta = GOVERNORATE_RATES[governorateIdRaw] ?? GOVERNORATE_RATES.cairo_giza;
    const notes = typeof body?.notes === 'string' ? body.notes.trim().slice(0, 250) : '';
    const rawCouponCode =
      typeof body?.couponCode === 'string' ? body.couponCode.trim().toUpperCase().slice(0, 32) : '';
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
      return new Response(JSON.stringify({ error: 'السلة فارغة.' }), { status: 400, headers });
    }

    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    let appliedCouponCode;
    let discountAmount = 0;
    if (rawCouponCode) {
      const couponsList = await readStoreCoupons();
      const matched = couponsList.find(
        (c) => c && c.active && String(c.code || '').trim().toUpperCase() === rawCouponCode
      );
      if (matched && (!matched.minSubtotal || subtotal >= matched.minSubtotal)) {
        appliedCouponCode = String(matched.code).trim().toUpperCase();
        if (matched.type === 'percent') {
          discountAmount = Math.min(
            subtotal,
            Math.round((subtotal * Math.min(90, Math.max(1, Number(matched.value) || 0))) / 100)
          );
        } else {
          discountAmount = Math.min(subtotal, Math.max(0, Math.round(Number(matched.value) || 0)));
        }
      }
    }

    const netSubtotal = Math.max(0, subtotal - discountAmount);
    const shippingCost = netSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : governorateMeta.cost;
    const total = netSubtotal + shippingCost;
    const newOrder = {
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

    const { orders, useBlobs } = await readOrders();
    const nextOrders = [newOrder, ...orders].slice(0, MAX_ORDERS);
    await writeOrders(nextOrders, useBlobs);
    return new Response(JSON.stringify({ order: newOrder }), { status: 201, headers });
  }

  if (req.method === 'PATCH') {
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

    const targetOrder = orders[idx];
    if (!isAdminHeader(req)) {
      const reqEmail = String(req.headers.get('x-user-email') || '').trim().toLowerCase();
      const reqUserId = String(req.headers.get('x-user-id') || '').trim();
      const orderEmail = String(targetOrder.userEmail || '').trim().toLowerCase();
      const ownsOrder =
        (reqEmail && orderEmail === reqEmail) || (reqUserId && targetOrder.userId === reqUserId);
      if (!ownsOrder || status !== 'cancelled') {
        return new Response(JSON.stringify({ error: 'غير مصرح لك بتعديل هذا الطلب.' }), {
          status: 403,
          headers,
        });
      }
      if (targetOrder.status !== 'new' && targetOrder.status !== 'confirmed') {
        return new Response(
          JSON.stringify({ error: 'لا يمكن إلغاء الطلب بعد بدء الشحن أو التسليم.' }),
          { status: 400, headers }
        );
      }
    }

    orders[idx] = { ...targetOrder, status };
    await writeOrders(orders, useBlobs);
    return new Response(JSON.stringify({ order: orders[idx] }), { status: 200, headers });
  }

  return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers });
};
