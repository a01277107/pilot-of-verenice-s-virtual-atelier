import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase/client";
import type { CartItem } from "./cartStore";

export interface VariantAvailability {
  stock: number;
  price: number;
  available: boolean;
}

async function fetchAvailability(ids: string[]): Promise<Map<string, VariantAvailability>> {
  const { data, error } = await supabase
    .from("product_variants")
    .select("id,stock,product:products(price,is_active,is_jewelry)")
    .in("id", ids);
  if (error) throw error;
  const map = new Map<string, VariantAvailability>();
  for (const row of data ?? []) {
    const product = row.product;
    map.set(row.id, {
      stock: row.stock,
      price: Number(product?.price ?? 0),
      available: Boolean(product && product.is_active && !product.is_jewelry && row.stock > 0),
    });
  }
  return map;
}

export type CartLineStatus = "ok" | "limited" | "unavailable";

export interface CartLine extends CartItem {
  /** Precio vigente (de la base si ya cargó). */
  livePrice: number;
  stock: number | null;
  status: CartLineStatus;
}

/**
 * Cruza el carrito guardado con la base: precios vigentes, piezas agotadas o
 * dadas de baja. Una sola petición por carrito, cacheada 30 s.
 */
export function useCartLines(items: CartItem[]) {
  const ids = [...new Set(items.map((i) => i.variant_id))].sort();
  const query = useQuery({
    queryKey: ["cart-availability", ids],
    queryFn: () => fetchAvailability(ids),
    enabled: ids.length > 0,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  const lines: CartLine[] = items.map((item) => {
    const live = query.data?.get(item.variant_id);
    if (!query.data) return { ...item, livePrice: item.price, stock: null, status: "ok" };
    if (!live || !live.available) return { ...item, livePrice: live?.price ?? item.price, stock: live?.stock ?? 0, status: "unavailable" };
    return { ...item, livePrice: live.price, stock: live.stock, status: live.stock < item.quantity ? "limited" : "ok" };
  });

  const purchasable = lines.filter((l) => l.status !== "unavailable");
  const total = purchasable.reduce((sum, l) => sum + l.livePrice * Math.min(l.quantity, l.stock ?? l.quantity), 0);

  return {
    lines,
    total,
    checked: Boolean(query.data) || ids.length === 0,
    isChecking: query.isFetching,
    hasProblems: lines.some((l) => l.status !== "ok"),
  };
}
