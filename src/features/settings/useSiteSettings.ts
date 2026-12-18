import { useQuery } from "@tanstack/react-query";
import { db } from "@/lib/supabase/rest";

export interface SiteSettings {
  christmasEnabled: boolean;
}

export const settingsKey = ["site-settings"] as const;

async function fetchSiteSettings(): Promise<SiteSettings> {
  const { data, error } = await db.from("site_settings").select("key,value");
  if (error) throw error;
  const map = new Map((data ?? []).map((row) => [row.key, row.value]));
  const xmas = map.get("christmas_enabled");
  return { christmasEnabled: xmas === true || xmas === "true" };
}

/**
 * Ajustes globales del sitio. Una sola consulta compartida por todos los
 * componentes (antes cada componente abría su propio canal realtime).
 */
export function useSiteSettings() {
  const query = useQuery({ queryKey: settingsKey, queryFn: fetchSiteSettings, staleTime: 5 * 60_000 });
  return {
    ...query,
    christmasEnabled: query.data?.christmasEnabled ?? false,
  };
}
