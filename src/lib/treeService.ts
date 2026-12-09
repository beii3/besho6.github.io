import type { AuthUser, OrnamentRecord, OrnamentType, TreeRecord } from '../types';
import { isSupabaseConfigured, supabase, translateSupabaseError } from './supabaseClient';

export const MAX_ORNAMENTS_PER_VISITOR = 3;

const LOCAL_TREES_KEY = 'laqta_local_trees_v1';
const LOCAL_ORNAMENTS_KEY = 'laqta_local_ornaments_v1';
const VISITOR_TOKEN_KEY = 'laqta_visitor_token_v1';

export function getVisitorToken(): string {
  try {
    let token = localStorage.getItem(VISITOR_TOKEN_KEY);
    if (!token || token.length < 12) {
      token = `v_${crypto.randomUUID().replace(/-/g, '')}`;
      localStorage.setItem(VISITOR_TOKEN_KEY, token);
    }
    return token;
  } catch {
    return `v_session_${Math.random().toString(36).slice(2, 14)}`;
  }
}

function generateSlug(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function readLocalTrees(): TreeRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_TREES_KEY);
    if (raw) return JSON.parse(raw) as TreeRecord[];
  } catch {
    // ignore
  }
  return [];
}

function saveLocalTrees(trees: TreeRecord[]): void {
  localStorage.setItem(LOCAL_TREES_KEY, JSON.stringify(trees));
}

function readLocalOrnaments(): OrnamentRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_ORNAMENTS_KEY);
    if (raw) return JSON.parse(raw) as OrnamentRecord[];
  } catch {
    // ignore
  }
  return [];
}

function saveLocalOrnaments(ornaments: OrnamentRecord[]): void {
  localStorage.setItem(LOCAL_ORNAMENTS_KEY, JSON.stringify(ornaments));
}

// Seed a festive showcase tree so visitors arriving on the homepage see a live interactive tree right away
function ensureShowcaseTree(): { tree: TreeRecord; ornaments: OrnamentRecord[] } {
  const trees = readLocalTrees();
  let showcase = trees.find((t) => t.slug === 'laqta-showcase');
  if (!showcase) {
    showcase = {
      id: '00000000-0000-4000-8000-000000000001',
      owner_id: 'showcase-owner-id',
      slug: 'laqta-showcase',
      title: 'شجرة استوديو لقطة',
      created_at: new Date().toISOString(),
    };
    saveLocalTrees([...trees, showcase]);

    const existing = readLocalOrnaments();
    if (!existing.some((o) => o.tree_id === showcase!.id)) {
      const seeded: OrnamentRecord[] = [
        {
          id: 'seed-1',
          tree_id: showcase.id,
          type: 'camera',
          pos_x: 0.72,
          pos_y: 1.65,
          pos_z: 0.68,
          color: '#34D399',
          sender_name: 'كريم عادل',
          wish: 'سنة جديدة مليانة لقطات لا تُنسى!',
          visitor_token: 'seed_visitor_1',
          created_at: new Date().toISOString(),
        },
        {
          id: 'seed-2',
          tree_id: showcase.id,
          type: 'lens',
          pos_x: -0.62,
          pos_y: 2.35,
          pos_z: 0.56,
          color: '#10B981',
          sender_name: 'سارة محمود',
          wish: 'أتمنى لك عدسة جديدة وإضاءة مثالية في كل مشروع.',
          visitor_token: 'seed_visitor_2',
          created_at: new Date().toISOString(),
        },
        {
          id: 'seed-3',
          tree_id: showcase.id,
          type: 'flash',
          pos_x: 0.35,
          pos_y: 3.1,
          pos_z: -0.52,
          color: '#FFD166',
          sender_name: 'يوسف طارق',
          wish: 'بالتوفيق في معرضك الجاي!',
          visitor_token: 'seed_visitor_3',
          created_at: new Date().toISOString(),
        },
        {
          id: 'seed-4',
          tree_id: showcase.id,
          type: 'round',
          pos_x: -0.82,
          pos_y: 1.35,
          pos_z: -0.45,
          color: '#34D399',
          sender_name: 'نور الهدى',
          wish: 'كل عام وأنت مبدع بعدستك.',
          visitor_token: 'seed_visitor_4',
          created_at: new Date().toISOString(),
        },
      ];
      saveLocalOrnaments([...existing, ...seeded]);
    }
  }
  const allOrnaments = readLocalOrnaments().filter((o) => o.tree_id === showcase!.id);
  return { tree: showcase, ornaments: allOrnaments };
}

export async function fetchTreeBySlug(slug: string): Promise<TreeRecord | null> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return null;

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('trees')
      .select('id, owner_id, slug, title, created_at')
      .eq('slug', cleanSlug)
      .maybeSingle();
    if (error || !data) return null;
    return data as TreeRecord;
  }

  ensureShowcaseTree();
  return readLocalTrees().find((t) => t.slug === cleanSlug) ?? null;
}

export async function fetchOwnerTree(user: AuthUser): Promise<TreeRecord | null> {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('trees')
      .select('id, owner_id, slug, title, created_at')
      .eq('owner_id', user.id)
      .maybeSingle();
    if (error || !data) return null;
    return data as TreeRecord;
  }

  return readLocalTrees().find((t) => t.owner_id === user.id) ?? null;
}

export async function getDefaultShowcaseTree(): Promise<TreeRecord> {
  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase
      .from('trees')
      .select('id, owner_id, slug, title, created_at')
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (data) return data as TreeRecord;
  }
  return ensureShowcaseTree().tree;
}

