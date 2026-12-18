import { ChevronLeft } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { COLLECTIONS } from "@/config/navigation";
import { buildWhatsAppUrl } from "@/config/site";
import { useCart } from "@/features/cart/cartContext";
import { jewelryVisitMessage, productQuestionMessage } from "@/features/checkout/whatsappMessage";
import { cx } from "@/lib/cx";
import { formatPrice } from "@/lib/format";
import { thumbUrlFor } from "@/lib/images/paths";
import { usePageMeta } from "@/lib/usePageMeta";
import { Button, ButtonAnchor, TextLink } from "@/ui/Button";
import { Picture } from "@/ui/Picture";
import type { ProductVariant } from "@/types/shop";
import type { ProductSummary, ProductWithVariants } from "../api";
import { useProduct } from "../hooks";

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

function OptionButtons({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; available: boolean }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <fieldset className="mt-7">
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

function useVariantPicker(variants: ProductVariant[]) {
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");

  const sizes = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const v of variants) map.set(v.size, (map.get(v.size) ?? false) || v.stock > 0);
    return [...map].map(([value, available]) => ({ value, available }));
  }, [variants]);

  // Con una sola opción disponible se elige sola (p. ej. talla «Única»).
  const onlySize = sizes.filter((s) => s.available).length === 1 ? sizes.find((s) => s.available)!.value : "";
  const effectiveSize = size || onlySize;

  const colors = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const v of variants) {
      if (effectiveSize && v.size !== effectiveSize) continue;
      map.set(v.color, (map.get(v.color) ?? false) || v.stock > 0);
    }
    return [...map].map(([value, available]) => ({ value, available }));
  }, [variants, effectiveSize]);

  const onlyColor = colors.filter((c) => c.available).length === 1 ? colors.find((c) => c.available)!.value : "";
  const effectiveColor = colors.some((c) => c.value === color && c.available) ? color : onlyColor;
  const selected = variants.find((v) => v.size === effectiveSize && v.color === effectiveColor && v.stock > 0) ?? null;

  return {
    sizes,
    colors,
    size: effectiveSize,
    color: effectiveColor,
    selected,
    soldOut: sizes.every((s) => !s.available),
    pickSize: (s: string) => {
      setSize(s);
      setColor("");
    },
    pickColor: setColor,
  };
}

function PurchasePanel({ product }: { product: ProductWithVariants }) {
  const { dispatch } = useCart();
  const navigate = useNavigate();
  const picker = useVariantPicker(product.variants);
  const image = product.ai_image_url || product.flat_image_url;

  const add = () => {
    if (!picker.selected) {
      toast.error(picker.size ? "Elige un color" : "Elige tu talla");
      return;
    }
    dispatch({
      type: "add",
      max: picker.selected.stock,
      item: {
        variant_id: picker.selected.id,
        product_id: product.id,
        product_title: product.title,
        size: picker.selected.size,
        color: picker.selected.color,
        price: product.price,
        quantity: 1,
        image: thumbUrlFor(image),
      },
    });
    toast.success("Agregado a tu bolsa", {
      description: `${product.title} · ${picker.selected.size} · ${picker.selected.color}`,
      action: { label: "Ver bolsa", onClick: () => navigate("/carrito") },
    });
  };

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
      {picker.sizes.length > 0 && (
        <OptionButtons label="Talla" options={picker.sizes} value={picker.size} onChange={picker.pickSize} />
      )}
      {picker.colors.length > 0 && (
        <OptionButtons label="Color" options={picker.colors} value={picker.color} onChange={picker.pickColor} />
      )}
      {picker.selected && picker.selected.stock <= 3 && (
        <p className="mt-4 text-sm text-gold-700">
          {picker.selected.stock === 1 ? "Queda 1 pieza" : `Quedan ${picker.selected.stock} piezas`} en esta talla y color.
        </p>
      )}

      {/* En el celular la acción queda fija abajo, siempre a la mano. */}
      <div className="sticky bottom-0 z-20 -mx-5 mt-8 border-t border-line bg-bone-100/95 px-5 py-3 backdrop-blur-sm md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        <Button size="lg" block onClick={add}>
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
