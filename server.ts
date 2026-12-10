import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';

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
}

interface StoreOrder {
  id: string;
  orderNumber: string;
  userId: string;
  userEmail: string;
  customerName: string;
  phone: string;
  address: string;
  items: OrderItem[];
  subtotal: number;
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
  isAdmin: boolean;
}

const ADMIN_EMAIL = (process.env.VITE_ADMIN_EMAIL || 'beshoy786786@gmail.com').trim().toLowerCase();
const DATA_DIR = path.resolve(process.cwd(), 'data');
const VISITORS_FILE = path.join(DATA_DIR, 'tree-visitors.json');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const SUPPORT_FILE = path.join(DATA_DIR, 'support-chats.json');
const STORE_CONFIG_FILE = path.join(DATA_DIR, 'store-config.json');
const MAX_VISITORS = 60;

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

  function broadcastToAll(payload: unknown): void {
    for (const meta of clients.values()) {
      sendWs(meta.ws, payload);
    }
  }

  wss.on('connection', (ws) => {
    clients.set(ws, { ws, userId: '', isAdmin: false });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as Record<string, unknown>;
        if (msg.type === 'auth:hello') {
          const userId = typeof msg.userId === 'string' ? msg.userId.trim().slice(0, 128) : '';
          const email = typeof msg.email === 'string' ? msg.email.trim().toLowerCase() : '';
          const isAdmin = email === ADMIN_EMAIL;
          clients.set(ws, { ws, userId, isAdmin });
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

  app.use(express.json({ limit: '512kb' }));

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

    writeJsonFile(STORE_CONFIG_FILE, config);
    broadcastToAll({ type: 'store:config_updated', config });
    res.json({ config });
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
      const realCount = visitors.filter((v) => !v.id.startsWith('starter-')).length;
      if (realCount >= 8) {
        const starterIdx = visitors.findIndex((v) => v.id.startsWith('starter-'));
        if (starterIdx >= 0) visitors.splice(starterIdx, 1);
      }
    }

    writeJsonFile(VISITORS_FILE, visitors);
    res.json({ visitors });
  });

  // 2. الطلبات الواردة (حفظ الطلب للعميل + لوحة المالك)
  app.get('/api/orders', (req, res) => {
    if (!isAdminHeader(req)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    const orders = readJsonFile<StoreOrder[]>(ORDERS_FILE, []);
    res.json({ orders });
  });

  app.post('/api/orders', (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const customerName = typeof body?.customerName === 'string' ? body.customerName.trim() : '';
    const phone = typeof body?.phone === 'string' ? body.phone.trim() : '';
    const address = typeof body?.address === 'string' ? body.address.trim() : '';
    const userId = typeof body?.userId === 'string' ? body.userId.trim().slice(0, 128) : 'guest';
    const userEmail = typeof body?.userEmail === 'string' ? body.userEmail.trim().slice(0, 128) : '';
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
      .map((i) => ({
        productId: String(i.productId || '').slice(0, 80),
        name: String(i.name || '').slice(0, 120),
        price: Math.max(0, Number(i.price) || 0),
        quantity: Math.max(1, Math.min(99, Math.floor(Number(i.quantity) || 1))),
      }))
      .filter((i) => i.productId && i.name && i.price > 0);

    if (items.length === 0) {
      res.status(400).json({ error: 'السلة فارغة.' });
      return;
    }

    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const shippingCost = subtotal >= 15000 ? 0 : 150;
    const total = subtotal + shippingCost;
    const orderNumber = `LQ-${Math.floor(100000 + Math.random() * 900000)}`;

    const newOrder: StoreOrder = {
      id: `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      orderNumber,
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

    const orders = readJsonFile<StoreOrder[]>(ORDERS_FILE, []);
    const nextOrders = [newOrder, ...orders].slice(0, 200);
    writeJsonFile(ORDERS_FILE, nextOrders);

    broadcastToAdmins({ type: 'order:created', order: newOrder });
    res.status(201).json({ order: newOrder });
  });

  app.patch('/api/orders/:id', (req, res) => {
    if (!isAdminHeader(req)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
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
    orders[idx] = { ...orders[idx], status };
    writeJsonFile(ORDERS_FILE, orders);
    broadcastToAdmins({ type: 'order:updated', order: orders[idx] });
    res.json({ order: orders[idx] });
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
    const requestedRole = body?.senderRole === 'owner' ? 'owner' : 'customer';

    if (!threadId || !text) {
      res.status(400).json({ error: 'الرسالة مطلوبة.' });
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
