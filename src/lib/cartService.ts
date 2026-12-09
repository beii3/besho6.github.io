import type { AuthUser, CartItem } from '../types';
import { isSupabaseConfigured, supabase } from './supabaseClient';

const GUEST_CART_KEY = 'laqta_guest_cart_v1';

function readGuestCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartItem[];
    return Array.isArray(parsed)
      ? parsed.filter((i) => typeof i.productId === 'string' && typeof i.quantity === 'number' && i.quantity > 0)
      : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items: CartItem[]): void {
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
}

export async function loadCartItems(user: AuthUser | null): Promise<CartItem[]> {
  if (user && isSupabaseConfigured && supabase) {
    const guestItems = readGuestCart();
    if (guestItems.length > 0) {
      for (const item of guestItems) {
        const { data: existing } = await supabase
          .from('cart_items')
          .select('id, quantity')
          .eq('user_id', user.id)
          .eq('product_id', item.productId)
          .maybeSingle();

        if (existing) {
          await supabase
            .from('cart_items')
            .update({ quantity: Math.min(99, existing.quantity + item.quantity), updated_at: new Date().toISOString() })
            .eq('id', existing.id);
        } else {
          await supabase.from('cart_items').insert({
            user_id: user.id,
            product_id: item.productId,
            quantity: Math.min(99, item.quantity),
          });
        }
      }
      writeGuestCart([]);
    }

    const { data, error } = await supabase
      .from('cart_items')
      .select('product_id, quantity')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: true });

    if (!error && data) {
      return data.map((row) => ({
        productId: row.product_id as string,
        quantity: Number(row.quantity),
      }));
    }
  }

  return readGuestCart();
}

export async function upsertCartItem(
  user: AuthUser | null,
  productId: string,
  quantity: number
): Promise<CartItem[]> {
  const safeQty = Math.max(0, Math.min(99, Math.floor(quantity)));

  if (user && isSupabaseConfigured && supabase) {
    if (safeQty <= 0) {
      await supabase
        .from('cart_items')
        .delete()
        .eq('user_id', user.id)
        .eq('product_id', productId);
    } else {
      await supabase.from('cart_items').upsert(
        {
          user_id: user.id,
          product_id: productId,
          quantity: safeQty,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,product_id' }
      );
    }
    return loadCartItems(user);
  }

  const current = readGuestCart();
  const next =
    safeQty <= 0
      ? current.filter((i) => i.productId !== productId)
      : current.some((i) => i.productId === productId)
        ? current.map((i) => (i.productId === productId ? { ...i, quantity: safeQty } : i))
        : [...current, { productId, quantity: safeQty }];

  writeGuestCart(next);
  return next;
}

export async function clearCartItems(user: AuthUser | null): Promise<void> {
  if (user && isSupabaseConfigured && supabase) {
    await supabase.from('cart_items').delete().eq('user_id', user.id);
  }
  writeGuestCart([]);
}
