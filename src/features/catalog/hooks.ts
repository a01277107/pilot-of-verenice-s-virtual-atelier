import { useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useCallback } from "react";
import type { ProductCategory } from "@/types/shop";
import {
  catalogKeys,
  fetchCatalogPage,
  fetchProduct,
  type CatalogFilter,
  type CatalogPage,
  type ProductSummary,
} from "./api";

export function useCatalog(filter: CatalogFilter, category: ProductCategory | null = null, pageSize?: number) {
  const query = useInfiniteQuery({
    queryKey: [...catalogKeys.list(filter, category), pageSize ?? "default"],
    queryFn: ({ pageParam }) => fetchCatalogPage(filter, category, pageParam, pageSize),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextPage,
  });
  const products = query.data?.pages.flatMap((p) => p.items) ?? [];
  return { ...query, products };
}

/** Busca un producto en las listas ya descargadas para pintar algo al instante. */
function findInLists(queryClient: ReturnType<typeof useQueryClient>, id: string): ProductSummary | undefined {
  const lists = queryClient.getQueriesData<InfiniteData<CatalogPage>>({ queryKey: [...catalogKeys.all, "list"] });
  for (const [, data] of lists) {
    for (const page of data?.pages ?? []) {
      const hit = page.items.find((p) => p.id === id);
      if (hit) return hit;
    }
  }
  return undefined;
}

export function useProduct(id: string | undefined) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: catalogKeys.detail(id ?? ""),
    queryFn: () => fetchProduct(id!),
    enabled: Boolean(id),
  });
  const preview = id && !query.data ? findInLists(queryClient, id) : undefined;
  return { ...query, preview };
}

/** Precarga el detalle al tocar/pasar sobre una tarjeta para que abra sin espera. */
export function usePrefetchProduct() {
  const queryClient = useQueryClient();
  return useCallback(
    (id: string) => {
      queryClient.prefetchQuery({ queryKey: catalogKeys.detail(id), queryFn: () => fetchProduct(id) });
    },
    [queryClient],
  );
}
