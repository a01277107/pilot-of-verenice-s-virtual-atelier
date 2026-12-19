import { db } from "@/lib/supabase/rest";
import type { Product, ProductCategory, ProductVariant, Season } from "@/types/shop";
import { compareSizes } from "./sizes";

/** Columnas que necesita una tarjeta de producto (nada de descripciones largas). */
const SUMMARY_COLUMNS =
  "id,title,price,category,season,flat_image_url,ai_image_url,is_christmas,is_jewelry,created_at";

export const PAGE_SIZE = 24;

export type ProductSummary = Pick<
  Product,
  "id" | "title" | "price" | "category" | "season" | "flat_image_url" | "ai_image_url" | "is_christmas" | "is_jewelry"
>;

export type ProductWithVariants = Product & { variants: ProductVariant[] };

export type CatalogFilter =
  | { kind: "season"; season: Exclude<Season, "navidad"> }
  | { kind: "christmas" }
  | { kind: "jewelry" }
  | { kind: "latest" };

export interface CatalogPage {
  items: ProductSummary[];
  nextPage: number | undefined;
}

export const catalogKeys = {
  all: ["catalog"] as const,
  list: (filter: CatalogFilter, category: ProductCategory | null) => ["catalog", "list", filter, category] as const,
  detail: (id: string) => ["catalog", "detail", id] as const,
};

export async function fetchCatalogPage(
  filter: CatalogFilter,
  category: ProductCategory | null,
  page: number,
  pageSize = PAGE_SIZE,
): Promise<CatalogPage> {
  let query = db.from("products").select(SUMMARY_COLUMNS).eq("is_active", true);

  switch (filter.kind) {
    case "season":
      // Una pieza navideña también pertenece a su temporada.
      query = query.eq("season", filter.season).eq("is_jewelry", false);
      break;
    case "christmas":
      query = query.eq("is_christmas", true).eq("is_jewelry", false);
      break;
    case "jewelry":
      query = query.eq("is_jewelry", true);
      break;
    case "latest":
      query = query.eq("is_jewelry", false);
      break;
  }
  if (category) query = query.eq("category", category);

  const from = page * pageSize;
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + pageSize - 1);
  if (error) throw error;

  const items = (data ?? []).map((p) => ({ ...p, price: Number(p.price) })) as ProductSummary[];
  return { items, nextPage: items.length === pageSize ? page + 1 : undefined };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Producto con sus variantes en una sola petición. */
export async function fetchProduct(id: string): Promise<ProductWithVariants | null> {
  // Enlaces mal copiados: no vale la pena preguntarle a la base de datos.
  if (!UUID_RE.test(id)) return null;
  const { data, error } = await db
    .from("products")
    .select("*, product_variants(id,product_id,size,color,stock)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  const { product_variants, ...product } = data;
  return {
    ...(product as Product),
    price: Number(product.price),
    variants: [...(product_variants ?? [])].sort(
      (a, b) => compareSizes(a.size, b.size) || a.color.localeCompare(b.color, "es"),
    ),
  };
}
