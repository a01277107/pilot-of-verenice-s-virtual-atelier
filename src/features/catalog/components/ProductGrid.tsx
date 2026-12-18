import type { ReactNode } from "react";
import { Button } from "@/ui/Button";
import type { ProductSummary } from "../api";
import { ProductCard } from "./ProductCard";

const GRID = "grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-7";

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className={GRID} aria-busy="true" aria-label="Cargando piezas">
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <div className="aspect-[4/5] animate-pulse rounded-xl bg-bone-200" />
          <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-bone-200" />
          <div className="mt-2 h-4 w-1/3 animate-pulse rounded bg-bone-200" />
        </div>
      ))}
    </div>
  );
}

interface ProductGridProps {
  products: ProductSummary[];
  isLoading: boolean;
  isError?: boolean;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
  empty: ReactNode;
}

export function ProductGrid({
  products,
  isLoading,
  isError,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  empty,
}: ProductGridProps) {
  if (isLoading) return <ProductGridSkeleton />;
  if (isError)
    return (
      <p className="py-16 text-center text-ink-500">
        No pudimos cargar las piezas. Revisa tu conexión y vuelve a intentar.
      </p>
    );
  if (products.length === 0) return <div className="py-16 text-center">{empty}</div>;

  return (
    <>
      <div className={GRID}>
        {products.map((p, i) => (
          <ProductCard key={p.id} product={p} priority={i < 4} quickAdd />
        ))}
      </div>
      {hasNextPage && (
        <div className="mt-12 flex justify-center">
          <Button variant="secondary" onClick={onLoadMore} disabled={isFetchingNextPage}>
            {isFetchingNextPage ? "Cargando…" : "Ver más piezas"}
          </Button>
        </div>
      )}
    </>
  );
}
