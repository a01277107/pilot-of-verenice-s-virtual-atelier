import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const useChristmasEnabled = () => {
  const [enabled, setEnabled] = useState<boolean>(true);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    const { data } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "christmas_enabled")
      .maybeSingle();
    setEnabled(data?.value === true || data?.value === "true");
    setLoading(false);
  };

  useEffect(() => {
    refresh();
    const channel = supabase.channel(`site_settings_christmas_${Math.random().toString(36).slice(2)}`);
    channel
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "site_settings", filter: "key=eq.christmas_enabled" },
        () => refresh(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const setChristmasEnabled = async (value: boolean) => {
    setEnabled(value);
    await supabase
      .from("site_settings")
      .upsert({ key: "christmas_enabled", value: value as unknown as never });
  };

  return { enabled, loading, setChristmasEnabled, refresh };
};
