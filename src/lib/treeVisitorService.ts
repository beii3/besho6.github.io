import type { AuthUser, TreeVisitorBadge } from '../types';

const VISITORS_CACHE_KEY = 'laqta_tree_visitors_cache_v1';

const FALLBACK_STARTERS: TreeVisitorBadge[] = [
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

function readLocalVisitors(): TreeVisitorBadge[] {
  try {
    const raw = localStorage.getItem(VISITORS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as TreeVisitorBadge[];
      }
    }
  } catch {
    // ignore
  }
  return [...FALLBACK_STARTERS];
}

function saveLocalVisitors(visitors: TreeVisitorBadge[]): void {
  try {
    localStorage.setItem(VISITORS_CACHE_KEY, JSON.stringify(visitors));
  } catch {
    // ignore quota issues
  }
}

function hashVariant(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) {
    h = (h * 31 + key.charCodeAt(i)) >>> 0;
  }
  return h % 9;
}

function mergeVisitors(primary: TreeVisitorBadge[], secondary: TreeVisitorBadge[]): TreeVisitorBadge[] {
  const byUser = new Map<string, TreeVisitorBadge>();
  for (const item of secondary) {
    if (item && item.userId) {
      byUser.set(item.userId, item);
    }
  }
  for (const item of primary) {
    if (item && item.userId) {
      const existing = byUser.get(item.userId);
      if (!existing) {
        byUser.set(item.userId, item);
      } else {
        const pTime = new Date(item.updatedAt || 0).getTime();
        const sTime = new Date(existing.updatedAt || 0).getTime();
        byUser.set(item.userId, pTime >= sTime ? item : existing);
      }
    }
  }
  return Array.from(byUser.values());
}

export function saveTreeVisitorsSnapshot(visitors: TreeVisitorBadge[]): void {
  const merged = mergeVisitors(visitors, readLocalVisitors());
  saveLocalVisitors(merged);
}

async function restoreMissingToServer(serverVisitors: TreeVisitorBadge[], localCached: TreeVisitorBadge[]): Promise<TreeVisitorBadge[]> {
  const serverIds = new Set(serverVisitors.map((v) => v.userId));
  const missingReal = localCached.filter((v) => !v.id.startsWith('starter-') && !serverIds.has(v.userId));
  if (missingReal.length === 0) return mergeVisitors(serverVisitors, localCached);

  try {
    const res = await fetch('/api/tree-visitors/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitors: missingReal }),
    });
    if (res.ok) {
      const data = (await res.json()) as { visitors?: TreeVisitorBadge[] };
      if (Array.isArray(data.visitors)) {
        return mergeVisitors(data.visitors, localCached);
      }
    }
  } catch {
    // ignore restore errors
  }
  return mergeVisitors(serverVisitors, localCached);
}

export async function fetchTreeVisitors(): Promise<TreeVisitorBadge[]> {
  const cached = readLocalVisitors();
  try {
    const res = await fetch('/api/tree-visitors', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as { visitors?: TreeVisitorBadge[] };
      if (Array.isArray(data.visitors)) {
        const merged = await restoreMissingToServer(data.visitors, cached);
        saveLocalVisitors(merged);
        return merged;
      }
    }
  } catch {
    // fall back to local cache
  }
  return cached;
}

export async function syncVisitorToTree(user: AuthUser): Promise<TreeVisitorBadge[]> {
  const userId = user.id || user.email.trim().toLowerCase();
  const displayName = (user.fullName || user.email.split('@')[0] || 'زائر').trim().slice(0, 40);
  const cached = readLocalVisitors();

  try {
    const res = await fetch('/api/tree-visitors/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        name: displayName,
        avatarUrl: user.avatarUrl ?? null,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { visitors?: TreeVisitorBadge[] };
      if (Array.isArray(data.visitors)) {
        const merged = await restoreMissingToServer(data.visitors, cached);
        saveLocalVisitors(merged);
        return merged;
      }
    }
  } catch {
    // fall back to local update
  }

  const list = readLocalVisitors();
  const idx = list.findIndex((v) => v.userId === userId);
  const now = new Date().toISOString();
  if (idx >= 0) {
    list[idx] = {
      ...list[idx],
      name: displayName,
      avatarUrl: user.avatarUrl,
      updatedAt: now,
    };
  } else {
    list.push({
      id: `vis-${Date.now().toString(36)}`,
      userId,
      name: displayName,
      avatarUrl: user.avatarUrl,
      ornamentVariant: hashVariant(userId),
      updatedAt: now,
    });
  }
  saveLocalVisitors(list);
  return list;
}
