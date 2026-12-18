import { Navigate, useLocation } from "react-router";
import { formatPrice } from "@/lib/format";
import { usePageMeta } from "@/lib/usePageMeta";
import { ButtonAnchor, TextLink } from "@/ui/Button";
import type { OrderSentState } from "./CheckoutPage";
import { shortOrderId } from "./whatsappMessage";

export default function OrderSentPage() {
  usePageMeta("Pedido enviado");
  const state = useLocation().state as OrderSentState | null;
  if (!state?.orderId) return <Navigate to="/" replace />;

  return (
    <div className="container max-w-xl py-16 text-center md:py-24">
      <p className="kicker">Folio {shortOrderId(state.orderId)}</p>
      <h1 className="mt-4 text-[2.5rem] text-wine-700 md:text-5xl">
        ¡Gracias! <em className="text-ink-900">Ya separamos tus piezas.</em>
      </h1>
      <p className="mt-5 text-lg text-ink-700">
        Tu pedido por <span className="tabular">{formatPrice(state.total)}</span> quedó registrado. Envía el mensaje
        de WhatsApp para que Verenice confirme el pago y la entrega contigo.
      </p>
      <ButtonAnchor href={state.whatsappUrl} size="lg" className="mt-8">
        Abrir WhatsApp
      </ButtonAnchor>
      <p className="mt-3 text-sm text-ink-500">¿No se abrió el chat? Usa este botón.</p>
      <TextLink to="/" className="mt-10 inline-block">
        Volver a la tienda
      </TextLink>
    </div>
  );
}
