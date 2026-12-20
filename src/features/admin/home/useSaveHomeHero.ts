import { useMutation, useQueryClient } from "@tanstack/react-query";
import { HOME_HERO_KEY, parseHomeHero, type HomeHeroSetting } from "@/features/settings/homeHero";
import { settingsKey, type SiteSettings } from "@/features/settings/useSiteSettings";
import { supabase } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database.types";

/** Guarda la temporada principal y las portadas personalizadas (requiere sesión de admin). */
export function useSaveHomeHero() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (value: HomeHeroSetting) => {
      // Se guarda ya limpio: lo mismo que leerá la tienda.
      const clean = parseHomeHero(value);
      const { error } = await supabase.from("site_settings").upsert({ key: HOME_HERO_KEY, value: clean as unknown as Json });
      if (error) throw error;
      return clean;
    },
    onSuccess: (clean) => {
      const previous = queryClient.getQueryData<SiteSettings>(settingsKey);
      if (previous) queryClient.setQueryData<SiteSettings>(settingsKey, { ...previous, homeHero: clean });
      queryClient.invalidateQueries({ queryKey: settingsKey });
    },
  });
}
