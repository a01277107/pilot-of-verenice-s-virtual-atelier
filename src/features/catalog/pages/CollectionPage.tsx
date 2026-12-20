import { Navigate, useSearchParams } from "react-router";
import type { CollectionDef } from "@/config/navigation";
import { useSiteSettings } from "@/features/settings/useSiteSettings";
import { usePageMeta } from "@/lib/usePageMeta";
import { TextLink } from "@/ui/Button";
import { CATEGORY_LABELS, type ProductCategory } from "@/types/shop";
import { CategoryTabs } from "../components/CategoryTabs";
import { ProductGrid } from "../components/ProductGrid";
import { useCatalog } from "../hooks";
import { BackButton } from "@/ui/BackButton";

export default function CollectionPage({ collection }: { collection: CollectionDef }) {
  const [params, setParams] = useSearchParams();
  const raw = params.get("c");
  const category = raw && collection.categories.includes(raw as ProductCategory) ? (raw as ProductCategory) : null;
  const { christmasEnabled, isLoading: settingsLoading } = useSiteSettings();
  const catalog = useCatalog(collection.filter, category);

  usePageMeta(category ? `${CATEGORY_LABELS[category]} · ${collection.title}` : collection.title, collection.blurb);

  if (collection.christmasOnly && !settingsLoading && !christmasEnabled) return <Navigate to="/" replace />;

  const setCategory = (c: ProductCategory | null) =>
    setParams(c ? { c } : {}, { replace: true, preventScrollReset: true });

  return (
    <div className="container pt-3 md:pt-6">
      <BackButton fallback="/" />
      <header className="mt-3 mb-8 max-w-2xl md:mt-5 md:mb-10">
        <p className="kicker">Colección</p>
        <h1 className="mt-3 text-[2.5rem] text-wine-700 md:text-6xl">{collection.title}</h1>
        <p className="mt-3 text-lg text-ink-700">{collection.blurb}</p>
      </header>

      <CategoryTabs categories={collection.categories} value={category} onChange={setCategory} />

      <ProductGrid
        products={catalog.products}
        isLoading={catalog.isLoading}
        isError={catalog.isError}
        hasNextPage={catalog.hasNextPage}
        isFetchingNextPage={catalog.isFetchingNextPage}
        onLoadMore={() => catalog.fetchNextPage()}
        empty={
          <>
            <p className="font-serif text-2xl text-ink-700">
              {category ? `Por ahora no hay ${CATEGORY_LABELS[category].toLowerCase()} aquí.` : "Pronto llegan piezas nuevas."}
            </p>
            <p className="mt-3">
              {category ? (
                <button type="button" onClick={() => setCategory(null)} className="text-wine-700 underline underline-offset-4">
                  Ver toda la colección
                </button>
              ) : (
                <TextLink to="/novedades">Ver lo más reciente</TextLink>
              )}
            </p>
          </>
        }
      />
    </div>
  );
}
