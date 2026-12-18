import { cx } from "@/lib/cx";
import type { VariantPicker } from "../useVariantPicker";

function OptionButtons({
  label,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  options: { value: string; available: boolean }[];
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  return (
    <fieldset className={className}>
      <legend className="text-sm font-medium text-ink-900">
        {label}
        {value && <span className="ml-2 font-normal text-ink-500">{value}</span>}
      </legend>
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            disabled={!o.available}
            onClick={() => onChange(o.value)}
            className={cx(
              "min-h-11 min-w-12 rounded-lg border px-4 text-[0.9375rem] transition-colors",
              value === o.value
                ? "border-wine-700 bg-wine-700 text-bone-50"
                : "border-line bg-bone-50 text-ink-900 hover:border-wine-600",
              !o.available && "cursor-not-allowed border-dashed text-ink-300 line-through hover:border-line",
            )}
          >
            {o.value}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Botones de talla y color, más el aviso de pocas piezas. */
export function VariantOptions({ picker, spacing = "mt-7" }: { picker: VariantPicker; spacing?: string }) {
  return (
    <>
      {picker.sizes.length > 0 && (
        <OptionButtons className={spacing} label="Talla" options={picker.sizes} value={picker.size} onChange={picker.pickSize} />
      )}
      {picker.colors.length > 0 && (
        <OptionButtons className={spacing} label="Color" options={picker.colors} value={picker.color} onChange={picker.pickColor} />
      )}
      {picker.selected && picker.selected.stock <= 3 && (
        <p className="mt-4 text-sm text-gold-700">
          {picker.selected.stock === 1 ? "Queda 1 pieza" : `Quedan ${picker.selected.stock} piezas`} en esta talla y color.
        </p>
      )}
    </>
  );
}
