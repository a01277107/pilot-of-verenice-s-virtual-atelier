import { useMutation, useQueryClient } from "@tanstack/react-query";
import { settingsKey, type SiteSettings } from "@/features/settings/useSiteSettings";
import { supabase } from "@/lib/supabase/client";

/** Activa o desactiva la sección Navidad (requiere sesión de admin). */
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
      if (previous) queryClient.setQueryData<SiteSettings>(settingsKey, { ...previous, christmasEnabled: enabled });
      return { previous };
    },
    onError: (_err, _enabled, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(settingsKey, ctx.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: settingsKey }),
  });
}
