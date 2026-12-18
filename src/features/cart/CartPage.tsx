import { Minus, Plus } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router";
import { cx } from "@/lib/cx";
import { formatPrice, pluralize } from "@/lib/format";
import { usePageMeta } from "@/lib/usePageMeta";
import { BackButton } from "@/ui/BackButton";
import { ButtonLink, TextLink } from "@/ui/Button";
import { useCartLines, type CartLine } from "./availability";
import { useCart } from "./cartContext";

function QuantityStepper({ line }: { line: CartLine }) {
  const { dispatch } = useCart();
  const max = line.stock ?? undefined;
  const set = (quantity: number) => dispatch({ type: "setQuantity", variantId: line.variant_id, quantity, max });
  return (
    <div className="inline-flex h-10 items-center rounded-lg border border-line bg-bone-50">
      <button
        type="button"
        aria-label="Quitar una"
        disabled={line.quantity <= 1}
        onClick={() => set(line.quantity - 1)}
        className="grid size-10 place-items-center text-ink-700 disabled:text-ink-300"
      >
        <Minus className="size-3.5" />
      </button>
      <span className="tabular w-7 text-center text-[0.9375rem]" aria-live="polite">
        {line.quantity}
      </span>
      <button
        type="button"
        aria-label="Agregar una"
        disabled={max !== undefined && line.quantity >= max}
        onClick={() => set(line.quantity + 1)}
        className="grid size-10 place-items-center text-ink-700 disabled:text-ink-300"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

export default function CartPage() {
  usePageMeta("Tu bolsa");
  const { items, count, dispatch } = useCart();
  const { lines, total, checked, hasProblems } = useCartLines(items);

  // Si quedan menos piezas de las que hay en la bolsa, ajusta la cantidad.
  useEffect(() => {
    for (const l of lines) {
      if (l.status === "limited" && l.stock) {
        dispatch({ type: "setQuantity", variantId: l.variant_id, quantity: l.stock, max: l.stock });
      }
    }
  }, [lines, dispatch]);

  const unavailable = lines.filter((l) => l.status === "unavailable");

  if (items.length === 0) {
    return (
      <div className="container pt-3 pb-20 md:pt-6 md:pb-28">
        <BackButton fallback="/" />
        <div className="pt-14 text-center md:pt-20">
          <h1 className="text-4xl text-wine-700 md:text-5xl">Tu bolsa está vacía</h1>
          <p className="mt-4 text-ink-500">Cuando agregues piezas aparecerán aquí.</p>
          <ButtonLink to="/novedades" className="mt-8">
            Ver lo nuevo
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="container pt-3 md:pt-6">
      <BackButton fallback="/" label="Seguir comprando" />
      <h1 className="mt-3 text-[2.5rem] text-wine-700 md:mt-5 md:text-5xl">Tu bolsa</h1>
      <p className="mt-2 text-ink-500">{pluralize(count, "pieza")}</p>

      <div className="mt-8 grid gap-10 md:grid-cols-12">
        <ul className="border-b border-line md:col-span-7">
          {lines.map((line) => (
            <li
              key={line.variant_id}
              className={cx("flex gap-4 border-t border-line py-5", line.status === "unavailable" && "opacity-60")}
            >
              <Link to={`/producto/${line.product_id}`} className="w-20 shrink-0 sm:w-24">
                {line.image ? (
                  <img src={line.image} alt="" loading="lazy" className="aspect-[4/5] w-full bg-bone-200 object-cover" />
                ) : (
                  <div className="aspect-[4/5] w-full bg-bone-200" />
                )}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex justify-between gap-3">
                  <Link to={`/producto/${line.product_id}`} className="font-serif text-lg leading-snug text-ink-900 hover:text-wine-700">
                    {line.product_title}
                  </Link>
                  <span className="tabular shrink-0 text-[0.9375rem] text-ink-900">
                    {line.status === "unavailable" ? "—" : formatPrice(line.livePrice * line.quantity)}
                  </span>
                </div>
                <p className="mt-1 text-sm text-ink-500">
                  Talla {line.size} · {line.color}
                  {line.quantity > 1 && line.status !== "unavailable" && (
                    <span className="tabular"> · {formatPrice(line.livePrice)} c/u</span>
                  )}
                </p>
                {line.status === "unavailable" && <p className="mt-1 text-sm text-danger">Esta pieza ya no está disponible.</p>}
                {line.livePrice !== line.price && line.status !== "unavailable" && (
                  <p className="mt-1 text-sm text-gold-700">El precio se actualizó.</p>
                )}
                <div className="mt-auto flex items-center justify-between pt-3">
                  {line.status === "unavailable" ? <span /> : <QuantityStepper line={line} />}
                  <button
                    type="button"
                    onClick={() => dispatch({ type: "remove", variantId: line.variant_id })}
                    className="text-sm text-ink-500 underline underline-offset-4 hover:text-danger"
                  >
                    Quitar
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="md:col-span-5">
          <div className="border border-line bg-bone-50 p-6 md:sticky md:top-24">
            <div className="flex items-baseline justify-between">
              <span className="text-ink-700">Total</span>
              <span className="tabular font-serif text-3xl text-ink-900">{formatPrice(total)}</span>
            </div>
            <p className="mt-2 text-sm text-ink-500">
              El envío y la forma de pago se acuerdan con Verenice por WhatsApp. No pagas nada en esta página.
            </p>
            {unavailable.length > 0 && (
              <p className="mt-4 text-sm text-danger">
                Quita las piezas no disponibles para continuar.
              </p>
            )}
            <ButtonLink
              to="/checkout"
              state={{ fromCart: true }}
              size="lg"
              block
              className="mt-6"
              aria-disabled={!checked || unavailable.length > 0}
              onClick={(e) => (!checked || unavailable.length > 0) && e.preventDefault()}
            >
              Continuar con el pedido
            </ButtonLink>
            {!hasProblems && (
              <TextLink to="/novedades" className="mt-4 block text-center text-[0.9375rem]">
                Seguir viendo
              </TextLink>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
