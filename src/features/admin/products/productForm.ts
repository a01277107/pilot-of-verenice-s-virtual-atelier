import type { ProductCategory, Season } from "@/types/shop";
import type { ProductInput, VariantInput } from "../api";

export interface VariantRow {
  key: string;
  size: string;
  color: string;
  stock: string;
}

export interface ProductFormState {
  title: string;
  description: string;
  price: string;
  category: ProductCategory;
  season: Season | "";
  flat_image_url: string | null;
  ai_image_url: string | null;
  is_jewelry: boolean;
  is_christmas: boolean;
  is_active: boolean;
  variants: VariantRow[];
}

export const newVariantRow = (size = "", color = ""): VariantRow => ({
  key: crypto.randomUUID(),
  size,
  color,
  stock: "1",
});

export const emptyProductForm = (): ProductFormState => ({
  title: "",
  description: "",
  price: "",
  category: "blusas",
  season: "primavera_verano",
  flat_image_url: null,
  ai_image_url: null,
  is_jewelry: false,
  is_christmas: false,
  is_active: true,
  variants: [newVariantRow()],
});

export type ProductFormErrors = Partial<Record<"title" | "price" | "variants" | "images", string>>;

export interface ParsedProduct {
  product: ProductInput;
  variants: VariantInput[];
}

/** Valida el formulario y lo convierte en lo que se guarda. */
export function parseProductForm(f: ProductFormState): { errors: ProductFormErrors; value?: ParsedProduct } {
  const errors: ProductFormErrors = {};
  const title = f.title.trim();
  const price = Number(f.price.replace(",", "."));

  if (title.length < 2) errors.title = "Escribe el nombre del producto.";
  if (!f.is_jewelry && (!Number.isFinite(price) || price <= 0)) errors.price = "Escribe un precio mayor a 0.";
  if (!f.flat_image_url && !f.ai_image_url) errors.images = "Sube al menos una foto.";

  const rows = f.variants
    .map((v) => ({ size: v.size.trim(), color: v.color.trim(), stock: Math.max(0, Math.floor(Number(v.stock) || 0)) }))
    .filter((v) => v.size || v.color);
  const seen = new Set<string>();
  for (const v of rows) {
    if (!v.size || !v.color) {
      errors.variants = "Cada fila necesita talla y color.";
      break;
    }
    const key = `${v.size.toLowerCase()}|${v.color.toLowerCase()}`;
    if (seen.has(key)) {
      errors.variants = `La combinación ${v.size} / ${v.color} está repetida.`;
      break;
    }
    seen.add(key);
  }
  if (!f.is_jewelry && rows.length === 0 && !errors.variants) errors.variants = "Agrega al menos una talla y color.";

  if (Object.keys(errors).length > 0) return { errors };
  return {
    errors,
    value: {
      product: {
        title,
        description: f.description.trim() || null,
        price: f.is_jewelry && !Number.isFinite(price) ? 0 : Math.round((Number.isFinite(price) ? price : 0) * 100) / 100,
        category: f.category,
        season: f.is_jewelry ? null : f.season || null,
        flat_image_url: f.flat_image_url,
        ai_image_url: f.ai_image_url,
        is_jewelry: f.is_jewelry,
        is_christmas: f.is_jewelry ? false : f.is_christmas,
        is_active: f.is_active,
      },
      variants: rows,
    },
  };
}
