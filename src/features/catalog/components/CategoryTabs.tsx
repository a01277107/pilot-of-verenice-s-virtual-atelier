import { cx } from "@/lib/cx";
import { CATEGORY_LABELS, type ProductCategory } from "@/types/shop";

interface CategoryTabsProps {
  categories: ProductCategory[];
  value: ProductCategory | null;
  onChange: (value: ProductCategory | null) => void;
}

/** Filtro por tipo de prenda. Fila desplazable en el celular, fija bajo el encabezado. */
export function CategoryTabs({ categories, value, onChange }: CategoryTabsProps) {
  if (categories.length === 0) return null;
  const options: { key: ProductCategory | null; label: string }[] = [
    { key: null, label: "Todo" },
    ...categories.map((c) => ({ key: c, label: CATEGORY_LABELS[c] })),
  ];

  return (
    <div className="sticky top-16 z-30 -mx-5 mb-8 border-b border-line bg-bone-100/95 backdrop-blur-sm md:mx-0">
      <div className="scrollbar-none flex gap-6 overflow-x-auto px-5 md:px-0" role="toolbar" aria-label="Filtrar por tipo de prenda">
        {options.map((o) => {
          const active = o.key === value;
          return (
            <button
              key={o.label}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(o.key)}
              className={cx(
                "relative shrink-0 py-3.5 text-[0.9375rem] transition-colors",
                active ? "text-wine-700" : "text-ink-500 hover:text-ink-900",
              )}
            >
              {o.label}
              {active && <span className="absolute inset-x-0 -bottom-px h-0.5 bg-gold-500" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
