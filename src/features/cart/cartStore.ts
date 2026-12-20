/** Estado del carrito: funciones puras, sin React, fáciles de probar. */

export interface CartItem {
  variant_id: string;
  product_id: string;
  product_title: string;
  size: string;
  color: string;
  /** Precio al momento de agregar; el total real lo calcula el servidor. */
  price: number;
  quantity: number;
  image: string | null;
}

/** Igual al límite por variante de create_order_with_items. */
export const MAX_PER_ITEM = 20;

export type CartAction =
  | { type: "add"; item: CartItem; max?: number }
  | { type: "setQuantity"; variantId: string; quantity: number; max?: number }
  | { type: "remove"; variantId: string }
  | { type: "clear" }
  | { type: "replace"; items: CartItem[] };

const clampQty = (qty: number, max = MAX_PER_ITEM) =>
  Math.max(1, Math.min(Math.floor(qty) || 1, Math.max(1, Math.min(max, MAX_PER_ITEM))));

export function cartReducer(state: CartItem[], action: CartAction): CartItem[] {
  switch (action.type) {
    case "add": {
      const existing = state.find((i) => i.variant_id === action.item.variant_id);
      if (!existing) return [...state, { ...action.item, quantity: clampQty(action.item.quantity, action.max) }];
      return state.map((i) =>
        i === existing ? { ...i, ...action.item, quantity: clampQty(i.quantity + action.item.quantity, action.max) } : i,
      );
    }
    case "setQuantity":
      return state.map((i) => (i.variant_id === action.variantId ? { ...i, quantity: clampQty(action.quantity, action.max) } : i));
    case "remove":
      return state.filter((i) => i.variant_id !== action.variantId);
    case "clear":
      return [];
    case "replace":
      return action.items;
  }
}

export const STORAGE_KEY = "vb_cart_v2";
const LEGACY_KEY = "vboutique_cart";

const isString = (v: unknown): v is string => typeof v === "string";

/** Acepta solo artículos con la forma esperada (localStorage puede traer cualquier cosa). */
export function sanitizeCart(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const items: CartItem[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (![o.variant_id, o.product_id, o.product_title, o.size, o.color].every(isString)) continue;
    const price = Number(o.price);
    const quantity = Number(o.quantity);
    if (!Number.isFinite(price) || price < 0 || !Number.isFinite(quantity) || quantity < 1) continue;
    if (seen.has(o.variant_id as string)) continue;
    seen.add(o.variant_id as string);
    items.push({
      variant_id: o.variant_id as string,
      product_id: o.product_id as string,
      product_title: o.product_title as string,
      size: o.size as string,
      color: o.color as string,
      price,
      quantity: clampQty(quantity),
      image: isString(o.image) ? o.image : null,
    });
  }
  return items;
}

export function loadCart(storage: Pick<Storage, "getItem" | "removeItem">): CartItem[] {
  try {
    const current = storage.getItem(STORAGE_KEY);
    if (current) return sanitizeCart(JSON.parse(current));
    const legacy = storage.getItem(LEGACY_KEY);
    if (legacy) {
      storage.removeItem(LEGACY_KEY);
      return sanitizeCart(JSON.parse(legacy));
    }
  } catch {
    /* JSON dañado: carrito vacío */
  }
  return [];
}

export const cartCount = (items: CartItem[]) => items.reduce((sum, i) => sum + i.quantity, 0);
