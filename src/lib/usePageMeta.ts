import { useEffect } from "react";
import { SITE } from "@/config/site";

/** Título y descripción por página (pestaña del navegador y vista previa). */
export function usePageMeta(title: string | null | undefined, description?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${SITE.name}` : `${SITE.name} ${SITE.tagline} · Moda y joyería`;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (meta) meta.content = description ?? SITE.description;
  }, [title, description]);
}
