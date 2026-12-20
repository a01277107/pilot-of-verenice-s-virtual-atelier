import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { formatPrice } from "@/lib/format";
import { thumbUrlFor } from "@/lib/images/paths";
import { Button } from "@/ui/Button";
import { Picture } from "@/ui/Picture";
import type { ProductSummary, ProductWithVariants } from "../api";
import { useProduct } from "../hooks";
import { useAddToCart } from "../useAddToCart";
import { useVariantPicker } from "../useVariantPicker";
import { VariantOptions } from "./VariantOptions";

function QuickAddForm({ product, onDone }: { product: ProductWithVariants; onDone: () => void }) {
  const picker = useVariantPicker(product.variants);
  const addToCart = useAddToCart();

  if (picker.soldOut) {
    return <p className="mt-6 font-serif text-xl text-ink-700">Esta pieza se agotó.</p>;
  }
  return (
    <>
      <VariantOptions picker={picker} spacing="mt-5" />
      <Button size="lg" block className="mt-6" onClick={() => addToCart(product, picker) && onDone()}>
        Agregar a la bolsa
      </Button>
    </>
  );
}

interface QuickAddSheetProps {
  summary: ProductSummary;
  open: boolean;
  onClose: () => void;
}

/** Hoja inferior para elegir talla y color sin salir de la lista. */
export function QuickAddSheet({ summary, open, onClose }: QuickAddSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const { data: product, isError } = useProduct(open ? summary.id : undefined);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={`qa-${summary.id}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="mt-auto mb-0 w-full max-w-none rounded-t-2xl bg-bone-50 p-0 text-ink-900 backdrop:bg-ink-900/40 sm:m-auto sm:w-[min(28rem,calc(100%-2rem))] sm:rounded-xl"
    >
      {open && (
        <div className="px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="flex items-start gap-4">
            <Picture
              src={thumbUrlFor(summary.ai_image_url || summary.flat_image_url)}
              alt=""
              frameClassName="w-16 shrink-0 rounded-lg"
            />
            <div className="min-w-0 flex-1">
              <h2 id={`qa-${summary.id}`} className="font-serif text-xl leading-snug text-ink-900">
                {summary.title}
              </h2>
              <p className="tabular mt-1 text-ink-700">{formatPrice(summary.price)}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="-mt-1 -mr-2 grid size-10 shrink-0 place-items-center rounded-lg text-ink-500 hover:bg-bone-200"
            >
              <X className="size-5" />
            </button>
          </div>

          {product ? (
            <QuickAddForm key={product.id} product={product} onDone={onClose} />
          ) : isError || product === null ? (
            <p className="mt-6 text-ink-500">No pudimos cargar las tallas. Intenta desde la ficha de la pieza.</p>
          ) : (
            <div className="mt-5 h-32 animate-pulse rounded-xl bg-bone-200" aria-busy="true" />
          )}

          <Link
            to={`/producto/${summary.id}`}
            onClick={onClose}
            className="mt-4 block text-center text-sm text-ink-500 underline underline-offset-4 hover:text-wine-700"
          >
            Ver detalles de la pieza
          </Link>
        </div>
      )}
    </dialog>
  );
}