export async function createMyTree(
  user: AuthUser,
  title = 'شجرة أمنياتي'
): Promise<{ tree: TreeRecord | null; error: string | null }> {
  const existing = await fetchOwnerTree(user);
  if (existing) {
    return { tree: existing, error: null };
  }

  const slug = generateSlug();

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('trees')
      .insert({
        owner_id: user.id,
        slug,
        title: title.trim() || 'شجرة أمنياتي',
      })
      .select('id, owner_id, slug, title, created_at')
      .single();

    if (error) {
      return { tree: null, error: translateSupabaseError(error) };
    }
    return { tree: data as TreeRecord, error: null };
  }

  const newTree: TreeRecord = {
    id: crypto.randomUUID(),
    owner_id: user.id,
    slug,
    title: title.trim() || 'شجرة أمنياتي',
    created_at: new Date().toISOString(),
  };
  saveLocalTrees([...readLocalTrees(), newTree]);
  return { tree: newTree, error: null };
}

export async function fetchOrnamentsForTree(
  tree: TreeRecord,
  currentUser: AuthUser | null
): Promise<OrnamentRecord[]> {
  const isOwner = Boolean(currentUser && currentUser.id === tree.owner_id);

  if (isSupabaseConfigured && supabase) {
    if (isOwner) {
      const { data, error } = await supabase
        .from('ornaments')
        .select('id, tree_id, type, pos_x, pos_y, pos_z, color, sender_name, wish, created_at')
        .eq('tree_id', tree.id)
        .order('created_at', { ascending: true });
      if (!error && data) {
        return data as OrnamentRecord[];
      }
    } else {
      // RPC excludes the private 'wish' column at the database level
      const { data, error } = await supabase.rpc('get_public_tree_ornaments', {
        p_tree_id: tree.id,
      });
      if (!error && data) {
        return data as OrnamentRecord[];
      }
    }
    return [];
  }

  ensureShowcaseTree();
  const list = readLocalOrnaments().filter((o) => o.tree_id === tree.id);
  // Strip private wishes for non-owners just like the database RPC
  return list.map((o) => (isOwner ? o : { ...o, wish: undefined }));
}

export function getLocalVisitorCountForTree(treeId: string): number {
  const token = getVisitorToken();
  try {
    const raw = localStorage.getItem(`laqta_vcount_${treeId}_${token}`);
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

function incrementLocalVisitorCount(treeId: string): void {
  const token = getVisitorToken();
  const current = getLocalVisitorCountForTree(treeId);
  localStorage.setItem(`laqta_vcount_${treeId}_${token}`, String(current + 1));
}

export async function addOrnamentToTree(params: {
  tree: TreeRecord;
  currentUser: AuthUser | null;
  type: OrnamentType;
  position: { x: number; y: number; z: number };
  color: string;
  senderName: string;
  wish: string;
}): Promise<{ ornament: OrnamentRecord | null; error: string | null }> {
  const { tree, currentUser, type, position, color, senderName, wish } = params;

  const cleanName = senderName.trim();
  const cleanWish = wish.trim();

  if (!cleanName) {
    return { ornament: null, error: 'يرجى كتابة اسمك قبل تعليق الزينة.' };
  }
  if (!cleanWish) {
    return { ornament: null, error: 'يرجى كتابة أمنيتك لصاحب الشجرة.' };
  }
  if (cleanWish.length > 140) {
    return { ornament: null, error: 'الأمنية يجب ألا تتجاوز 140 حرفاً.' };
  }
  if (currentUser && currentUser.id === tree.owner_id) {
    return {
      ornament: null,
      error: 'لا يمكنك إضافة زينة على شجرتك الخاصة. شارك الرابط مع أصدقائك!',
    };
  }

  const visitorToken = getVisitorToken();

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('ornaments').insert({
      tree_id: tree.id,
      type,
      pos_x: Number(position.x.toFixed(4)),
      pos_y: Number(position.y.toFixed(4)),
      pos_z: Number(position.z.toFixed(4)),
      color,
      sender_name: cleanName,
      wish: cleanWish,
      visitor_token: visitorToken,
    });

    if (error) {
      return { ornament: null, error: translateSupabaseError(error) };
    }

    incrementLocalVisitorCount(tree.id);
    const created: OrnamentRecord = {
      id: crypto.randomUUID(),
      tree_id: tree.id,
      type,
      pos_x: position.x,
      pos_y: position.y,
      pos_z: position.z,
      color,
      sender_name: cleanName,
      created_at: new Date().toISOString(),
    };
    return { ornament: created, error: null };
  }

  // Local fallback enforcing exact DB rules
  const all = readLocalOrnaments();
  const visitorCount = all.filter(
    (o) => o.tree_id === tree.id && o.visitor_token === visitorToken
  ).length;
  if (visitorCount >= MAX_ORNAMENTS_PER_VISITOR) {
    return {
      ornament: null,
      error: `وصلت للحد الأقصى للزينات على هذه الشجرة (${MAX_ORNAMENTS_PER_VISITOR} زينات لكل زائر).`,
    };
  }

  const newOrnament: OrnamentRecord = {
    id: crypto.randomUUID(),
    tree_id: tree.id,
    type,
    pos_x: Number(position.x.toFixed(4)),
    pos_y: Number(position.y.toFixed(4)),
    pos_z: Number(position.z.toFixed(4)),
    color,
    sender_name: cleanName,
    wish: cleanWish,
    visitor_token: visitorToken,
    created_at: new Date().toISOString(),
  };
  saveLocalOrnaments([...all, newOrnament]);
  incrementLocalVisitorCount(tree.id);
  return { ornament: { ...newOrnament, wish: undefined }, error: null };
}
