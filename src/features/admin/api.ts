import { supabase } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database.types";
import type { ProductCategory, Season } from "@/types/shop";
import type { ImportPayloadRow } from "./products/import/importSheet";

/* ---------------------------------------------------------------- Productos */

export interface AdminProductRow {
  id: string;
  title: string;
  price: number;
  category: ProductCategory;
  season: Season | null;
  flat_image_url: string | null;
  ai_image_url: string | null;
  is_active: boolean;
  is_jewelry: boolean;
  is_christmas: boolean;
  created_at: string;
  stock: number;
  variantCount: number;
}

export const adminKeys = {
  products: ["admin", "products"] as const,
  product: (id: string) => ["admin", "product", id] as const,
  orders: (status: string) => ["admin", "orders", status] as const,
  report: (year: number, month: number) => ["admin", "report", year, month] as const,
};

export async function fetchAdminProducts(): Promise<AdminProductRow[]> {
  const { data, error } = await supabase
    .from("products")
    .select(
      "id,title,price,category,season,flat_image_url,ai_image_url,is_active,is_jewelry,is_christmas,created_at,product_variants(stock)",
    )
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(({ product_variants, ...p }) => ({
    ...p,
    price: Number(p.price),
    stock: (product_variants ?? []).reduce((s, v) => s + v.stock, 0),
    variantCount: product_variants?.length ?? 0,
  }));
}

export async function setProductActive(id: string, isActive: boolean) {
  const { error } = await supabase.from("products").update({ is_active: isActive }).eq("id", id);
  if (error) throw error;
}

/** Borra el producto; si tiene pedidos asociados solo lo oculta. Devuelve qué pasó. */
export async function deleteOrHideProduct(id: string): Promise<"deleted" | "hidden"> {
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (!error) return "deleted";
  await setProductActive(id, false);
  return "hidden";
}

export interface ProductInput {
  title: string;
  description: string | null;
  price: number;
  category: ProductCategory;
  season: Season | null;
  flat_image_url: string | null;
  ai_image_url: string | null;
  is_jewelry: boolean;
  is_christmas: boolean;
  is_active: boolean;
}

export interface VariantInput {
  size: string;
  color: string;
  stock: number;
}

export async function fetchProductForEdit(id: string) {
  const { data, error } = await supabase
    .from("products")
    .select("*, product_variants(id,size,color,stock)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/**
 * Guarda producto y variantes. Las variantes se identifican por (talla, color):
 * se actualizan o crean, y las que ya no están se borran; si una tiene pedidos
 * (no se puede borrar) se deja con stock 0 para no romper el historial.
 */
export async function saveProduct(input: ProductInput, variants: VariantInput[], id?: string): Promise<string> {
  let productId = id;
  if (productId) {
    const { error } = await supabase.from("products").update(input).eq("id", productId);
    if (error) throw error;
  } else {
    const { data, error } = await supabase.from("products").insert(input).select("id").single();
    if (error) throw error;
    productId = data.id;
  }

  const { data: existing, error: existingError } = await supabase
    .from("product_variants")
    .select("id")
    .eq("product_id", productId);
  if (existingError) throw existingError;

  let keep = new Set<string>();
  if (variants.length > 0) {
    const { data: upserted, error } = await supabase
      .from("product_variants")
      .upsert(
        variants.map((v) => ({ product_id: productId!, size: v.size, color: v.color, stock: v.stock })),
        { onConflict: "product_id,size,color" },
      )
      .select("id");
    if (error) throw error;
    keep = new Set((upserted ?? []).map((v) => v.id));
  }

  for (const stale of (existing ?? []).filter((v) => !keep.has(v.id))) {
    const { error } = await supabase.from("product_variants").delete().eq("id", stale.id);
    if (error) {
      const { error: retireError } = await supabase.from("product_variants").update({ stock: 0 }).eq("id", stale.id);
      if (retireError) throw retireError;
    }
  }
  return productId!;
}

export interface ImportResult {
  products: number;
  variants: number;
  /** Códigos que ya existían: no se tocaron. */
  skipped: string[];
}

/**
 * Crea productos y variantes en una sola transacción (todo o nada). Los
 * productos quedan ocultos hasta que tengan foto; los códigos existentes se saltan.
 */
export async function importProducts(rows: ImportPayloadRow[]): Promise<ImportResult> {
  const { data, error } = await supabase.rpc("import_products", { _rows: rows as unknown as Json });
  if (error) throw error;
  return data as unknown as ImportResult;
}

/* ------------------------------------------------------------------ Pedidos */

export type OrderStatus = "pending" | "confirmed" | "cancelled";

export interface AdminOrder {
  id: string;
  customer_name: string;
  /** Solo pedidos anteriores: la tienda ya no pide teléfono. */
  customer_phone: string | null;
  shipping_address: string;
  notes: string | null;
  total: number;
  status: OrderStatus;
  created_at: string;
  items: { product_title: string; size: string; color: string; quantity: number; unit_price: number }[];
}

export const ORDERS_PAGE = 50;

export async function fetchOrders(status: OrderStatus | "all", page: number) {
  let query = supabase
    .from("orders")
    .select("*, order_items(product_title,size,color,quantity,unit_price)")
    .order("created_at", { ascending: false });
  if (status !== "all") query = query.eq("status", status);
  const from = page * ORDERS_PAGE;
  const { data, error } = await query.range(from, from + ORDERS_PAGE - 1);
  if (error) throw error;
  const items: AdminOrder[] = (data ?? []).map(({ order_items, ...o }) => ({
    ...o,
    total: Number(o.total),
    status: o.status as OrderStatus,
    items: (order_items ?? []).map((i) => ({ ...i, unit_price: Number(i.unit_price) })),
  }));
  return { items, nextPage: items.length === ORDERS_PAGE ? page + 1 : undefined };
}

export async function fetchOrderCounts(): Promise<Record<OrderStatus, number>> {
  const count = async (status: OrderStatus) => {
    const { count, error } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", status);
    if (error) throw error;
    return count ?? 0;
  };
  const [pending, confirmed, cancelled] = await Promise.all([count("pending"), count("confirmed"), count("cancelled")]);
  return { pending, confirmed, cancelled };
}

export async function setOrderStatus(orderId: string, status: OrderStatus) {
  const { error } = await supabase.rpc("set_order_status", { _order_id: orderId, _status: status });
  if (error) throw error;
}

/* ----------------------------------------------------------------- Reportes */

export interface ReportOrder {
  id: string;
  total: number;
  created_at: string;
  items: {
    product_title: string;
    quantity: number;
    unit_price: number;
    category: ProductCategory | null;
    season: Season | null;
  }[];
}

/** Pedidos no cancelados del mes, con categoría y temporada de cada pieza, en una sola petición. */
export async function fetchMonthReport(year: number, month: number): Promise<ReportOrder[]> {
  const start = new Date(year, month, 1).toISOString();
  const end = new Date(year, month + 1, 1).toISOString();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id,total,created_at,order_items(product_title,quantity,unit_price,product_variants(products(category,season)))",
    )
    .neq("status", "cancelled")
    .gte("created_at", start)
    .lt("created_at", end)
    .order("created_at", { ascending: false })
    .limit(5000);
  if (error) throw error;
  return (data ?? []).map((o) => ({
    id: o.id,
    total: Number(o.total),
    created_at: o.created_at,
    items: (o.order_items ?? []).map((i) => ({
      product_title: i.product_title,
      quantity: i.quantity,
      unit_price: Number(i.unit_price),
      category: i.product_variants?.products?.category ?? null,
      season: i.product_variants?.products?.season ?? null,
    })),
  }));
}
