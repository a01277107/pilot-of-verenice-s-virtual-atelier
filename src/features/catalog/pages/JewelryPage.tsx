import jewelryLg from "@/assets/img/jewelry-1200.webp";
import jewelrySm from "@/assets/img/jewelry-640.webp";
import { buildWhatsAppUrl } from "@/config/site";
import { jewelryVisitMessage } from "@/features/checkout/whatsappMessage";
import { usePageMeta } from "@/lib/usePageMeta";
import { ButtonAnchor } from "@/ui/Button";
import { ProductGrid } from "../components/ProductGrid";
import { useCatalog } from "../hooks";
import { BackButton } from "@/ui/BackButton";

export default function JewelryPage() {
  usePageMeta("Joyería en oro y plata", "Piezas en oro y plata para ver en persona. Agenda una visita con Verenice.");
  const catalog = useCatalog({ kind: "jewelry" });

  return (
    <>
      <section className="bg-wine-800 text-bone-100">
        <div className="container grid items-center gap-8 pt-3 pb-12 md:grid-cols-12 md:pt-6 md:pb-16">
          <div className="md:col-span-12">
            <BackButton fallback="/" tone="bone" />
          </div>
          <div className="md:col-span-6">
            <p className="kicker text-gold-300!">Colección privada</p>
            <h1 className="mt-3 text-[2.5rem] text-bone-50 md:text-6xl">
              Joyería en oro y plata
            </h1>
            <p className="mt-4 max-w-md text-bone-100/90">
              Estas piezas no se compran en línea. Elige las que te gusten y agenda una visita: Verenice las lleva a tu
              casa para que las veas y las pruebes.
            </p>
            <ButtonAnchor variant="cream" size="lg" className="mt-8" href={buildWhatsAppUrl(jewelryVisitMessage())}>
              Agendar una visita por WhatsApp
            </ButtonAnchor>
          </div>
          <img
            src={jewelrySm}
            srcSet={`${jewelrySm} 640w, ${jewelryLg} 1200w`}
            sizes="(min-width: 768px) 45vw, 100vw"
            alt="Collares, aretes y anillo en oro sobre seda color hueso"
            width={1200}
            height={900}
            fetchPriority="high"
            decoding="async"
            className="aspect-[4/3] w-full rounded-xl object-cover md:col-span-6"
          />
        </div>
      </section>

      <section className="container pt-12 md:pt-16" aria-labelledby="piezas">
        <h2 id="piezas" className="mb-8 text-3xl md:text-4xl">
          Piezas disponibles
        </h2>
        <ProductGrid
          products={catalog.products}
          isLoading={catalog.isLoading}
          isError={catalog.isError}
          hasNextPage={catalog.hasNextPage}
          isFetchingNextPage={catalog.isFetchingNextPage}
          onLoadMore={() => catalog.fetchNextPage()}
          empty={
            <p className="font-serif text-2xl text-ink-700">
              Estamos fotografiando las piezas. Mientras tanto, pide tu visita por WhatsApp.
            </p>
          }
        />
      </section>
    </>
  );
}
