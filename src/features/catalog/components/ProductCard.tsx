import { Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { formatPrice } from "@/lib/format";
import { thumbUrlFor } from "@/lib/images/paths";
import { Picture } from "@/ui/Picture";
import type { ProductSummary } from "../api";
import { usePrefetchProduct } from "../hooks";
import { QuickAddSheet } from "./QuickAddSheet";

interface ProductCardProps {
  product: ProductSummary;
  /** Las primeras tarjetas visibles se cargan sin esperar. */
  priority?: boolean;
  /** Muestra el botón «+» para agregar a la bolsa sin abrir la ficha. */
  quickAdd?: boolean;
}

export function ProductCard({ product, priority, quickAdd }: ProductCardProps) {
  const prefetch = usePrefetchProduct();
  const [sheetOpen, setSheetOpen] = useState(false);
  const image = thumbUrlFor(product.ai_image_url || product.flat_image_url);
  const warm = () => prefetch(product.id);
  const canQuickAdd = quickAdd && !product.is_jewelry;

  return (
    <div className="relative">
      <Link
        to={`/producto/${product.id}`}
        onPointerEnter={warm}
        onTouchStart={warm}
        onFocus={warm}
        className="group block"
      >
        <Picture
          src={image}
          alt={product.title}
          priority={priority}
          sizes="(min-width: 1024px) 22vw, (min-width: 768px) 30vw, 46vw"
          frameClassName="rounded-xl"
          className="transition-transform duration-700 ease-out group-hover:scale-[1.03]"
        />
        <h3 className="mt-3 line-clamp-2 font-serif text-[1.0625rem] leading-snug text-ink-900 group-hover:text-wine-700">
          {product.title}
        </h3>
        <p className="tabular mt-1 text-[0.9375rem] font-medium text-ink-900">
          {product.is_jewelry ? (product.category === "joyeria_oro" ? "Oro" : "Plata") : formatPrice(product.price)}
        </p>
      </Link>

      {canQuickAdd && (
        <>
          {/* Capa del tamaño de la foto para colocar el «+» en su esquina, fuera del enlace. */}
          <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[4/5]">
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              onPointerEnter={warm}
              onTouchStart={warm}
              aria-label={`Agregar ${product.title} a la bolsa`}
              className="pointer-events-auto absolute right-2 bottom-2 grid size-10 place-items-center rounded-lg bg-bone-50/95 text-wine-700 shadow-sm transition-colors hover:bg-wine-700 hover:text-bone-50"
            >
              <Plus className="size-5" strokeWidth={1.75} />
            </button>
          </div>
          <QuickAddSheet summary={product} open={sheetOpen} onClose={() => setSheetOpen(false)} />
        </>
      )}
    </div>
  );
}
