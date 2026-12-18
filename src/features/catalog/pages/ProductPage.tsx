import { ChevronLeft } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { COLLECTIONS } from "@/config/navigation";
import { buildWhatsAppUrl } from "@/config/site";
import { jewelryVisitMessage, productQuestionMessage } from "@/features/checkout/whatsappMessage";
import { cx } from "@/lib/cx";
import { formatPrice } from "@/lib/format";
import { usePageMeta } from "@/lib/usePageMeta";
import { Button, ButtonAnchor, TextLink } from "@/ui/Button";
import { Picture } from "@/ui/Picture";
import type { ProductSummary, ProductWithVariants } from "../api";
import { VariantOptions } from "../components/VariantOptions";
import { useProduct } from "../hooks";
import { useAddToCart } from "../useAddToCart";
import { useVariantPicker } from "../useVariantPicker";

function collectionFor(p: ProductSummary) {
  if (p.is_jewelry) return { path: "/joyeria", title: "Joyería" };
  if (p.is_christmas) return { path: "/navidad", title: "Edición Navideña" };
  return COLLECTIONS.find((c) => c.filter.kind === "season" && c.filter.season === p.season) ?? null;
}

function Gallery({ images, title }: { images: string[]; title: string }) {
  const [index, setIndex] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);

  if (images.length <= 1) return <Picture src={images[0]} alt={title} priority />;

  return (
    <div>
      <div
        ref={scroller}
        className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto"
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {images.map((src, i) => (
          <div key={src} className="w-full shrink-0 snap-center">
            <Picture src={src} alt={`${title}, foto ${i + 1}`} priority={i === 0} />
          </div>
        ))}
      </div>
      <div className="mt-3 flex justify-center gap-2">
        {images.map((src, i) => (
          <button
            key={src}
            type="button"
            aria-label={`Ver foto ${i + 1}`}
            aria-current={i === index}
            onClick={() => scroller.current?.scrollTo({ left: i * scroller.current.clientWidth, behavior: "smooth" })}
            className={cx("h-1.5 rounded-full transition-all", i === index ? "w-6 bg-wine-700" : "w-1.5 bg-ink-300")}
          />
        ))}
      </div>
    </div>
  );
}

function PurchasePanel({ product }: { product: ProductWithVariants }) {
  const picker = useVariantPicker(product.variants);
  const addToCart = useAddToCart();

  if (picker.soldOut) {
    return (
      <div className="mt-8 border-t border-line pt-6">
        <p className="font-serif text-xl text-ink-700">Esta pieza se agotó.</p>
        <p className="mt-2 text-ink-500">Pregunta por WhatsApp si volverá a llegar o por algo parecido.</p>
      </div>
    );
  }

  return (
    <>
      <VariantOptions picker={picker} />

      {/* En el celular la acción queda fija abajo, siempre a la mano. */}
      <div className="sticky bottom-0 z-20 -mx-5 mt-8 border-t border-line bg-bone-100/95 px-5 py-3 backdrop-blur-sm md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        <Button size="lg" block onClick={() => addToCart(product, picker)}>
          Agregar a la bolsa · <span className="tabular">{formatPrice(product.price)}</span>
        </Button>
      </div>
    </>
  );
}

export default function ProductPage() {
  const { id } = useParams();
  const { data: product, preview, isLoading, isError } = useProduct(id);
  const shown: ProductSummary | null | undefined = product ?? preview;
  usePageMeta(shown?.title ?? (isLoading ? null : "Pieza no encontrada"), product?.description ?? undefined);

  if (!shown) {
    if (isLoading) return <div className="container min-h-[70vh] pt-10" aria-busy="true" />;
    return (
      <div className="container py-24 text-center">
        <h1 className="text-4xl text-wine-700">{isError ? "No pudimos cargar esta pieza" : "Esta pieza ya no está disponible"}</h1>
        <p className="mt-4 text-ink-500">Puede que se haya agotado o que el enlace esté incompleto.</p>
        <TextLink to="/novedades" className="mt-6 inline-block">
          Ver lo más reciente
        </TextLink>
      </div>
    );
  }

  const images = [product?.ai_image_url ?? shown.ai_image_url, product?.flat_image_url ?? shown.flat_image_url].filter(
    (u): u is string => Boolean(u),
  );
  const collection = collectionFor(shown);
  const pageUrl = typeof window !== "undefined" ? window.location.href : "";

  return (
    <div className="container pt-4 md:pt-10">
      {collection && (
        <Link to={collection.path} className="mb-4 inline-flex items-center gap-1 text-sm text-ink-500 hover:text-wine-700">
          <ChevronLeft className="size-4" /> {collection.title}
        </Link>
      )}

      <div className="grid gap-8 md:grid-cols-12 md:gap-12">
        <div className="-mx-5 md:col-span-7 md:mx-0">
          <Gallery images={images} title={shown.title} />
        </div>

        <div className="md:col-span-5">
          <div className="md:sticky md:top-24">
            <h1 className="text-[2rem] leading-tight text-ink-900 md:text-[2.75rem]">{shown.title}</h1>
            {shown.is_jewelry ? (
              <p className="kicker mt-3">{shown.category === "joyeria_oro" ? "Oro" : "Plata"} · Pieza para ver en persona</p>
            ) : (
              <p className="tabular mt-3 text-xl text-ink-900">{formatPrice(shown.price)}</p>
            )}

            {product?.description && (
              <p className="mt-6 whitespace-pre-line text-ink-700">{product.description}</p>
            )}

            {shown.is_jewelry ? (
              <ButtonAnchor size="lg" block className="mt-8" href={buildWhatsAppUrl(jewelryVisitMessage(shown.title))}>
                Agendar visita para verla
              </ButtonAnchor>
            ) : product ? (
              <PurchasePanel product={product} />
            ) : (
              <div className="mt-8 h-40 animate-pulse rounded-xl bg-bone-200" aria-busy="true" />
            )}

            {!shown.is_jewelry && (
              <p className="mt-6 text-sm text-ink-500">
                ¿Dudas con la talla o la tela?{" "}
                <a
                  href={buildWhatsAppUrl(productQuestionMessage(shown.title, pageUrl))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-wine-700 underline underline-offset-4"
                >
                  Pregúntale a Verenice
                </a>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
