import { getStore } from '@netlify/blobs';

const STORE_KEY = 'support-threads-v1';
const ADMIN_EMAIL = (process.env.VITE_ADMIN_EMAIL || 'beshoy786786@gmail.com').trim().toLowerCase();

let memoryThreads = [];

function isAdminHeader(req) {
  const raw = req.headers.get('x-user-email') || req.headers.get('x-admin-email') || '';
  return raw.trim().toLowerCase() === ADMIN_EMAIL;
}

function sanitizeAvatarUrl(raw) {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 150000) return undefined;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) return trimmed;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(trimmed)) return trimmed;
  return undefined;
}

async function readThreads() {
  try {
    const store = getStore('support-chats');
    const data = await store.get(STORE_KEY, { type: 'json' });
    if (Array.isArray(data)) {
      memoryThreads = data;
      return { threads: data, useBlobs: true };
    }
    return { threads: [...memoryThreads], useBlobs: true };
  } catch {
    return { threads: [...memoryThreads], useBlobs: false };
  }
}

async function writeThreads(threads, useBlobs) {
  memoryThreads = threads;
  if (!useBlobs) return;
  try {
    const store = getStore('support-chats');
    await store.setJSON(STORE_KEY, threads);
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
    const { threads } = await readThreads();
    if (isAdminHeader(req)) {
      const sorted = [...threads].sort(
        (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
      );
      return new Response(JSON.stringify({ threads: sorted }), { status: 200, headers });
    }
    const userId = String(url.searchParams.get('userId') || '').trim();
    if (!userId) {
      return new Response(JSON.stringify({ error: 'Missing userId' }), { status: 400, headers });
    }
    const thread = threads.find((t) => t.threadId === userId) ?? null;
    return new Response(JSON.stringify({ thread }), { status: 200, headers });
  }

  if (req.method === 'POST') {
    const readMatch = url.pathname.match(/\/threads\/([^/?#]+)\/read$/);
    if (readMatch) {
      if (!isAdminHeader(req)) {
        return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers });
      }
      const threadId = decodeURIComponent(readMatch[1] || '').trim();
      const { threads, useBlobs } = await readThreads();
      const idx = threads.findIndex((t) => t.threadId === threadId);
      if (idx >= 0) {
        threads[idx] = { ...threads[idx], unreadByOwner: 0 };
        await writeThreads(threads, useBlobs);
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers });
    }

    const threadId = typeof body?.threadId === 'string' ? body.threadId.trim().slice(0, 128) : '';
    const senderName = typeof body?.senderName === 'string' ? body.senderName.trim().slice(0, 60) : '';
    const text = typeof body?.text === 'string' ? body.text.trim().slice(0, 1000) : '';
    const requestedRole = body?.senderRole === 'owner' ? 'owner' : 'customer';

    if (!threadId || !text) {
      return new Response(JSON.stringify({ error: 'الرسالة مطلوبة.' }), { status: 400, headers });
    }
    if (requestedRole === 'owner' && !isAdminHeader(req)) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers });
    }

    const now = new Date().toISOString();
    const message = {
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

    const { threads, useBlobs } = await readThreads();
    let idx = threads.findIndex((t) => t.threadId === threadId);
    const customerEmail =
      typeof body?.customerEmail === 'string' ? body.customerEmail.trim().slice(0, 128) : undefined;
    const customerAvatar = sanitizeAvatarUrl(body?.customerAvatar);

    if (idx < 0) {
      const createdThread = {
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

    await writeThreads(threads, useBlobs);
    return new Response(JSON.stringify({ message, thread: threads[idx] }), { status: 201, headers });
  }

  return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers });
};
