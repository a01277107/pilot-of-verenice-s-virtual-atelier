import springSm from "@/assets/img/season-spring-400.webp";
import springLg from "@/assets/img/season-spring-800.webp";
import fallSm from "@/assets/img/season-fall-400.webp";
import fallLg from "@/assets/img/season-fall-800.webp";
import xmasSm from "@/assets/img/season-christmas-400.webp";
import xmasLg from "@/assets/img/season-christmas-800.webp";
import type { CatalogFilter } from "@/features/catalog/api";
import type { ProductCategory } from "@/types/shop";

export interface CollectionDef {
  path: string;
  title: string;
  /** Frase corta para la lista de colecciones y el encabezado. */
  blurb: string;
  filter: CatalogFilter;
  categories: ProductCategory[];
  image?: { sm: string; lg: string };
  christmasOnly?: boolean;
}

export const COLLECTIONS: CollectionDef[] = [
  {
    path: "/primavera-verano",
    title: "Primavera / Verano",
    blurb: "Telas ligeras, colores frescos y vestidos para los días largos.",
    filter: { kind: "season", season: "primavera_verano" },
    categories: ["blusas", "vestidos", "sets", "pantalones", "shorts"],
    image: { sm: springSm, lg: springLg },
  },
  {
    path: "/otono-invierno",
    title: "Otoño / Invierno",
    blurb: "Tejidos, capas y abrigo con buen corte para el frío.",
    filter: { kind: "season", season: "otono_invierno" },
    categories: ["sueter", "chamarras", "blusas", "pantalones", "vestidos", "sets", "pants"],
    image: { sm: fallSm, lg: fallLg },
  },
  {
    path: "/navidad",
    title: "Edición Navideña",
    blurb: "Piezas con brillo para cenas, posadas y regalos.",
    filter: { kind: "christmas" },
    categories: [],
    image: { sm: xmasSm, lg: xmasLg },
    christmasOnly: true,
  },
];

export const LATEST: CollectionDef = {
  path: "/novedades",
  title: "Recién llegado",
  blurb: "Lo último que eligió Verenice, de todas las temporadas.",
  filter: { kind: "latest" },
  categories: [],
};

export interface NavItem {
  to: string;
  label: string;
}

export function mainNav(christmasEnabled: boolean): NavItem[] {
  return [
    { to: LATEST.path, label: "Novedades" },
    ...COLLECTIONS.filter((c) => !c.christmasOnly || christmasEnabled).map((c) => ({
      to: c.path,
      label: c.christmasOnly ? "Navidad" : c.title,
    })),
    { to: "/joyeria", label: "Joyería" },
  ];
}
