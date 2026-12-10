import { getStore } from '@netlify/blobs';

const STORE_KEY = 'reviews-list';
const MAX_REVIEWS = 300;

const STARTER_REVIEWS = [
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

let memoryReviews = [...STARTER_REVIEWS];

async function readReviews() {
  try {
    const store = getStore('store-reviews-v1');
    const data = await store.get(STORE_KEY, { type: 'json' });
    if (Array.isArray(data)) {
      memoryReviews = data;
      return { reviews: data, useBlobs: true };
    }
    return { reviews: [...memoryReviews], useBlobs: true };
  } catch {
    return { reviews: [...memoryReviews], useBlobs: false };
  }
}

async function writeReviews(reviews, useBlobs) {
  memoryReviews = reviews;
  if (!useBlobs) return;
  try {
    const store = getStore('store-reviews-v1');
    await store.setJSON(STORE_KEY, reviews);
  } catch {
    // ignore blob errors
  }
}

async function checkVerifiedPurchase(productId, userEmail, userId) {
  try {
    const ordersStore = getStore('store-orders-v2');
    const orders = await ordersStore.get('orders-list', { type: 'json' });
    if (!Array.isArray(orders)) return false;
    return orders.some((o) => {
      if (o?.status === 'cancelled') return false;
      const matchesUser =
        (userEmail && String(o?.userEmail || '').trim().toLowerCase() === userEmail) ||
        (userId && o?.userId === userId);
      return matchesUser && Array.isArray(o?.items) && o.items.some((i) => i.productId === productId);
    });
  } catch {
    return false;
  }
}

export default async (req) => {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };
  const url = new URL(req.url);

  if (req.method === 'GET') {
    const { reviews } = await readReviews();
    const productId = String(url.searchParams.get('productId') || '').trim();
    const filtered = productId ? reviews.filter((r) => r.productId === productId) : reviews;
    return new Response(JSON.stringify({ reviews: filtered }), { status: 200, headers });
  }

  if (req.method === 'POST') {
    let body;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers });
    }

    const productId = typeof body?.productId === 'string' ? body.productId.trim().slice(0, 80) : '';
    const authorName = typeof body?.authorName === 'string' ? body.authorName.trim().slice(0, 60) : '';
    const userId = typeof body?.userId === 'string' ? body.userId.trim().slice(0, 128) : '';
    const userEmail = String(req.headers.get('x-user-email') || body?.userEmail || '')
      .trim()
      .toLowerCase();
    const rating = Math.round(Number(body?.rating) || 0);
    const comment = typeof body?.comment === 'string' ? body.comment.trim().slice(0, 400) : '';

    if (!userEmail && !userId) {
      return new Response(JSON.stringify({ error: 'يجب تسجيل الدخول لإضافة تقييم.' }), {
        status: 401,
        headers,
      });
    }
    if (!productId || rating < 1 || rating > 5 || comment.length < 3) {
      return new Response(JSON.stringify({ error: 'يرجى اختيار تقييم وكتابة تعليق صحيح.' }), {
        status: 400,
        headers,
      });
    }

    const verifiedPurchase = await checkVerifiedPurchase(productId, userEmail, userId);
    const newReview = {
      id: `rev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      productId,
      userId: userId || userEmail,
      authorName: authorName || userEmail.split('@')[0] || 'عميل المتجر',
      rating,
      comment,
      verifiedPurchase,
      createdAt: new Date().toISOString(),
    };

    const { reviews, useBlobs } = await readReviews();
    const nextReviews = [newReview, ...reviews].slice(0, MAX_REVIEWS);
    await writeReviews(nextReviews, useBlobs);
    return new Response(JSON.stringify({ review: newReview }), { status: 201, headers });
  }

  return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers });
};
