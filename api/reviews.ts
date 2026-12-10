import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';

interface ReviewEntry {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

type VercelReq = IncomingMessage & { body?: unknown; url?: string };
type VercelRes = ServerResponse;

const TMP_FILE = '/tmp/store-reviews-v1.json';
const KV_KEY = 'badalpro:reviews-v1';
const MAX_REVIEWS = 300;

const STARTER_REVIEWS: ReviewEntry[] = [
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

let memoryReviews: ReviewEntry[] | null = null;

async function readReviews(): Promise<ReviewEntry[]> {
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
          if (Array.isArray(parsed)) return parsed as ReviewEntry[];
        }
      }
    } catch {
      // fallback
    }
  }

  if (memoryReviews) return [...memoryReviews];

  try {
    if (fs.existsSync(TMP_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(TMP_FILE, 'utf-8'));
      if (Array.isArray(parsed)) {
        memoryReviews = parsed as ReviewEntry[];
        return [...memoryReviews];
      }
    }
  } catch {
    // ignore
  }

  memoryReviews = [...STARTER_REVIEWS];
  return [...STARTER_REVIEWS];
}

async function writeReviews(reviews: ReviewEntry[]): Promise<void> {
  memoryReviews = [...reviews];
  try {
    fs.writeFileSync(TMP_FILE, JSON.stringify(reviews), 'utf-8');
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
        body: JSON.stringify(JSON.stringify(reviews)),
      });
    } catch {
      // ignore
    }
  }
}

async function checkVerifiedPurchase(
  productId: string,
  userEmail: string,
  userId: string
): Promise<boolean> {
  const checkOrders = (orders: unknown): boolean => {
    if (!Array.isArray(orders)) return false;
    return orders.some((o) => {
      if (!o || typeof o !== 'object') return false;
      const ord = o as { status?: string; userEmail?: string; userId?: string; items?: { productId: string }[] };
      if (ord.status === 'cancelled') return false;
      const matchesUser =
        (userEmail && String(ord.userEmail || '').trim().toLowerCase() === userEmail) ||
        (userId && ord.userId === userId);
      return matchesUser && Array.isArray(ord.items) && ord.items.some((i) => i.productId === productId);
    });
  };

  const kvUrl = process.env.KV_REST_API_URL;
  const kvToken = process.env.KV_REST_API_TOKEN;
  if (kvUrl && kvToken) {
    try {
      const res = await fetch(`${kvUrl}/get/${encodeURIComponent('badalpro:orders-v2')}`, {
        headers: { Authorization: `Bearer ${kvToken}` },
      });
      if (res.ok) {
        const json = (await res.json()) as { result?: string | null };
        if (json.result) return checkOrders(JSON.parse(json.result));
      }
    } catch {
      // fallback
    }
  }

  try {
    if (fs.existsSync('/tmp/store-orders-v2.json')) {
      return checkOrders(JSON.parse(fs.readFileSync('/tmp/store-orders-v2.json', 'utf-8')));
    }
  } catch {
    // ignore
  }
  return false;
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
  const url = new URL(req.url || '/api/reviews', 'http://localhost');

  if (req.method === 'GET') {
    const reviews = await readReviews();
    const productId = String(url.searchParams.get('productId') || '').trim();
    const filtered = productId ? reviews.filter((r) => r.productId === productId) : reviews;
    sendJson(res, 200, { reviews: filtered });
    return;
  }

  if (req.method === 'POST') {
    const body = await parseJsonBody(req);
    const productId = typeof body?.productId === 'string' ? body.productId.trim().slice(0, 80) : '';
    const authorName = typeof body?.authorName === 'string' ? body.authorName.trim().slice(0, 60) : '';
    const userId = typeof body?.userId === 'string' ? body.userId.trim().slice(0, 128) : '';
    const rawEmail = req.headers['x-user-email'];
    const headerEmail = Array.isArray(rawEmail) ? rawEmail[0] : rawEmail || '';
    const userEmail = String(headerEmail || body?.userEmail || '').trim().toLowerCase();
    const rating = Math.round(Number(body?.rating) || 0);
    const comment = typeof body?.comment === 'string' ? body.comment.trim().slice(0, 400) : '';

    if (!userEmail && !userId) {
      sendJson(res, 401, { error: 'يجب تسجيل الدخول لإضافة تقييم.' });
      return;
    }
    if (!productId || rating < 1 || rating > 5 || comment.length < 3) {
      sendJson(res, 400, { error: 'يرجى اختيار تقييم وكتابة تعليق صحيح.' });
      return;
    }

    const verifiedPurchase = await checkVerifiedPurchase(productId, userEmail, userId);
    const newReview: ReviewEntry = {
      id: `rev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      productId,
      userId: userId || userEmail,
      authorName: authorName || userEmail.split('@')[0] || 'عميل المتجر',
      rating,
      comment,
      verifiedPurchase,
      createdAt: new Date().toISOString(),
    };

    const reviews = await readReviews();
    await writeReviews([newReview, ...reviews].slice(0, MAX_REVIEWS));
    sendJson(res, 201, { review: newReview });
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}
