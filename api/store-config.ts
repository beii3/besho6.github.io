import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';

type VercelReq = IncomingMessage & {
  body?: unknown;
};

type VercelRes = ServerResponse & {
  status?: (code: number) => VercelRes;
  json?: (data: unknown) => void;
};

const ADMIN_EMAIL = (process.env.VITE_ADMIN_EMAIL || 'beshoy786786@gmail.com').trim().toLowerCase();
const TMP_FILE = '/tmp/store-config.json';
const KV_KEY = 'badalpro:store-config';

let memoryConfig: Record<string, unknown> | null = null;

function isAdminHeader(req: VercelReq): boolean {
  const raw = req.headers['x-user-email'];
  const email = (Array.isArray(raw) ? raw[0] : raw || '').trim().toLowerCase();
  return email === ADMIN_EMAIL;
}

function isValidConfig(config: unknown): config is Record<string, unknown> {
  if (!config || typeof config !== 'object') return false;
  const c = config as Record<string, unknown>;
  return (
    typeof c.storeName === 'string' &&
    c.storeName.trim().length > 0 &&
    Array.isArray(c.categories) &&
    c.categories.length === 3 &&
    Array.isArray(c.products)
  );
}

async function readStoreConfig(): Promise<Record<string, unknown> | null> {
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
          if (isValidConfig(parsed)) {
            memoryConfig = parsed;
            return parsed;
          }
        }
      }
    } catch {
      // fall through
    }
  }

  if (memoryConfig) return memoryConfig;

  try {
    if (fs.existsSync(TMP_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TMP_FILE, 'utf-8'));
      if (isValidConfig(parsed)) {
        memoryConfig = parsed;
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  return null;
}

async function writeStoreConfig(config: Record<string, unknown>): Promise<void> {
  memoryConfig = config;
  try {
    fs.writeFileSync(TMP_FILE, JSON.stringify(config), 'utf-8');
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
        body: JSON.stringify(JSON.stringify(config)),
      });
    } catch {
      // ignore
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
    const config = await readStoreConfig();
    sendJson(res, 200, { config });
    return;
  }

  if (req.method === 'PUT' || req.method === 'POST') {
    if (!isAdminHeader(req)) {
      sendJson(res, 403, { error: 'غير مصرح لك بتعديل نشاط المتجر.' });
      return;
    }
    const body = await parseJsonBody(req);
    const config = body?.config;
    if (!isValidConfig(config)) {
      sendJson(res, 400, { error: 'بيانات إعدادات المتجر غير صالحة.' });
      return;
    }
    await writeStoreConfig(config);
    sendJson(res, 200, { config });
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}
