import { useMemo, useState } from "react";
import type { ProductVariant } from "@/types/shop";

/** Talla y color elegidos, con autoselección cuando solo queda una opción disponible. */
export function useVariantPicker(variants: ProductVariant[]) {
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");

  const sizes = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const v of variants) map.set(v.size, (map.get(v.size) ?? false) || v.stock > 0);
    return [...map].map(([value, available]) => ({ value, available }));
  }, [variants]);

  // Con una sola opción disponible se elige sola (p. ej. talla «Única»).
  const onlySize = sizes.filter((s) => s.available).length === 1 ? sizes.find((s) => s.available)!.value : "";
  const effectiveSize = size || onlySize;

  const colors = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const v of variants) {
      if (effectiveSize && v.size !== effectiveSize) continue;
      map.set(v.color, (map.get(v.color) ?? false) || v.stock > 0);
    }
    return [...map].map(([value, available]) => ({ value, available }));
  }, [variants, effectiveSize]);

  const onlyColor = colors.filter((c) => c.available).length === 1 ? colors.find((c) => c.available)!.value : "";
  const effectiveColor = colors.some((c) => c.value === color && c.available) ? color : onlyColor;
  const selected = variants.find((v) => v.size === effectiveSize && v.color === effectiveColor && v.stock > 0) ?? null;

  return {
    sizes,
    colors,
    size: effectiveSize,
    color: effectiveColor,
    selected,
    soldOut: sizes.every((s) => !s.available),
    pickSize: (s: string) => {
      setSize(s);
      setColor("");
    },
    pickColor: setColor,
  };
}

export type VariantPicker = ReturnType<typeof useVariantPicker>;
