/**
 * Portada de la tienda: qué temporada se presenta como principal y con qué
 * título, texto y foto. Se guarda en site_settings bajo la clave `home_hero`.
 * Funciones puras (sin React ni red) para poder probarlas.
 */

export const HERO_KEYS = ["novedades", "primavera_verano", "otono_invierno", "navidad"] as const;
export type HeroKey = (typeof HERO_KEYS)[number];
export type FeaturedChoice = "auto" | HeroKey;

export interface HeroOverride {
  title?: string;
  subtitle?: string;
  image_url?: string;
}

export interface HomeHeroSetting {
  featured: FeaturedChoice;
  overrides: Partial<Record<HeroKey, HeroOverride>>;
}

export const HOME_HERO_KEY = "home_hero";
export const DEFAULT_HOME_HERO: HomeHeroSetting = { featured: "auto", overrides: {} };

export const TITLE_MAX = 60;
export const SUBTITLE_MAX = 160;

const isHeroKey = (v: unknown): v is HeroKey => HERO_KEYS.includes(v as HeroKey);

function cleanText(v: unknown, max: number): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.replace(/\s+/g, " ").trim().slice(0, max);
  return t || undefined;
}

function cleanUrl(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  try {
    return new URL(v).protocol === "https:" ? v : undefined;
  } catch {
    return undefined;
  }
}

/** Acepta solo la forma esperada: lo que venga de la base de datos puede estar incompleto. */
export function parseHomeHero(raw: unknown): HomeHeroSetting {
  if (!raw || typeof raw !== "object") return DEFAULT_HOME_HERO;
  const o = raw as Record<string, unknown>;
  const featured: FeaturedChoice = o.featured === "auto" || isHeroKey(o.featured) ? o.featured : "auto";
  const overrides: HomeHeroSetting["overrides"] = {};
  if (o.overrides && typeof o.overrides === "object") {
    for (const [key, value] of Object.entries(o.overrides as Record<string, unknown>)) {
      if (!isHeroKey(key) || !value || typeof value !== "object") continue;
      const v = value as Record<string, unknown>;
      const clean: HeroOverride = {
        title: cleanText(v.title, TITLE_MAX),
        subtitle: cleanText(v.subtitle, SUBTITLE_MAX),
        image_url: cleanUrl(v.image_url),
      };
      for (const k of Object.keys(clean) as (keyof HeroOverride)[]) if (clean[k] === undefined) delete clean[k];
      if (Object.keys(clean).length) overrides[key] = clean;
    }
  }
  return { featured, overrides };
}

/**
 * Temporada que se muestra de verdad. «Automática» presenta la Edición Navideña
 * mientras esté activa y Novedades el resto del año. Si se eligió Navidad pero
 * la sección está oculta, se cae a Novedades para no anunciar algo invisible.
 */
export function resolveFeatured(choice: FeaturedChoice, christmasEnabled: boolean): HeroKey {
  if (choice === "auto") return christmasEnabled ? "navidad" : "novedades";
  if (choice === "navidad" && !christmasEnabled) return "novedades";
  return choice;
}

/** Imágenes de una URL subida por el panel: miniatura para el celular, grande para escritorio. */
export function heroImageSet(url: string): { src: string; srcSet: string } {
  const thumb = url.replace(/\/full\.(webp|jpg)(\?.*)?$/, "/thumb.$1$2");
  return thumb === url ? { src: url, srcSet: "" } : { src: url, srcSet: `${thumb} 640w, ${url} 1600w` };
}
