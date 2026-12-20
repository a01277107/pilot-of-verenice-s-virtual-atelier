import { useQuery } from "@tanstack/react-query";
import { db } from "@/lib/supabase/rest";
import { DEFAULT_HOME_HERO, HOME_HERO_KEY, parseHomeHero, resolveFeatured, type HomeHeroSetting } from "./homeHero";

export interface SiteSettings {
  christmasEnabled: boolean;
  homeHero: HomeHeroSetting;
}

export const settingsKey = ["site-settings"] as const;

async function fetchSiteSettings(): Promise<SiteSettings> {
  const { data, error } = await db.from("site_settings").select("key,value");
  if (error) throw error;
  const map = new Map((data ?? []).map((row) => [row.key, row.value]));
  const xmas = map.get("christmas_enabled");
  return {
    christmasEnabled: xmas === true || xmas === "true",
    homeHero: parseHomeHero(map.get(HOME_HERO_KEY)),
  };
}

/**
 * Ajustes globales del sitio. Una sola consulta compartida por todos los
 * componentes (antes cada componente abría su propio canal realtime).
 */
export function useSiteSettings() {
  const query = useQuery({ queryKey: settingsKey, queryFn: fetchSiteSettings, staleTime: 5 * 60_000 });
  const christmasEnabled = query.data?.christmasEnabled ?? false;
  const homeHero = query.data?.homeHero ?? DEFAULT_HOME_HERO;
  return {
    ...query,
    christmasEnabled,
    homeHero,
    /** Temporada que la tienda presenta como principal ahora mismo. */
    featured: resolveFeatured(homeHero.featured, christmasEnabled),
  };
}
