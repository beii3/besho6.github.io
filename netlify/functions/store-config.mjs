import { getStore } from '@netlify/blobs';

const ADMIN_EMAIL = (process.env.VITE_ADMIN_EMAIL || 'beshoy786786@gmail.com').trim().toLowerCase();
const STORE_KEY = 'active-store-config';
let memoryConfig = null;

function isAdminHeader(req) {
  const email = String(req.headers.get('x-user-email') || '').trim().toLowerCase();
  return email === ADMIN_EMAIL;
}

function isValidConfig(config) {
  return Boolean(
    config &&
      typeof config === 'object' &&
      typeof config.storeName === 'string' &&
      config.storeName.trim() &&
      Array.isArray(config.categories) &&
      config.categories.length === 3 &&
      Array.isArray(config.products)
  );
}

async function readStoreConfig() {
  try {
    const store = getStore('store-config');
    const data = await store.get(STORE_KEY, { type: 'json' });
    if (isValidConfig(data)) {
      memoryConfig = data;
      return { config: data, useBlobs: true };
    }
    return { config: memoryConfig, useBlobs: true };
  } catch {
    return { config: memoryConfig, useBlobs: false };
  }
}

async function writeStoreConfig(config, useBlobs) {
  memoryConfig = config;
  if (!useBlobs) return;
  try {
    const store = getStore('store-config');
    await store.setJSON(STORE_KEY, config);
  } catch {
    // ignore blob write errors
  }
}

export default async (req) => {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  };

  if (req.method === 'GET') {
    const { config } = await readStoreConfig();
    return new Response(JSON.stringify({ config: config ?? null }), { status: 200, headers });
  }

  if (req.method === 'PUT' || req.method === 'POST') {
    if (!isAdminHeader(req)) {
      return new Response(JSON.stringify({ error: 'غير مصرح لك بتعديل نشاط المتجر.' }), {
        status: 403,
        headers,
      });
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers });
    }

    const config = body?.config;
    if (!isValidConfig(config)) {
      return new Response(JSON.stringify({ error: 'بيانات إعدادات المتجر غير صالحة.' }), {
        status: 400,
        headers,
      });
    }

    const { useBlobs } = await readStoreConfig();
    await writeStoreConfig(config, useBlobs);
    return new Response(JSON.stringify({ config }), { status: 200, headers });
  }

  return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers });
};
