import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase/client";

export interface SiteSettings {
  christmasEnabled: boolean;
}

const settingsKey = ["site-settings"] as const;

async function fetchSiteSettings(): Promise<SiteSettings> {
  const { data, error } = await supabase.from("site_settings").select("key,value");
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

export function useSetChristmasEnabled() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (enabled: boolean) => {
      const { error } = await supabase.from("site_settings").upsert({ key: "christmas_enabled", value: enabled });
      if (error) throw error;
    },
    onMutate: async (enabled) => {
      await queryClient.cancelQueries({ queryKey: settingsKey });
      const previous = queryClient.getQueryData<SiteSettings>(settingsKey);
      queryClient.setQueryData<SiteSettings>(settingsKey, { ...previous, christmasEnabled: enabled });
      return { previous };
    },
    onError: (_err, _enabled, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(settingsKey, ctx.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: settingsKey }),
  });
}
