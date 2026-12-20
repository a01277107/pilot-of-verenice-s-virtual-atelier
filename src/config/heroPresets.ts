import portraitLg from "@/assets/img/home-portrait-860.webp";
import portraitSm from "@/assets/img/home-portrait-480.webp";
import type { CatalogFilter } from "@/features/catalog/api";
import type { HeroKey } from "@/features/settings/homeHero";
import { COLLECTIONS, LATEST, type CollectionDef } from "./navigation";

export interface HeroPreset {
  /** Nombre en el panel. */
  label: string;
  kicker: string;
  title: string;
  subtitle: string;
  cta: { label: string; to: string };
  image: { src: string; srcSet: string; alt: string };
  /** Piezas que se muestran justo debajo de la portada. */
  row: { title: string; filter: CatalogFilter; to: string };
  /** «festive» viste la tienda con el ambiente navideño (fondos vino y detalles dorados). */
  tone: "light" | "festive";
}

const collection = (path: string): CollectionDef => COLLECTIONS.find((c) => c.path === path)!;

function seasonImage(c: CollectionDef, alt: string) {
  return { src: c.image!.lg, srcSet: `${c.image!.sm} 400w, ${c.image!.lg} 800w`, alt };
}

const spring = collection("/primavera-verano");
const fall = collection("/otono-invierno");
const xmas = collection("/navidad");

export const HERO_PRESETS: Record<HeroKey, HeroPreset> = {
  novedades: {
    label: "Novedades",
    kicker: "Nueva colección",
    title: "Ropa elegida a mano, para tu día a día.",
    subtitle: "Pocas piezas por temporada, con buena tela y buen corte. Pides aquí y lo confirmas con Verenice por WhatsApp.",
    cta: { label: "Ver catálogo", to: LATEST.path },
    image: {
      src: portraitLg,
      srcSet: `${portraitSm} 480w, ${portraitLg} 860w`,
      alt: "Clienta sonriendo con suéter de punto color hueso y collares dorados",
    },
    row: { title: "Recién llegado", filter: LATEST.filter, to: LATEST.path },
    tone: "light",
  },
  primavera_verano: {
    label: spring.title,
    kicker: "Temporada",
    title: spring.title,
    subtitle: spring.blurb,
    cta: { label: "Ver colección", to: spring.path },
    image: seasonImage(spring, "Mujer con vestido blanco entre rosales"),
    row: { title: "Lo nuevo de la temporada", filter: spring.filter, to: spring.path },
    tone: "light",
  },
  otono_invierno: {
    label: fall.title,
    kicker: "Temporada",
    title: fall.title,
    subtitle: fall.blurb,
    cta: { label: "Ver colección", to: fall.path },
    image: seasonImage(fall, "Mujer con abrigo de punto entre hojas de otoño"),
    row: { title: "Lo nuevo de la temporada", filter: fall.filter, to: fall.path },
    tone: "light",
  },
  navidad: {
    label: xmas.title,
    kicker: "Edición Navideña",
    title: "Brilla estas fiestas",
    subtitle: xmas.blurb,
    cta: { label: "Ver Edición Navideña", to: xmas.path },
    image: seasonImage(xmas, "Aparador navideño con árbol decorado en rojo y dorado y dos maniquíes con ropa de temporada"),
    row: { title: "Para estas fiestas", filter: xmas.filter, to: xmas.path },
    tone: "festive",
  },
};
