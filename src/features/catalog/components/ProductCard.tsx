import { Link } from "react-router";
import { formatPrice } from "@/lib/format";
import { thumbUrlFor } from "@/lib/images/paths";
import { Picture } from "@/ui/Picture";
import type { ProductSummary } from "../api";
import { usePrefetchProduct } from "../hooks";

interface ProductCardProps {
  product: ProductSummary;
  /** Las primeras tarjetas visibles se cargan sin esperar. */
  priority?: boolean;
}

export function ProductCard({ product, priority }: ProductCardProps) {
  const prefetch = usePrefetchProduct();
  const image = thumbUrlFor(product.ai_image_url || product.flat_image_url);
  const warm = () => prefetch(product.id);

  return (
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
        className="transition-transform duration-700 ease-out group-hover:scale-[1.03]"
      />
      <h3 className="mt-3 line-clamp-2 font-serif text-[1.0625rem] leading-snug text-ink-900 group-hover:text-wine-700">
        {product.title}
      </h3>
      <p className="tabular mt-1 text-[0.9375rem] text-ink-700">
        {product.is_jewelry ? (product.category === "joyeria_oro" ? "Oro" : "Plata") : formatPrice(product.price)}
      </p>
    </Link>
  );
}
