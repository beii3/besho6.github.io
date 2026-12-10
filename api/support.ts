import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';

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

type VercelReq = IncomingMessage & { body?: unknown; url?: string };
type VercelRes = ServerResponse;

const TMP_FILE = '/tmp/support-chats.json';
const KV_KEY = 'badalpro:support-chats';
const ADMIN_EMAIL = (process.env.VITE_ADMIN_EMAIL || 'beshoy786786@gmail.com').trim().toLowerCase();

let memoryThreads: SupportThread[] | null = null;

function isAdminHeader(req: VercelReq): boolean {
  const raw = req.headers['x-user-email'] || req.headers['x-admin-email'];
  const email = (Array.isArray(raw) ? raw[0] : raw || '').trim().toLowerCase();
  return email === ADMIN_EMAIL;
}

function sanitizeAvatarUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 150000) return undefined;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return trimmed;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(trimmed)) return trimmed;
  return undefined;
}

async function readThreads(): Promise<SupportThread[]> {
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
          if (Array.isArray(parsed)) return parsed as SupportThread[];
        }
      }
    } catch {
      // fallback
    }
  }

  if (memoryThreads) return [...memoryThreads];

  try {
    if (fs.existsSync(TMP_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TMP_FILE, 'utf-8'));
      if (Array.isArray(parsed)) {
        memoryThreads = parsed as SupportThread[];
        return [...memoryThreads];
      }
    }
  } catch {
    // ignore
  }

  memoryThreads = [];
  return [];
}

async function writeThreads(threads: SupportThread[]): Promise<void> {
  memoryThreads = [...threads];
  try {
    fs.writeFileSync(TMP_FILE, JSON.stringify(threads), 'utf-8');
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
        body: JSON.stringify(JSON.stringify(threads)),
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

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  const url = new URL(req.url || '/api/support', 'http://localhost');

  if (req.method === 'GET') {
    const threads = await readThreads();
    if (isAdminHeader(req)) {
      const sorted = [...threads].sort(
        (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
      );
      sendJson(res, 200, { threads: sorted });
      return;
    }
    const userId = String(url.searchParams.get('userId') || '').trim();
    if (!userId) {
      sendJson(res, 400, { error: 'Missing userId' });
      return;
    }
    const thread = threads.find((t) => t.threadId === userId) ?? null;
    sendJson(res, 200, { thread });
    return;
  }

  if (req.method === 'POST') {
    const readMatch = url.pathname.match(/\/threads\/([^/?#]+)\/read$/);
    if (readMatch) {
      if (!isAdminHeader(req)) {
        sendJson(res, 403, { error: 'Forbidden' });
        return;
      }
      const threadId = decodeURIComponent(readMatch[1] || '').trim();
      const threads = await readThreads();
      const idx = threads.findIndex((t) => t.threadId === threadId);
      if (idx >= 0) {
        threads[idx] = { ...threads[idx], unreadByOwner: 0 };
        await writeThreads(threads);
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    const body = await parseJsonBody(req);
    const threadId = typeof body?.threadId === 'string' ? body.threadId.trim().slice(0, 128) : '';
    const senderName = typeof body?.senderName === 'string' ? body.senderName.trim().slice(0, 60) : '';
    const text = typeof body?.text === 'string' ? body.text.trim().slice(0, 1000) : '';
    const requestedRole = body?.senderRole === 'owner' ? 'owner' : 'customer';

    if (!threadId || !text) {
      sendJson(res, 400, { error: 'الرسالة مطلوبة.' });
      return;
    }
    if (requestedRole === 'owner' && !isAdminHeader(req)) {
      sendJson(res, 403, { error: 'Forbidden' });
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

    const threads = await readThreads();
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

    await writeThreads(threads);
    sendJson(res, 201, { message, thread: threads[idx] });
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}
