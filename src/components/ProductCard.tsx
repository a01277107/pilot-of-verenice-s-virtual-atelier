import { Link } from "react-router";
import { thumbUrlFor } from "@/lib/images/paths";
import type { ProductSummary } from "@/features/catalog/api";

interface Props { product: ProductSummary; }

export const ProductCard = ({ product }: Props) => {
  const image = thumbUrlFor(product.ai_image_url || product.flat_image_url);
  return (
    <Link
      to={`/producto/${product.id}`}
      className="group block animate-fade-in"
    >
      <div className="relative aspect-[3/4] overflow-hidden bg-secondary/40 mb-3">
        {image ? (
          <img
            src={image}
            alt={product.title}
            loading="lazy"
            className="h-full w-full object-cover transition-smooth group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground text-sm">
            Sin imagen
          </div>
        )}
        {product.is_christmas && (
          <span className="absolute top-3 left-3 bg-primary text-primary-foreground text-[10px] uppercase tracking-widest px-2 py-1">
            Navidad
          </span>
        )}
      </div>
      <h3 className="font-serif text-base text-foreground group-hover:text-primary transition-smooth">
        {product.title}
      </h3>
      <p className="text-sm text-muted-foreground mt-1">
        ${product.price.toLocaleString("es-MX")} MXN
      </p>
    </Link>
  );
};
