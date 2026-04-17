export type Season = "primavera_verano" | "otono_invierno" | "navidad";

export type ProductCategory =
  | "blusas" | "pantalones" | "shorts" | "sets" | "vestidos"
  | "sueter" | "pants" | "chamarras" | "sudaderas"
  | "joyeria_oro" | "joyeria_plata";

export interface ProductVariant {
  id: string;
  product_id: string;
  size: string;
  color: string;
  stock: number;
}

export interface Product {
  id: string;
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
  variants?: ProductVariant[];
}

export interface CartItem {
  variant_id: string;
  product_id: string;
  product_title: string;
  size: string;
  color: string;
  price: number;
  quantity: number;
  image: string | null;
}

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  blusas: "Blusas",
  pantalones: "Pantalones",
  shorts: "Shorts",
  sets: "Sets",
  vestidos: "Vestidos",
  sueter: "Suéter",
  pants: "Pants",
  chamarras: "Chamarras",
  sudaderas: "Sudaderas",
  joyeria_oro: "Joyería Oro",
  joyeria_plata: "Joyería Plata",
};

export const SEASON_LABELS: Record<Season, string> = {
  primavera_verano: "Primavera / Verano",
  otono_invierno: "Otoño / Invierno",
  navidad: "Colección Navideña",
};

export const SPRING_SUMMER_CATS: ProductCategory[] = [
  "blusas", "pantalones", "shorts", "sets", "vestidos",
];
export const FALL_WINTER_CATS: ProductCategory[] = [
  "blusas", "pantalones", "sueter", "sets", "vestidos",
  "pants", "chamarras", "sudaderas",
];
