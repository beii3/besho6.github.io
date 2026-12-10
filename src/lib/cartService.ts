import type { AuthUser, CartItem } from '../types';
import { isSupabaseConfigured, supabase } from './supabaseClient';

const GUEST_CART_KEY = 'laqta_guest_cart_v1';
const CART_VARIANTS_KEY_PREFIX = 'badalpro_cart_variants_v1_';

interface VariantSelection {
  selectedSize?: string;
  selectedColor?: string;
}

function getVariantsStorageKey(user: AuthUser | null): string {
  return `${CART_VARIANTS_KEY_PREFIX}${user?.id || user?.email?.toLowerCase() || 'guest'}`;
}

function readVariantMap(user: AuthUser | null): Record<string, VariantSelection> {
  try {
    const raw = localStorage.getItem(getVariantsStorageKey(user));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, VariantSelection>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeVariantMap(user: AuthUser | null, map: Record<string, VariantSelection>): void {
  try {
    localStorage.setItem(getVariantsStorageKey(user), JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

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
  const variantMap = readVariantMap(user);

  if (user && isSupabaseConfigured && supabase) {
    const guestItems = readGuestCart();
    if (guestItems.length > 0) {
      const nextMap = { ...variantMap };
      for (const item of guestItems) {
        if (item.selectedSize || item.selectedColor) {
          nextMap[item.productId] = {
            selectedSize: item.selectedSize,
            selectedColor: item.selectedColor,
          };
        }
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
      writeVariantMap(user, nextMap);
      writeGuestCart([]);
    }

    const { data, error } = await supabase
      .from('cart_items')
      .select('product_id, quantity')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: true });

    if (!error && data) {
      const latestMap = readVariantMap(user);
      return data.map((row) => {
        const pid = row.product_id as string;
        const v = latestMap[pid];
        return {
          productId: pid,
          quantity: Number(row.quantity),
          ...(v?.selectedSize ? { selectedSize: v.selectedSize } : {}),
          ...(v?.selectedColor ? { selectedColor: v.selectedColor } : {}),
        };
      });
    }
  }

  return readGuestCart().map((item) => {
    const v = variantMap[item.productId];
    return {
      ...item,
      selectedSize: item.selectedSize ?? v?.selectedSize,
      selectedColor: item.selectedColor ?? v?.selectedColor,
    };
  });
}

export async function upsertCartItem(
  user: AuthUser | null,
  productId: string,
  quantity: number,
  variant?: VariantSelection
): Promise<CartItem[]> {
  const safeQty = Math.max(0, Math.min(99, Math.floor(quantity)));
  const variantMap = readVariantMap(user);
  if (safeQty <= 0) {
    delete variantMap[productId];
  } else if (variant && (variant.selectedSize || variant.selectedColor)) {
    variantMap[productId] = {
      selectedSize: variant.selectedSize ?? variantMap[productId]?.selectedSize,
      selectedColor: variant.selectedColor ?? variantMap[productId]?.selectedColor,
    };
  }
  writeVariantMap(user, variantMap);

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
  const savedVariant = variantMap[productId];
  const next =
    safeQty <= 0
      ? current.filter((i) => i.productId !== productId)
      : current.some((i) => i.productId === productId)
        ? current.map((i) =>
            i.productId === productId
              ? {
                  ...i,
                  quantity: safeQty,
                  ...(savedVariant?.selectedSize ? { selectedSize: savedVariant.selectedSize } : {}),
                  ...(savedVariant?.selectedColor ? { selectedColor: savedVariant.selectedColor } : {}),
                }
              : i
          )
        : [
            ...current,
            {
              productId,
              quantity: safeQty,
              ...(savedVariant?.selectedSize ? { selectedSize: savedVariant.selectedSize } : {}),
              ...(savedVariant?.selectedColor ? { selectedColor: savedVariant.selectedColor } : {}),
            },
          ];

  writeGuestCart(next);
  return next;
}

export async function clearCartItems(user: AuthUser | null): Promise<void> {
  if (user && isSupabaseConfigured && supabase) {
    await supabase.from('cart_items').delete().eq('user_id', user.id);
  }
  writeVariantMap(user, {});
  writeGuestCart([]);
}
