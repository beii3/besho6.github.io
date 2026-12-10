import { getStore } from '@netlify/blobs';

const STORE_KEY = 'visitors-list';

const STARTER_VISITORS = [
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

let memoryFallback = [...STARTER_VISITORS];

function sanitizeAvatarUrl(raw) {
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

function hashVariant(key) {
  let h = 0;
  for (let i = 0; i < key.length; i++) {
    h = (h * 31 + key.charCodeAt(i)) >>> 0;
  }
  return h % 9;
}

async function readVisitors() {
  try {
    const store = getStore('tree-visitors');
    const data = await store.get(STORE_KEY, { type: 'json' });
    if (Array.isArray(data) && data.length > 0) {
      return { visitors: data, useBlobs: true };
    }
    await store.setJSON(STORE_KEY, STARTER_VISITORS);
    return { visitors: [...STARTER_VISITORS], useBlobs: true };
  } catch {
    return { visitors: [...memoryFallback], useBlobs: false };
  }
}

async function writeVisitors(visitors, useBlobs) {
  memoryFallback = visitors;
  if (!useBlobs) return;
  try {
    const store = getStore('tree-visitors');
    await store.setJSON(STORE_KEY, visitors);
  } catch {
    // ignore blob write error if not available
  }
}

export default async (req) => {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };

  if (req.method === 'GET') {
    const { visitors } = await readVisitors();
    return new Response(JSON.stringify({ visitors }), { status: 200, headers });
  }

  if (req.method === 'POST') {
    let body;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers });
    }

    if (Array.isArray(body?.visitors)) {
      const { visitors: current, useBlobs } = await readVisitors();
      const byUser = new Map();
      for (const v of current) {
        if (v && typeof v.userId === 'string') byUser.set(v.userId, v);
      }
      let changed = false;
      for (const raw of body.visitors) {
        if (!raw || typeof raw !== 'object') continue;
        const uid = typeof raw.userId === 'string' ? raw.userId.trim().slice(0, 128) : '';
        const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 48) : '';
        if (!uid || !name || byUser.has(uid)) continue;
        byUser.set(uid, {
          id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 64) : `vis-${Date.now().toString(36)}`,
          userId: uid,
          name,
          avatarUrl: sanitizeAvatarUrl(raw.avatarUrl),
          ornamentVariant: typeof raw.ornamentVariant === 'number' ? raw.ornamentVariant % 9 : hashVariant(uid),
          updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : new Date().toISOString(),
        });
        changed = true;
      }
      const merged = Array.from(byUser.values());
      if (changed) await writeVisitors(merged, useBlobs);
      return new Response(JSON.stringify({ visitors: merged }), { status: 200, headers });
    }

    const rawUserId = typeof body?.userId === 'string' ? body.userId.trim() : '';
    const rawName = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!rawUserId || rawUserId.length > 128) {
      return new Response(JSON.stringify({ error: 'Invalid userId' }), { status: 400, headers });
    }
    if (!rawName || rawName.length > 48) {
      return new Response(JSON.stringify({ error: 'Invalid name' }), { status: 400, headers });
    }

    const hasAvatarKey = Boolean(body && Object.prototype.hasOwnProperty.call(body, 'avatarUrl'));
    const avatarUrl = hasAvatarKey
      ? body.avatarUrl === null
        ? undefined
        : sanitizeAvatarUrl(body.avatarUrl)
      : undefined;

    const { visitors, useBlobs } = await readVisitors();
    const now = new Date().toISOString();
    const existingIdx = visitors.findIndex((v) => v.userId === rawUserId);

    if (existingIdx >= 0) {
      const existing = visitors[existingIdx];
      visitors[existingIdx] = {
        ...existing,
        name: rawName,
        avatarUrl: hasAvatarKey ? avatarUrl : existing.avatarUrl,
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

    await writeVisitors(visitors, useBlobs);
    return new Response(JSON.stringify({ visitors }), { status: 200, headers });
  }

  return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers });
};
