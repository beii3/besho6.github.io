import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';

interface TreeVisitorEntry {
  id: string;
  userId: string;
  name: string;
  avatarUrl?: string;
  ornamentVariant: number;
  updatedAt: string;
}

type VercelReq = IncomingMessage & {
  body?: unknown;
};

type VercelRes = ServerResponse & {
  status?: (code: number) => VercelRes;
  json?: (data: unknown) => void;
};

const TMP_FILE = '/tmp/tree-visitors.json';
const KV_KEY = 'badalpro:tree-visitors';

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

let memoryVisitors: TreeVisitorEntry[] | null = null;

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

async function readVisitors(): Promise<TreeVisitorEntry[]> {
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
          if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed as TreeVisitorEntry[];
          }
        }
      }
    } catch {
      // fall through to /tmp & memory
    }
  }

  if (memoryVisitors) return [...memoryVisitors];

  try {
    if (fs.existsSync(TMP_FILE)) {
      const raw = fs.readFileSync(TMP_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        memoryVisitors = parsed as TreeVisitorEntry[];
        return [...memoryVisitors];
      }
    }
  } catch {
    // ignore
  }

  memoryVisitors = [...STARTER_VISITORS];
  return [...memoryVisitors];
}

async function writeVisitors(visitors: TreeVisitorEntry[]): Promise<void> {
  memoryVisitors = [...visitors];

  try {
    fs.writeFileSync(TMP_FILE, JSON.stringify(visitors), 'utf-8');
  } catch {
    // ignore /tmp errors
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
        body: JSON.stringify(JSON.stringify(visitors)),
      });
    } catch {
      // ignore KV write errors
    }
  }
}

async function parseJsonBody(req: VercelReq): Promise<Record<string, unknown> | null> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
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
  if (req.method === 'GET') {
    const visitors = await readVisitors();
    sendJson(res, 200, { visitors });
    return;
  }

  if (req.method === 'POST') {
    const body = await parseJsonBody(req);
    if (Array.isArray(body?.visitors)) {
      const current = await readVisitors();
      const byUser = new Map<string, TreeVisitorEntry>();
      for (const v of current) {
        if (v && typeof v.userId === 'string') byUser.set(v.userId, v);
      }
      let changed = false;
      for (const raw of body.visitors) {
        if (!raw || typeof raw !== 'object') continue;
        const rec = raw as Record<string, unknown>;
        const uid = typeof rec.userId === 'string' ? rec.userId.trim().slice(0, 128) : '';
        const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, 48) : '';
        if (!uid || !name || byUser.has(uid)) continue;
        byUser.set(uid, {
          id: typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim().slice(0, 64) : `vis-${Date.now().toString(36)}`,
          userId: uid,
          name,
          avatarUrl: sanitizeAvatarUrl(rec.avatarUrl),
          ornamentVariant: typeof rec.ornamentVariant === 'number' ? rec.ornamentVariant % 9 : hashVariant(uid),
          updatedAt: typeof rec.updatedAt === 'string' && rec.updatedAt ? rec.updatedAt : new Date().toISOString(),
        });
        changed = true;
      }
      const merged = Array.from(byUser.values());
      if (changed) await writeVisitors(merged);
      sendJson(res, 200, { visitors: merged });
      return;
    }

    const rawUserId = typeof body?.userId === 'string' ? body.userId.trim() : '';
    const rawName = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!rawUserId || rawUserId.length > 128) {
      sendJson(res, 400, { error: 'Invalid userId' });
      return;
    }
    if (!rawName || rawName.length > 48) {
      sendJson(res, 400, { error: 'Invalid name' });
      return;
    }

    const hasAvatarKey = Boolean(body && Object.prototype.hasOwnProperty.call(body, 'avatarUrl'));
    const avatarUrl = hasAvatarKey
      ? body?.avatarUrl === null
        ? undefined
        : sanitizeAvatarUrl(body?.avatarUrl)
      : undefined;

    const visitors = await readVisitors();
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

    await writeVisitors(visitors);
    sendJson(res, 200, { visitors });
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}
