import express from 'express';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { GoogleGenAI } from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';

const execFileAsync = promisify(execFile);

interface TreeVisitorEntry {
  id: string;
  userId: string;
  name: string;
  avatarUrl?: string;
  ornamentVariant: number;
  updatedAt: string;
}

type OrderStatus = 'new' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  selectedSize?: string;
  selectedColor?: string;
}

interface PromoCoupon {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minSubtotal?: number;
  active: boolean;
  label?: string;
}

interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

interface StoreOrder {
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
  items: OrderItem[];
  subtotal: number;
  couponCode?: string;
  discountAmount?: number;
  shippingCost: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
}

interface SupportMessage {
  id: string;
  threadId: string;
  senderRole: 'customer' | 'owner';
  senderName: string;
  text: string;
  createdAt: string;
}

interface SupportThread {
  threadId: string;
  customerName: string;
  customerEmail?: string;
  customerAvatar?: string;
  lastMessageAt: string;
  unreadByOwner: number;
  messages: SupportMessage[];
}

interface SocketClientMeta {
  ws: WebSocket;
  userId: string;
  userEmail: string;
  isAdmin: boolean;
}

const ADMIN_EMAIL = (process.env.VITE_ADMIN_EMAIL || 'beshoy786786@gmail.com').trim().toLowerCase();
const DATA_DIR = path.resolve(process.cwd(), 'data');
const VISITORS_FILE = path.join(DATA_DIR, 'tree-visitors.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const SUPPORT_FILE = path.join(DATA_DIR, 'support-chats.json');
const STORE_CONFIG_FILE = path.join(DATA_DIR, 'store-config.json');
const REVIEWS_FILE = path.join(DATA_DIR, 'reviews.json');
const TTS_CACHE_DIR = path.join(DATA_DIR, 'tts-cache');
const SAVED_EXPLAINER_MP4 = path.join(DATA_DIR, 'site-explainer-saved.mp4');
const SAVED_EXPLAINER_META = path.join(DATA_DIR, 'site-explainer-meta.json');
const FREE_SHIPPING_THRESHOLD = 15000;

const ttsAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ALLOWED_TTS_VOICES = new Set(['Charon', 'Puck', 'Fenrir', 'Kore', 'Zephyr']);
const ttsCooldownUntil = new Map<string, number>();

const GOVERNORATE_RATES: Record<string, { id: string; label: string; cost: number; eta: string }> = {
  cairo_giza: { id: 'cairo_giza', label: 'القاهرة والجيزة', cost: 100, eta: '1-2 يوم عمل' },
  alexandria: { id: 'alexandria', label: 'الإسكندرية', cost: 130, eta: '2-3 أيام عمل' },
  delta_canal: { id: 'delta_canal', label: 'الدلتا ومدن القناة', cost: 150, eta: '2-4 أيام عمل' },
  upper_egypt: { id: 'upper_egypt', label: 'محافظات الصعيد', cost: 190, eta: '3-5 أيام عمل' },
  red_sea_sinai: { id: 'red_sea_sinai', label: 'البحر الأحمر وسيناء ومطروح', cost: 220, eta: '4-6 أيام عمل' },
};

const DEFAULT_COUPONS: PromoCoupon[] = [
  {
    code: 'WELCOME10',
    type: 'percent',
    value: 10,
    minSubtotal: 1000,
    active: true,
    label: 'خصم ترحيبي 10%',
  },
];

const STARTER_REVIEWS: ProductReview[] = [
  {
    id: 'rev-seed-1',
    productId: 'bike-trinx-m007',
    userId: 'seed-1',
    authorName: 'كريم مجدي',
    rating: 5,
    comment: 'عجلة عملية جداً وسريعة في الشوارع، وصلت مجمعة ومضبوطة من أول يوم.',
    verifiedPurchase: true,
    createdAt: '2026-12-03T11:20:00.000Z',
  },
  {
    id: 'rev-seed-2',
    productId: 'bike-trinx-m136',
    userId: 'seed-2',
    authorName: 'ياسر عبد الفتاح',
    rating: 5,
    comment: 'أداء فرامل الديسك ومجموعة التروس شيمانو ممتاز مقارنة بالسعر.',
    verifiedPurchase: true,
    createdAt: '2026-12-04T15:10:00.000Z',
  },
  {
    id: 'rev-seed-3',
    productId: 'bike-galaxy-a5',
    userId: 'seed-3',
    authorName: 'أحمد سامي',
    rating: 4,
    comment: 'فريم الألومنيوم خفيف ومريح في الطلعات الطويلة والمساعدين ثابتين.',
    verifiedPurchase: true,
    createdAt: '2026-12-05T09:40:00.000Z',
  },
  {
    id: 'rev-seed-4',
    productId: 'acc-helmet-kit',
    userId: 'seed-4',
    authorName: 'نور الهدى',
    rating: 5,
    comment: 'طقم متكامل فعلاً، الكشاف الأمامي إضاءته قوية والخوذة مريحة وخفيفة.',
    verifiedPurchase: true,
    createdAt: '2026-12-06T18:05:00.000Z',
  },
];

const STARTER_VISITORS: TreeVisitorEntry[] = [
  {
    id: 'starter-1',
    userId: 'starter-ava',
    name: 'Ava',
    ornamentVariant: 0,
    updatedAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'starter-2',
    userId: 'starter-leo',
    name: 'Leo',
    ornamentVariant: 1,
    updatedAt: '2026-12-01T10:01:00.000Z',
  },
  {
    id: 'starter-3',
    userId: 'starter-mia',
    name: 'Mia',
    ornamentVariant: 2,
    updatedAt: '2026-12-01T10:02:00.000Z',
  },
  {
    id: 'starter-4',
    userId: 'starter-noah',
    name: 'Noah',
    ornamentVariant: 3,
    updatedAt: '2026-12-01T10:03:00.000Z',
  },
  {
    id: 'starter-5',
    userId: 'starter-zoe',
    name: 'Zoe',
    ornamentVariant: 4,
    updatedAt: '2026-12-01T10:04:00.000Z',
  },
];

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    ensureDataDir();
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2), 'utf-8');
      return fallback;
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile<T>(filePath: string, data: T): void {
  try {
    ensureDataDir();
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch {
    // ignore disk errors
  }
}

function sanitizeAvatarUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 150000) return undefined;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

function sanitizeSupportImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 950_000) return undefined;
  if (
    (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/')) &&
    trimmed.length <= 1024
  ) {
    return trimmed;
  }
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

function hashVariant(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) {
    h = (h * 31 + key.charCodeAt(i)) >>> 0;
  }
  return h % 9;
}

function isAdminHeader(req: express.Request): boolean {
  const emailHeader = String(
    req.headers['x-user-email'] || req.headers['x-admin-email'] || ''
  )
    .trim()
    .toLowerCase();
  return emailHeader === ADMIN_EMAIL;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  const clients = new Map<WebSocket, SocketClientMeta>();

  function sendWs(ws: WebSocket, payload: unknown): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function broadcastToAdmins(payload: unknown): void {
    for (const meta of clients.values()) {
      if (meta.isAdmin) {
        sendWs(meta.ws, payload);
      }
    }
  }

  function broadcastToThread(threadId: string, payload: unknown): void {
    for (const meta of clients.values()) {
      if (meta.isAdmin || meta.userId === threadId) {
        sendWs(meta.ws, payload);
      }
    }
  }

  function broadcastToOrderParticipant(order: StoreOrder, payload: unknown): void {
    const orderEmail = order.userEmail.trim().toLowerCase();
    for (const meta of clients.values()) {
      const matchesUser =
        (order.userId && meta.userId === order.userId) ||
        (orderEmail && meta.userEmail === orderEmail);
      if (meta.isAdmin || matchesUser) {
        sendWs(meta.ws, payload);
      }
    }
  }

  function broadcastToAll(payload: unknown): void {
    for (const meta of clients.values()) {
      sendWs(meta.ws, payload);
    }
  }

  wss.on('connection', (ws) => {
    clients.set(ws, { ws, userId: '', userEmail: '', isAdmin: false });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as Record<string, unknown>;
        if (msg.type === 'auth:hello') {
          const userId = typeof msg.userId === 'string' ? msg.userId.trim().slice(0, 128) : '';
          const email = typeof msg.email === 'string' ? msg.email.trim().toLowerCase() : '';
          const isAdmin = email === ADMIN_EMAIL;
          clients.set(ws, { ws, userId, userEmail: email, isAdmin });
          sendWs(ws, { type: 'auth:ack', isAdmin });
        }
      } catch {
        // ignore invalid frames
      }
    });

    ws.on('close', () => {
      clients.delete(ws);
    });
  });

  server.on('upgrade', (request, socket, head) => {
    if (request.url && request.url.startsWith('/ws/support')) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  app.use(express.json({ limit: '1536kb' }));

  // 0. إعدادات النشاط التجاري المشتركة لجميع المستخدمين
  app.get('/api/store-config', (_req, res) => {
    const config = readJsonFile<Record<string, unknown> | null>(STORE_CONFIG_FILE, null);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ config });
  });

  app.put('/api/store-config', (req, res) => {
    if (!isAdminHeader(req)) {
      res.status(403).json({ error: 'غير مصرح لك بتعديل نشاط المتجر.' });
      return;
    }
    const body = req.body as { config?: Record<string, unknown> } | undefined;
    const config = body?.config;
    if (
      !config ||
      typeof config !== 'object' ||
      typeof config.storeName !== 'string' ||
      !config.storeName.trim() ||
      !Array.isArray(config.categories) ||
      config.categories.length !== 3 ||
      !Array.isArray(config.products)
    ) {
      res.status(400).json({ error: 'بيانات إعدادات المتجر غير صالحة.' });
      return;
    }

    const sanitizedProducts = config.products
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => {
        const img = typeof item.image === 'string' ? item.image.trim() : '';
        const safeImg =
          img.startsWith('https://') ||
          img.startsWith('http://') ||
          img.startsWith('/') ||
          /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(img)
            ? img
            : '/hero-bike.jpg';
        const safeGallery = Array.isArray(item.gallery)
          ? item.gallery
              .filter((g): g is string => typeof g === 'string')
              .map((g) => g.trim())
              .filter(
                (g) =>
                  g.length > 0 &&
                  g.length <= 950_000 &&
                  (g.startsWith('https://') ||
                    g.startsWith('http://') ||
                    g.startsWith('/') ||
                    /^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(g))
              )
              .slice(0, 8)
          : undefined;
        return {
          ...item,
          image: safeImg,
          ...(safeGallery && safeGallery.length > 0 ? { gallery: safeGallery } : {}),
        };
      });
    const safeConfig = { ...config, products: sanitizedProducts };

    writeJsonFile(STORE_CONFIG_FILE, safeConfig);
    broadcastToAll({ type: 'store:config_updated', config: safeConfig });
    res.json({ config: safeConfig });
  });

  // 1. شجرة الزوار
  app.get('/api/tree-visitors', (_req, res) => {
    const visitors = readJsonFile<TreeVisitorEntry[]>(VISITORS_FILE, [...STARTER_VISITORS]);
    res.json({ visitors: Array.isArray(visitors) ? visitors : [...STARTER_VISITORS] });
  });

  app.post('/api/tree-visitors/sync', (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const rawUserId = typeof body?.userId === 'string' ? body.userId.trim() : '';
    const rawName = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!rawUserId || rawUserId.length > 128) {
      res.status(400).json({ error: 'Invalid userId' });
      return;
    }
    if (!rawName || rawName.length > 48) {
      res.status(400).json({ error: 'Invalid name' });
      return;
    }

    const avatarUrl =
      body && 'avatarUrl' in body
        ? body.avatarUrl === null
          ? undefined
          : sanitizeAvatarUrl(body.avatarUrl)
        : undefined;

    const visitors = readJsonFile<TreeVisitorEntry[]>(VISITORS_FILE, [...STARTER_VISITORS]);
    const now = new Date().toISOString();
    const existingIdx = visitors.findIndex((v) => v.userId === rawUserId);

    if (existingIdx >= 0) {
      const existing = visitors[existingIdx];
      visitors[existingIdx] = {
        ...existing,
        name: rawName,
        avatarUrl: body && 'avatarUrl' in body ? avatarUrl : existing.avatarUrl,
        updatedAt: now,
      };
    } else {
      visitors.push({
        id: `vis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        userId: rawUserId,
        name: rawName,
        avatarUrl,
        ornamentVariant: hashVariant(rawUserId),
        updatedAt: now,
      });
    }

    writeJsonFile(VISITORS_FILE, visitors);
    broadcastToAll({ type: 'tree:visitors_updated', visitors });
    res.json({ visitors });
  });

  app.post('/api/tree-visitors/restore', (req, res) => {
    const body = req.body as { visitors?: unknown[] } | undefined;
    const incoming = Array.isArray(body?.visitors) ? body.visitors : [];
    const current = readJsonFile<TreeVisitorEntry[]>(VISITORS_FILE, [...STARTER_VISITORS]);
    const byUser = new Map<string, TreeVisitorEntry>();
    for (const v of current) {
      if (v && typeof v.userId === 'string') {
        byUser.set(v.userId, v);
      }
    }
    let changed = false;
    for (const raw of incoming) {
      if (!raw || typeof raw !== 'object') continue;
      const rec = raw as Record<string, unknown>;
      const uid = typeof rec.userId === 'string' ? rec.userId.trim().slice(0, 128) : '';
      const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, 48) : '';
      if (!uid || !name || byUser.has(uid)) continue;
      byUser.set(uid, {
        id:
          typeof rec.id === 'string' && rec.id.trim()
            ? rec.id.trim().slice(0, 64)
            : `vis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        userId: uid,
        name,
        avatarUrl: sanitizeAvatarUrl(rec.avatarUrl),
        ornamentVariant:
          typeof rec.ornamentVariant === 'number' ? rec.ornamentVariant % 9 : hashVariant(uid),
        updatedAt:
          typeof rec.updatedAt === 'string' && rec.updatedAt
            ? rec.updatedAt
            : new Date().toISOString(),
      });
      changed = true;
    }
    const merged = Array.from(byUser.values());
    if (changed) {
      writeJsonFile(VISITORS_FILE, merged);
      broadcastToAll({ type: 'tree:visitors_updated', visitors: merged });
    }
    res.json({ visitors: merged });
  });

  // 2. الطلبات الواردة (حفظ الطلب للعميل + متابعة العميل + لوحة المالك)
  app.get('/api/orders', (req, res) => {
    const orders = readJsonFile<StoreOrder[]>(ORDERS_FILE, []);
    if (isAdminHeader(req)) {
      res.json({ orders });
      return;
    }

    const reqEmail = String(req.headers['x-user-email'] || '').trim().toLowerCase();
    const reqUserId = String(req.headers['x-user-id'] || req.query.userId || '').trim();
    if (!reqEmail && !reqUserId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const customerOrders = orders.filter((o) => {
      const orderEmail = (o.userEmail || '').trim().toLowerCase();
      return (reqEmail && orderEmail === reqEmail) || (reqUserId && o.userId === reqUserId);
    });
    res.json({ orders: customerOrders });
  });

  app.post('/api/orders', (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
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
      res.status(400).json({ error: 'الاسم مطلوب.' });
      return;
    }
    if (!phone || phone.length < 7 || phone.length > 30) {
      res.status(400).json({ error: 'رقم الموبايل غير صحيح.' });
      return;
    }
    if (!address || address.length > 300) {
      res.status(400).json({ error: 'العنوان مطلوب.' });
      return;
    }

    const items: OrderItem[] = rawItems
      .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object'))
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
      res.status(400).json({ error: 'السلة فارغة.' });
      return;
    }

    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

    let appliedCouponCode: string | undefined;
    let discountAmount = 0;
    if (rawCouponCode) {
      const storeCfg = readJsonFile<{ coupons?: PromoCoupon[] } | null>(STORE_CONFIG_FILE, null);
      const couponsList = Array.isArray(storeCfg?.coupons) ? storeCfg.coupons : DEFAULT_COUPONS;
      const matched = couponsList.find(
        (c) => c && c.active && String(c.code || '').trim().toUpperCase() === rawCouponCode
      );
      if (matched && (!matched.minSubtotal || subtotal >= matched.minSubtotal)) {
        appliedCouponCode = matched.code.trim().toUpperCase();
        if (matched.type === 'percent') {
          discountAmount = Math.min(subtotal, Math.round((subtotal * Math.min(90, Math.max(1, matched.value))) / 100));
        } else {
          discountAmount = Math.min(subtotal, Math.max(0, Math.round(matched.value)));
        }
      }
    }

    const netSubtotal = Math.max(0, subtotal - discountAmount);
    const shippingCost = netSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : governorateMeta.cost;
    const total = netSubtotal + shippingCost;
    const orderNumber = `LQ-${Math.floor(100000 + Math.random() * 900000)}`;

    const newOrder: StoreOrder = {
      id: `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      orderNumber,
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

    const orders = readJsonFile<StoreOrder[]>(ORDERS_FILE, []);
    const nextOrders = [newOrder, ...orders].slice(0, 200);
    writeJsonFile(ORDERS_FILE, nextOrders);

    broadcastToOrderParticipant(newOrder, { type: 'order:created', order: newOrder });
    res.status(201).json({ order: newOrder });
  });

  app.patch('/api/orders/:id', (req, res) => {
    const orderId = String(req.params.id || '').trim();
    const status = String((req.body as Record<string, unknown> | undefined)?.status || '') as OrderStatus;
    const allowed: OrderStatus[] = ['new', 'confirmed', 'shipped', 'delivered', 'cancelled'];
    if (!allowed.includes(status)) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }

    const orders = readJsonFile<StoreOrder[]>(ORDERS_FILE, []);
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx < 0) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    const targetOrder = orders[idx];
    if (!isAdminHeader(req)) {
      const reqEmail = String(req.headers['x-user-email'] || '').trim().toLowerCase();
      const reqUserId = String(req.headers['x-user-id'] || '').trim();
      const orderEmail = (targetOrder.userEmail || '').trim().toLowerCase();
      const ownsOrder =
        (reqEmail && orderEmail === reqEmail) || (reqUserId && targetOrder.userId === reqUserId);
      if (!ownsOrder || status !== 'cancelled') {
        res.status(403).json({ error: 'غير مصرح لك بتعديل هذا الطلب.' });
        return;
      }
      if (targetOrder.status !== 'new' && targetOrder.status !== 'confirmed') {
        res.status(400).json({ error: 'لا يمكن إلغاء الطلب بعد بدء الشحن أو التسليم.' });
        return;
      }
    }

    orders[idx] = { ...targetOrder, status };
    writeJsonFile(ORDERS_FILE, orders);
    broadcastToOrderParticipant(orders[idx], { type: 'order:updated', order: orders[idx] });
    res.json({ order: orders[idx] });
  });

  // 2.5 تقييمات وآراء العملاء على المنتجات
  app.get('/api/reviews', (req, res) => {
    const reviews = readJsonFile<ProductReview[]>(REVIEWS_FILE, [...STARTER_REVIEWS]);
    const productId = String(req.query.productId || '').trim();
    const filtered = productId ? reviews.filter((r) => r.productId === productId) : reviews;
    res.setHeader('Cache-Control', 'no-store');
    res.json({ reviews: filtered });
  });

  app.post('/api/reviews', (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const productId = typeof body?.productId === 'string' ? body.productId.trim().slice(0, 80) : '';
    const authorName = typeof body?.authorName === 'string' ? body.authorName.trim().slice(0, 60) : '';
    const userId = typeof body?.userId === 'string' ? body.userId.trim().slice(0, 128) : '';
    const userEmail = String(req.headers['x-user-email'] || body?.userEmail || '')
      .trim()
      .toLowerCase();
    const rating = Math.round(Number(body?.rating) || 0);
    const comment = typeof body?.comment === 'string' ? body.comment.trim().slice(0, 400) : '';

    if (!userEmail && !userId) {
      res.status(401).json({ error: 'يجب تسجيل الدخول لإضافة تقييم.' });
      return;
    }
    if (!productId) {
      res.status(400).json({ error: 'المنتج غير محدد.' });
      return;
    }
    if (rating < 1 || rating > 5) {
      res.status(400).json({ error: 'التقييم يجب أن يكون من 1 إلى 5 نجوم.' });
      return;
    }
    if (comment.length < 3) {
      res.status(400).json({ error: 'يرجى كتابة تعليق لا يقل عن 3 أحرف.' });
      return;
    }

    const orders = readJsonFile<StoreOrder[]>(ORDERS_FILE, []);
    const verifiedPurchase = orders.some((o) => {
      if (o.status === 'cancelled') return false;
      const matchesUser =
        (userEmail && o.userEmail.trim().toLowerCase() === userEmail) ||
        (userId && o.userId === userId);
      return matchesUser && o.items.some((item) => item.productId === productId);
    });

    const newReview: ProductReview = {
      id: `rev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      productId,
      userId: userId || userEmail,
      authorName: authorName || userEmail.split('@')[0] || 'عميل المتجر',
      rating,
      comment,
      verifiedPurchase,
      createdAt: new Date().toISOString(),
    };

    const reviews = readJsonFile<ProductReview[]>(REVIEWS_FILE, [...STARTER_REVIEWS]);
    const nextReviews = [newReview, ...reviews].slice(0, 300);
    writeJsonFile(REVIEWS_FILE, nextReviews);
    broadcastToAll({ type: 'review:created', review: newReview });
    res.status(201).json({ review: newReview });
  });

  // 3. شات الدعم المباشر بين العملاء والأونر
  app.get('/api/support/threads', (req, res) => {
    const threads = readJsonFile<SupportThread[]>(SUPPORT_FILE, []);
    if (isAdminHeader(req)) {
      const sorted = [...threads].sort(
        (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
      );
      res.json({ threads: sorted });
      return;
    }
    const userId = String(req.query.userId || '').trim();
    if (!userId) {
      res.status(400).json({ error: 'Missing userId' });
      return;
    }
    const thread = threads.find((t) => t.threadId === userId) ?? null;
    res.json({ thread });
  });

  app.post('/api/support/threads/:threadId/read', (req, res) => {
    if (!isAdminHeader(req)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    const threadId = String(req.params.threadId || '').trim();
    const threads = readJsonFile<SupportThread[]>(SUPPORT_FILE, []);
    const idx = threads.findIndex((t) => t.threadId === threadId);
    if (idx >= 0) {
      threads[idx] = { ...threads[idx], unreadByOwner: 0 };
      writeJsonFile(SUPPORT_FILE, threads);
      broadcastToAdmins({ type: 'support:thread_updated', thread: threads[idx] });
    }
    res.json({ ok: true });
  });

  app.post('/api/support/messages', (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const threadId = typeof body?.threadId === 'string' ? body.threadId.trim().slice(0, 128) : '';
    const senderName = typeof body?.senderName === 'string' ? body.senderName.trim().slice(0, 60) : '';
    const text = typeof body?.text === 'string' ? body.text.trim().slice(0, 1000) : '';
    const imageUrl = sanitizeSupportImageUrl(body?.imageUrl);
    const requestedRole = body?.senderRole === 'owner' ? 'owner' : 'customer';

    if (!threadId || (!text && !imageUrl)) {
      res.status(400).json({ error: 'اكتب رسالة أو أرفق صورة أولاً.' });
      return;
    }
    if (requestedRole === 'owner' && !isAdminHeader(req)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const now = new Date().toISOString();
    const message: SupportMessage = {
      id:
        typeof body?.id === 'string' && body.id.trim().length > 0 && body.id.length <= 80
          ? body.id.trim()
          : `msg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      threadId,
      senderRole: requestedRole,
      senderName: senderName || (requestedRole === 'owner' ? 'الدعم الفني' : 'عميل'),
      text,
      ...(imageUrl ? { imageUrl } : {}),
      createdAt: now,
    };

    const threads = readJsonFile<SupportThread[]>(SUPPORT_FILE, []);
    let idx = threads.findIndex((t) => t.threadId === threadId);
    const customerEmail =
      typeof body?.customerEmail === 'string' ? body.customerEmail.trim().slice(0, 128) : undefined;
    const customerAvatar = sanitizeAvatarUrl(body?.customerAvatar);

    if (idx < 0) {
      const createdThread: SupportThread = {
        threadId,
        customerName: requestedRole === 'customer' ? message.senderName : 'عميل',
        customerEmail,
        customerAvatar,
        lastMessageAt: now,
        unreadByOwner: requestedRole === 'customer' ? 1 : 0,
        messages: [message],
      };
      threads.push(createdThread);
      idx = threads.length - 1;
    } else {
      const existing = threads[idx];
      if (!existing.messages.some((m) => m.id === message.id)) {
        existing.messages = [...existing.messages, message].slice(-200);
      }
      threads[idx] = {
        ...existing,
        customerName:
          requestedRole === 'customer' && message.senderName ? message.senderName : existing.customerName,
        customerEmail: customerEmail || existing.customerEmail,
        customerAvatar: customerAvatar || existing.customerAvatar,
        lastMessageAt: now,
        unreadByOwner: requestedRole === 'customer' ? existing.unreadByOwner + 1 : 0,
      };
    }

    writeJsonFile(SUPPORT_FILE, threads);
    const updatedThread = threads[idx];
    broadcastToThread(threadId, {
      type: 'support:message',
      threadId,
      message,
      thread: updatedThread,
    });
    res.status(201).json({ message, thread: updatedThread });
  });

  // 4. توليد التعليق الصوتي المصري للفيديو الشارح عبر Gemini TTS (صوت رجل مصري رزين وواضح)
  app.post('/api/tts/egyptian', async (req, res) => {
    const body = req.body as { text?: unknown; voice?: unknown; style?: unknown } | undefined;
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    const voiceName = 'Charon';

    if (!text || text.length > 1400) {
      res.status(400).json({ error: 'النص المطلوب تحويله لصوت غير صالح أو أطول من المسموح.' });
      return;
    }

    if (!ttsAi) {
      res.status(503).json({
        error: 'مفتاح GEMINI_API_KEY غير متوفر حالياً على الخادم لتوليد التعليق الصوتي المصري.',
      });
      return;
    }

    const voiceStyle =
      typeof body?.style === 'string' && body.style.trim()
        ? body.style.trim().slice(0, 300)
        : 'Calm, dignified, authoritative, crystal-clear Egyptian Arabic male narrator from Cairo speaking natural, steady Cairo Egyptian dialect (صوت رجل مصري رزين وفخم وواضح جداً بلهجة قاهرية أصيلة) at a measured, confident pace with crisp studio clarity.';

    const cacheKey = crypto
      .createHash('sha1')
      .update(`eg-v3-charon:${voiceName}:${voiceStyle}:${text}`)
      .digest('hex');
    const cacheFile = path.join(TTS_CACHE_DIR, `${cacheKey}.wav`);

    try {
      if (fs.existsSync(cacheFile)) {
        const cachedBytes = fs.readFileSync(cacheFile);
        res.json({
          audioBase64: cachedBytes.toString('base64'),
          mimeType: 'audio/wav',
          cached: true,
        });
        return;
      }
    } catch {
      // continue to generate if cache read fails
    }

    const generateWithModel = async (modelName: string) => {
      return ttsAi.models.generateContent({
        model: modelName,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: voiceStyle,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });
    };

    const tryGenerateTts = async (modelName: string) => {
      const cooldown = ttsCooldownUntil.get(modelName) || 0;
      if (Date.now() < cooldown) {
        throw new Error('429 RESOURCE_EXHAUSTED (cooldown)');
      }
      try {
        return await generateWithModel(modelName);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
          ttsCooldownUntil.set(modelName, Date.now() + 60_000);
        }
        throw err;
      }
    };

    try {
      let response;
      try {
        response = await tryGenerateTts('gemini-3.8-flash-lite-tts');
      } catch {
        response = await tryGenerateTts('gemini-3.8-flash-tts');
      }

      const audioPart = response.candidates?.[0]?.content?.parts?.find(
        (p) => Boolean(p?.inlineData?.data)
      );
      const base64Audio = audioPart?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'لم يتمكن نموذج الصوت من إرجاع مقطع صوتي صالح.' });
        return;
      }

      try {
        if (!fs.existsSync(TTS_CACHE_DIR)) {
          fs.mkdirSync(TTS_CACHE_DIR, { recursive: true });
        }
        fs.writeFileSync(cacheFile, Buffer.from(base64Audio, 'base64'));
      } catch {
        // ignore disk cache write failure
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: audioPart?.inlineData?.mimeType || 'audio/wav',
        cached: false,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'تعذر توليد التعليق الصوتي المصري.';
      const isQuota = message.includes('429') || message.includes('RESOURCE_EXHAUSTED');
      const status = isQuota ? 429 : 502;
      res.status(status).json({
        code: isQuota ? 'TTS_QUOTA_EXCEEDED' : 'TTS_FAILED',
        error: isQuota
          ? 'تم استهلاك الحد المجاني اليومي لصوت الذكاء الاصطناعي (10 طلبات يومياً) — يمكنك تفعيل مفتاح مدفوع في Settings > Secrets أو استخدام الصوت المحلي.'
          : `تعذر توليد التعليق الصوتي المصري: ${message}`,
      });
    }
  });

  // 5. تحويل وضغط الفيديو إلى MP4 بجودة عالية وحجم صغير مناسب لكل المنصات عبر FFmpeg
  app.post(
    '/api/video/convert-mp4',
    express.raw({ type: ['video/*', 'application/octet-stream'], limit: '250mb' }),
    async (req, res) => {
      if (!Buffer.isBuffer(req.body) || req.body.length < 1024) {
        res.status(400).json({ error: 'ملف الفيديو المرسل غير صالح أو فارغ.' });
        return;
      }

      const qualityHeader = String(req.headers['x-video-quality'] || 'compact').trim().toLowerCase();
      const isUltra = qualityHeader === 'ultra';

      let tmpDir = '';
      try {
        tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'explainer-mp4-'));
        const inputExt = String(req.headers['content-type'] || '').includes('mp4') ? 'mp4' : 'webm';
        const inputPath = path.join(tmpDir, `input.${inputExt}`);
        const outputPath = path.join(tmpDir, 'output.mp4');
        await fs.promises.writeFile(inputPath, req.body);

        const ffmpegArgs = isUltra
          ? [
              '-y',
              '-i',
              inputPath,
              '-map',
              '0:v:0',
              '-map',
              '0:a?',
              '-c:v',
              'libx264',
              '-profile:v',
              'high',
              '-level',
              '4.1',
              '-preset',
              'fast',
              '-tune',
              'animation',
              '-crf',
              '18',
              '-maxrate',
              '3500k',
              '-bufsize',
              '7000k',
              '-pix_fmt',
              'yuv420p',
              '-c:a',
              'aac',
              '-b:a',
              '192k',
              '-ac',
              '2',
              '-ar',
              '48000',
              '-movflags',
              '+faststart',
              outputPath,
            ]
          : [
              '-y',
              '-i',
              inputPath,
              '-map',
              '0:v:0',
              '-map',
              '0:a?',
              '-c:v',
              'libx264',
              '-profile:v',
              'main',
              '-level',
              '4.0',
              '-preset',
              'fast',
              '-tune',
              'animation',
              '-crf',
              '24',
              '-maxrate',
              '900k',
              '-bufsize',
              '1800k',
              '-pix_fmt',
              'yuv420p',
              '-c:a',
              'aac',
              '-b:a',
              '96k',
              '-ac',
              '2',
              '-ar',
              '48000',
              '-movflags',
              '+faststart',
              outputPath,
            ];

        await execFileAsync('/usr/bin/ffmpeg', ffmpegArgs, {
          timeout: 240_000,
          maxBuffer: 10 * 1024 * 1024,
        });

        const mp4Bytes = await fs.promises.readFile(outputPath);
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Length', String(mp4Bytes.length));
        res.setHeader('Content-Disposition', 'attachment; filename="store-explainer-1080p.mp4"');
        res.send(mp4Bytes);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'تعذر تحويل الفيديو إلى MP4.';
        res.status(500).json({ error: `تعذر تحويل الفيديو إلى MP4: ${message}` });
      } finally {
        if (tmpDir) {
          void fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
        }
      }
    }
  );

  // 6. الفيديو المسجل والمحفوظ داخل الموقع (للمشاهدة المباشرة بدون توليد صوت ذكي)
  app.get('/api/video/saved-explainer/meta', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      if (!fs.existsSync(SAVED_EXPLAINER_MP4)) {
        res.json({ exists: false });
        return;
      }
      const stat = fs.statSync(SAVED_EXPLAINER_MP4);
      if (stat.size < 2048) {
        res.json({ exists: false });
        return;
      }
      const meta = readJsonFile<{ updatedAt?: string; source?: string }>(
        SAVED_EXPLAINER_META,
        {}
      );
      res.json({
        exists: true,
        sizeBytes: stat.size,
        updatedAt: meta.updatedAt || stat.mtime.toISOString(),
        source: meta.source || 'recorded',
      });
    } catch {
      res.json({ exists: false });
    }
  });

  app.get('/api/video/saved-explainer.mp4', (req, res) => {
    if (!fs.existsSync(SAVED_EXPLAINER_MP4)) {
      res.status(404).json({ error: 'لا يوجد فيديو محفوظ حالياً على الخادم.' });
      return;
    }
    const stat = fs.statSync(SAVED_EXPLAINER_MP4);
    const total = stat.size;
    const range = req.headers.range;
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Cache-Control', 'no-cache');

    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
      if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= total) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Content-Length', String(end - start + 1));
      fs.createReadStream(SAVED_EXPLAINER_MP4, { start, end }).pipe(res);
      return;
    }

    res.setHeader('Content-Length', String(total));
    fs.createReadStream(SAVED_EXPLAINER_MP4).pipe(res);
  });

  app.post(
    '/api/video/save-explainer',
    express.raw({ type: ['video/*', 'application/octet-stream'], limit: '150mb' }),
    async (req, res) => {
      if (!isAdminHeader(req)) {
        res.status(403).json({ error: 'غير مصرح إلا لصاحب المتجر بحفظ الفيديو داخل الموقع.' });
        return;
      }
      if (!Buffer.isBuffer(req.body) || req.body.length < 2048) {
        res.status(400).json({ error: 'ملف الفيديو المرسل غير صالح أو فارغ.' });
        return;
      }

      const sourceLabel =
        String(req.headers['x-video-source'] || 'recorded').trim().slice(0, 40) || 'recorded';

      let tmpDir = '';
      try {
        ensureDataDir();
        tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'save-explainer-'));
        const contentType = String(req.headers['content-type'] || '').toLowerCase();
        const inputExt = contentType.includes('mp4') ? 'mp4' : 'webm';
        const inputPath = path.join(tmpDir, `input.${inputExt}`);
        const outputPath = path.join(tmpDir, 'saved-explainer.mp4');
        await fs.promises.writeFile(inputPath, req.body);

        await execFileAsync(
          '/usr/bin/ffmpeg',
          [
            '-y',
            '-i',
            inputPath,
            '-map',
            '0:v:0',
            '-map',
            '0:a?',
            '-vf',
            'scale=trunc(iw/2)*2:trunc(ih/2)*2',
            '-c:v',
            'libx264',
            '-profile:v',
            'main',
            '-level',
            '4.0',
            '-preset',
            'fast',
            '-crf',
            '24',
            '-maxrate',
            '1100k',
            '-bufsize',
            '2200k',
            '-pix_fmt',
            'yuv420p',
            '-c:a',
            'aac',
            '-b:a',
            '96k',
            '-ac',
            '2',
            '-ar',
            '48000',
            '-movflags',
            '+faststart',
            outputPath,
          ],
          {
            timeout: 240_000,
            maxBuffer: 10 * 1024 * 1024,
          }
        );

        const tmpFinal = `${SAVED_EXPLAINER_MP4}.tmp`;
        await fs.promises.copyFile(outputPath, tmpFinal);
        await fs.promises.rename(tmpFinal, SAVED_EXPLAINER_MP4);
        const stat = await fs.promises.stat(SAVED_EXPLAINER_MP4);
        const updatedAt = new Date().toISOString();
        writeJsonFile(SAVED_EXPLAINER_META, {
          updatedAt,
          sizeBytes: stat.size,
          source: sourceLabel,
        });

        res.json({
          ok: true,
          exists: true,
          sizeBytes: stat.size,
          updatedAt,
          source: sourceLabel,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'تعذر حفظ الفيديو في الموقع.';
        res.status(500).json({ error: `تعذر حفظ الفيديو في الموقع: ${message}` });
      } finally {
        if (tmpDir) {
          void fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
        }
      }
    }
  );

  app.delete('/api/video/saved-explainer', (req, res) => {
    if (!isAdminHeader(req)) {
      res.status(403).json({ error: 'غير مصرح إلا لصاحب المتجر بحذف الفيديو المحفوظ.' });
      return;
    }
    try {
      if (fs.existsSync(SAVED_EXPLAINER_MP4)) fs.unlinkSync(SAVED_EXPLAINER_MP4);
      if (fs.existsSync(SAVED_EXPLAINER_META)) fs.unlinkSync(SAVED_EXPLAINER_META);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'تعذر حذف الفيديو المحفوظ.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
