import { useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { buildWhatsAppUrl } from "@/config/site";
import { useCartLines } from "@/features/cart/availability";
import { useCart } from "@/features/cart/cartContext";
import { catalogKeys } from "@/features/catalog/api";
import { formatPrice, pluralize } from "@/lib/format";
import { db } from "@/lib/supabase/rest";
import { usePageMeta } from "@/lib/usePageMeta";
import { PrivacyLink } from "@/features/legal/PrivacyNotice";
import { BackButton } from "@/ui/BackButton";
import { Button } from "@/ui/Button";
import { ConfirmDialog } from "@/ui/ConfirmDialog";
import { Field, Input, Textarea } from "@/ui/Field";
import { LIMITS, validateCheckout, type CheckoutErrors, type CheckoutForm } from "./validation";
import { buildOrderMessage, parseServerOrder } from "./whatsappMessage";

export interface OrderSentState {
  orderId: string;
  whatsappUrl: string;
  total: number;
}

function OrderSummary() {
  const { items, count } = useCart();
  const { lines, total } = useCartLines(items);
  const list = (
    <ul className="divide-y divide-line">
      {lines.map((l) => (
        <li key={l.variant_id} className="flex gap-3 py-3">
          {l.image ? (
            <img src={l.image} alt="" className="aspect-[4/5] w-12 shrink-0 bg-bone-200 object-cover" />
          ) : (
            <div className="aspect-[4/5] w-12 shrink-0 bg-bone-200" />
          )}
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate font-medium text-ink-900">{l.product_title}</p>
            <p className="text-ink-500">
              {l.size} · {l.color} · ×{l.quantity}
            </p>
          </div>
          <span className="tabular text-sm text-ink-900">{formatPrice(l.livePrice * l.quantity)}</span>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      {/* Celular: resumen plegable para que el formulario quede arriba. */}
      <details className="group rounded-xl border border-line bg-bone-50 md:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between p-4">
          <span className="text-[0.9375rem]">
            Tu pedido · {pluralize(count, "pieza")}{" "}
            <span className="text-wine-700 underline underline-offset-4 group-open:hidden">ver</span>
          </span>
          <span className="tabular font-serif text-xl">{formatPrice(total)}</span>
        </summary>
        <div className="border-t border-line px-4">{list}</div>
      </details>

      <div className="hidden rounded-xl border border-line bg-bone-50 p-6 md:block md:sticky md:top-24">
        <h2 className="text-2xl">Tu pedido</h2>
        <div className="mt-2">{list}</div>
        <div className="mt-2 flex items-baseline justify-between border-t border-line pt-4">
          <span className="text-ink-700">Total</span>
          <span className="tabular font-serif text-2xl">{formatPrice(total)}</span>
        </div>
      </div>
    </>
  );
}

export default function CheckoutPage() {
  usePageMeta("Datos de entrega");
  const { items, dispatch } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<CheckoutForm>({ name: "", phone: "", address: "", notes: "" });
  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [sending, setSending] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (items.length === 0 && !sending) return <Navigate to="/carrito" replace />;

  const update = (key: keyof CheckoutForm) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
  };

  // Cancelar no borra la bolsa: descarta los datos escritos y regresa a ella.
  // Si se llegó desde la bolsa, basta con regresar; si no, se reemplaza esta
  // pantalla para que «atrás» no reabra el formulario.
  const fromCart = (location.state as { fromCart?: boolean } | null)?.fromCart === true;
  const leave = () => (fromCart ? navigate(-1) : navigate("/carrito", { replace: true }));
  const cancel = () => {
    const typed = Object.values(form).some((v) => v.trim() !== "");
    if (typed) setConfirmCancel(true);
    else leave();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateCheckout(form);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
      return;
    }

    setSending(true);
    // La pestaña se abre dentro del clic: si se abre después del await,
    // Safari/iOS la bloquea como ventana emergente.
    const waWindow = window.open("about:blank", "_blank");
    if (waWindow) waWindow.opener = null;

    const customer = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      address: form.address.trim(),
      notes: form.notes.trim(),
    };
    const { data, error } = await db.rpc("create_order_with_items", {
      _customer_name: customer.name,
      _customer_phone: customer.phone,
      _shipping_address: customer.address,
      _notes: customer.notes || null,
      _items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
    });

    if (error || !data) {
      waWindow?.close();
      setSending(false);
      toast.error(error?.message ?? "No pudimos registrar el pedido. Intenta de nuevo.");
      // El stock pudo cambiar: refresca disponibilidad de la bolsa.
      queryClient.invalidateQueries({ queryKey: ["cart-availability"] });
      return;
    }

    let order;
    try {
      order = parseServerOrder(data);
    } catch (err) {
      waWindow?.close();
      setSending(false);
      toast.error(err instanceof Error ? err.message : "Respuesta inesperada");
      return;
    }

    // Mensaje con los precios que calculó el servidor, no los del navegador.
    const whatsappUrl = buildWhatsAppUrl(buildOrderMessage(order, customer));
    if (waWindow) waWindow.location.href = whatsappUrl;

    dispatch({ type: "clear" });
    queryClient.invalidateQueries({ queryKey: catalogKeys.all });
    const state: OrderSentState = { orderId: order.order_id, whatsappUrl, total: order.total };
    navigate("/pedido-enviado", { replace: true, state });
  };

  return (
    <div className="container pt-3 md:pt-6">
      <BackButton fallback="/carrito" label="Regresar a la bolsa" />
      <h1 className="mt-3 text-[2.5rem] text-wine-700 md:mt-5 md:text-5xl">Datos de entrega</h1>
      <p className="mt-2 max-w-xl text-ink-500">
        Con estos datos Verenice prepara tu pedido. Al enviarlo se abre WhatsApp con el resumen listo.
      </p>

      <div className="mt-8 grid gap-8 md:grid-cols-12 md:gap-12">
        <div className="md:order-2 md:col-span-5">
          <OrderSummary />
        </div>

        <form onSubmit={submit} noValidate className="space-y-5 md:order-1 md:col-span-7">
          <Field label="Nombre completo" error={errors.name}>
            {(a) => (
              <Input {...a} autoComplete="name" maxLength={LIMITS.name} value={form.name} onChange={update("name")} />
            )}
          </Field>
          <Field label="WhatsApp" hint="Te escribiremos a este número para confirmar." error={errors.phone}>
            {(a) => (
              <Input
                {...a}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="772 111 0558"
                maxLength={LIMITS.phone}
                value={form.phone}
                onChange={update("phone")}
              />
            )}
          </Field>
          <Field label="Dirección de entrega" hint="Calle, número, colonia, ciudad y alguna referencia." error={errors.address}>
            {(a) => (
              <Textarea
                {...a}
                autoComplete="street-address"
                rows={3}
                maxLength={LIMITS.address}
                value={form.address}
                onChange={update("address")}
              />
            )}
          </Field>
          <Field label="Notas" optional error={errors.notes}>
            {(a) => (
              <Textarea
                {...a}
                rows={2}
                maxLength={LIMITS.notes}
                placeholder="Horario para recibir, si es regalo…"
                value={form.notes}
                onChange={update("notes")}
              />
            )}
          </Field>

          <div className="pt-2">
            <Button type="submit" size="lg" block disabled={sending}>
              {sending ? "Enviando pedido…" : "Enviar pedido por WhatsApp"}
            </Button>
            <Button variant="ghost" size="lg" block className="mt-2" onClick={cancel} disabled={sending}>
              Cancelar pedido
            </Button>
            <p className="mt-3 text-center text-sm text-ink-500">
              No se cobra nada aquí. El pago y el envío se acuerdan por WhatsApp.
            </p>
            <p className="mt-4 text-center text-xs leading-relaxed text-ink-500">
              Tus datos se usan única y exclusivamente para preparar y entregar tu pedido. Al enviarlo aceptas el{" "}
              <PrivacyLink className="text-wine-700">aviso de privacidad</PrivacyLink>.
            </p>
          </div>
        </form>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        title="¿Cancelar el pedido?"
        description="No se enviará nada y se borrarán los datos que escribiste. Tus piezas se quedan en tu bolsa por si quieres terminar después."
        confirmLabel="Sí, cancelar"
        cancelLabel="Seguir con mi pedido"
        onConfirm={leave}
        onClose={() => setConfirmCancel(false)}
      />
    </div>
  );
}
