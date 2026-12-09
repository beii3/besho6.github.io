import express from 'express';
import fs from 'fs';
import path from 'path';

interface TreeVisitorEntry {
  id: string;
  userId: string;
  name: string;
  avatarUrl?: string;
  ornamentVariant: number;
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'tree-visitors.json');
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

function ensureStore(): TreeVisitorEntry[] {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify(STARTER_VISITORS, null, 2), 'utf-8');
      return [...STARTER_VISITORS];
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TreeVisitorEntry[]) : [...STARTER_VISITORS];
  } catch {
    return [...STARTER_VISITORS];
  }
}

function writeStore(entries: TreeVisitorEntry[]): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(entries, null, 2), 'utf-8');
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

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '512kb' }));

  app.get('/api/tree-visitors', (_req, res) => {
    const visitors = ensureStore();
    res.json({ visitors });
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

    const visitors = ensureStore();
    const now = new Date().toISOString();
    const existingIdx = visitors.findIndex((v) => v.userId === rawUserId);

    if (existingIdx >= 0) {
      const existing = visitors[existingIdx];
      visitors[existingIdx] = {
        ...existing,
        name: rawName,
        avatarUrl:
          body && 'avatarUrl' in body
            ? avatarUrl
            : existing.avatarUrl,
        updatedAt: now,
      };
    } else {
      const nextEntry: TreeVisitorEntry = {
        id: `vis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        userId: rawUserId,
        name: rawName,
        avatarUrl,
        ornamentVariant: hashVariant(rawUserId),
        updatedAt: now,
      };
      visitors.push(nextEntry);
      if (visitors.length > MAX_VISITORS) {
        // Drop oldest starter entry first if needed
        const starterIdx = visitors.findIndex((v) => v.id.startsWith('starter-'));
        if (starterIdx >= 0) {
          visitors.splice(starterIdx, 1);
        } else {
          visitors.shift();
        }
      }
    }

    writeStore(visitors);
    res.json({ visitors });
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
